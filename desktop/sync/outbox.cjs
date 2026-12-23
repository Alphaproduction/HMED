'use strict';

/**
 * Outbox transactionnelle H-MED — stockage uniquement, aucune activation
 * runtime par défaut en V1.
 *
 * Adaptateur SQLite injecté (API synchrone de type better-sqlite3) :
 *   { exec(sql), prepare(sql), transaction(fn) }
 * Le moteur réseau ne doit jamais utiliser ce module ni ouvrir la base :
 * seul le moteur local écrit dans l'outbox, dans la même transaction que
 * l'écriture métier (via outbox.transaction).
 */

const crypto = require('node:crypto');

const OUTBOX_STATUSES = Object.freeze(['pending', 'claimed', 'acked', 'dead']);
const DEFAULT_MAX_ATTEMPTS = 5;
const MAX_PAYLOAD_BYTES = 256 * 1024;
const MAX_ERROR_LENGTH = 500;
const MAX_DELAY_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_LIST_LIMIT = 1000;
const MAX_CLAIM_LIMIT = 500;
const MAX_LEASE_MS = 60 * 60 * 1000;

class OutboxError extends Error {
  constructor(code) {
    super(code);
    this.name = 'OutboxError';
    this.code = code;
  }
}

function invalid() {
  return new OutboxError('OUTBOX_INVALID_INPUT');
}

function requireString(value, maxLength) {
  if (typeof value !== 'string' || value.trim().length === 0 || value.length > maxLength) {
    throw invalid();
  }
  return value;
}

function validateLimit(value, fallback, max) {
  if (value === undefined) return fallback;
  if (!Number.isInteger(value) || value < 1 || value > max) throw invalid();
  return value;
}

function validateInteger(value, min, max, fallback) {
  if (value === undefined) return fallback;
  if (!Number.isInteger(value) || value < min || value > max) throw invalid();
  return value;
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS sync_outbox (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id TEXT NOT NULL UNIQUE,
  idempotency_key TEXT NOT NULL UNIQUE,
  device_id TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  operation TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'claimed', 'acked', 'dead')),
  attempts INTEGER NOT NULL DEFAULT 0,
  available_at TEXT NOT NULL,
  claimed_by TEXT,
  claimed_at TEXT,
  lease_expires_at TEXT,
  last_error TEXT,
  acked_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_sync_outbox_claim
  ON sync_outbox(status, available_at, id);
`;

function mapRow(row) {
  if (!row) return null;
  let payload;
  try {
    payload = JSON.parse(row.payload_json);
  } catch {
    throw new OutboxError('OUTBOX_CORRUPT_ROW');
  }
  return Object.freeze({
    id: row.id,
    eventId: row.event_id,
    idempotencyKey: row.idempotency_key,
    deviceId: row.device_id,
    entityType: row.entity_type,
    entityId: row.entity_id,
    operation: row.operation,
    payload,
    createdAt: row.created_at,
    status: row.status,
    attempts: row.attempts,
    availableAt: row.available_at,
    claimedBy: row.claimed_by,
    claimedAt: row.claimed_at,
    leaseExpiresAt: row.lease_expires_at,
    lastError: row.last_error,
    ackedAt: row.acked_at,
  });
}

function createOutbox(options = {}) {
  const db = options.db;
  if (
    !db
    || typeof db.exec !== 'function'
    || typeof db.prepare !== 'function'
    || typeof db.transaction !== 'function'
  ) {
    throw new OutboxError('OUTBOX_INVALID_ADAPTER');
  }
  const maxAttempts = options.maxAttempts === undefined ? DEFAULT_MAX_ATTEMPTS : options.maxAttempts;
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 100) {
    throw new OutboxError('OUTBOX_INVALID_CONFIG');
  }
  if (options.now !== undefined && typeof options.now !== 'function') throw invalid();
  if (options.idGenerator !== undefined && typeof options.idGenerator !== 'function') throw invalid();
  const now = options.now || Date.now;
  const idGenerator = options.idGenerator || (() => crypto.randomUUID());

  function readNowMs() {
    const value = now();
    const ms = value instanceof Date ? value.getTime() : Number(value);
    if (!Number.isFinite(ms)) throw new OutboxError('OUTBOX_INVALID_CLOCK');
    return ms;
  }

  function isoAt(offsetMs = 0) {
    return new Date(readNowMs() + offsetMs).toISOString();
  }

  db.exec(SCHEMA_SQL);

  function rowByEventId(eventId) {
    return db.prepare('SELECT * FROM sync_outbox WHERE event_id = ?').get(eventId);
  }

  function rowByKey(idempotencyKey) {
    return db.prepare('SELECT * FROM sync_outbox WHERE idempotency_key = ?').get(idempotencyKey);
  }

  function getEvent(eventId) {
    requireString(eventId, 200);
    return mapRow(rowByEventId(eventId));
  }

  function addEvent(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw invalid();
    let eventId = input.eventId;
    if (eventId === undefined) eventId = idGenerator();
    requireString(eventId, 200);
    const deviceId = requireString(input.deviceId, 128);
    const entityType = requireString(input.entityType, 128);
    const entityId = requireString(input.entityId, 300);
    const operation = requireString(input.operation, 128);
    if (input.payload === undefined) throw invalid();
    let payloadJson;
    try {
      payloadJson = JSON.stringify(input.payload);
    } catch {
      throw new OutboxError('OUTBOX_INVALID_PAYLOAD');
    }
    if (typeof payloadJson !== 'string') throw new OutboxError('OUTBOX_INVALID_PAYLOAD');
    if (Buffer.byteLength(payloadJson, 'utf8') > MAX_PAYLOAD_BYTES) {
      throw new OutboxError('OUTBOX_PAYLOAD_TOO_LARGE');
    }
    const idempotencyKey = input.idempotencyKey === undefined
      ? `${deviceId}:${eventId}`
      : requireString(input.idempotencyKey, 300);
    const createdAt = isoAt(0);
    const insert = db.prepare(`
      INSERT OR IGNORE INTO sync_outbox
        (event_id, idempotency_key, device_id, entity_type, entity_id, operation,
         payload_json, created_at, status, attempts, available_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0, ?)
    `).run(eventId, idempotencyKey, deviceId, entityType, entityId, operation, payloadJson, createdAt, createdAt);

    if (insert.changes === 1) {
      const created = rowByEventId(eventId);
      return Object.freeze({ inserted: true, duplicate: false, event: mapRow(created) });
    }
    const existing = rowByKey(idempotencyKey) || rowByEventId(eventId);
    if (!existing) throw new OutboxError('OUTBOX_WRITE_FAILED');
    const sameEvent = existing.idempotency_key === idempotencyKey
      && existing.device_id === deviceId
      && existing.entity_type === entityType
      && existing.entity_id === entityId
      && existing.operation === operation
      && existing.payload_json === payloadJson;
    if (!sameEvent) throw new OutboxError('OUTBOX_IDEMPOTENCY_CONFLICT');
    return Object.freeze({ inserted: false, duplicate: true, event: mapRow(existing) });
  }

  function list(filters = {}) {
    if (filters === null || typeof filters !== 'object' || Array.isArray(filters)) throw invalid();
    const status = filters.status;
    if (status !== undefined && !OUTBOX_STATUSES.includes(status)) throw invalid();
    const limit = validateLimit(filters.limit, 100, MAX_LIST_LIMIT);
    const afterId = filters.afterId === undefined ? 0 : filters.afterId;
    if (!Number.isInteger(afterId) || afterId < 0) throw invalid();
    let sql = 'SELECT * FROM sync_outbox WHERE id > ?';
    const params = [afterId];
    if (status !== undefined) {
      sql += ' AND status = ?';
      params.push(status);
    }
    sql += ' ORDER BY id ASC LIMIT ?';
    params.push(limit);
    return db.prepare(sql).all(...params).map(mapRow);
  }

  function claim(claimOptions = {}) {
    if (claimOptions === null || typeof claimOptions !== 'object' || Array.isArray(claimOptions)) throw invalid();
    const workerId = requireString(claimOptions.workerId, 128);
    const limit = validateLimit(claimOptions.limit, 10, MAX_CLAIM_LIMIT);
    const leaseMs = validateInteger(claimOptions.leaseMs, 1, MAX_LEASE_MS, 30000);

    const claimTx = db.transaction(() => {
      const nowMs = readNowMs();
      const nowIso = new Date(nowMs).toISOString();
      const leaseIso = new Date(nowMs + leaseMs).toISOString();
      const expired = db.prepare(`
        SELECT * FROM sync_outbox
        WHERE status = 'claimed' AND lease_expires_at IS NOT NULL AND lease_expires_at <= ?
        ORDER BY id ASC
      `).all(nowIso);
      const markDead = db.prepare(`
        UPDATE sync_outbox
        SET status = 'dead', last_error = 'lease_expired',
            claimed_by = NULL, claimed_at = NULL, lease_expires_at = NULL
        WHERE id = ? AND status = 'claimed'
      `);
      const requeue = db.prepare(`
        UPDATE sync_outbox
        SET status = 'pending', available_at = ?, last_error = 'lease_expired',
            claimed_by = NULL, claimed_at = NULL, lease_expires_at = NULL
        WHERE id = ? AND status = 'claimed'
      `);
      for (const row of expired) {
        if (row.attempts >= maxAttempts) markDead.run(row.id);
        else requeue.run(nowIso, row.id);
      }

      const candidates = db.prepare(`
        SELECT * FROM sync_outbox
        WHERE status = 'pending' AND available_at <= ?
        ORDER BY id ASC
        LIMIT ?
      `).all(nowIso, limit);
      const update = db.prepare(`
        UPDATE sync_outbox
        SET status = 'claimed', claimed_by = ?, claimed_at = ?, lease_expires_at = ?,
            attempts = attempts + 1
        WHERE id = ? AND status = 'pending'
      `);
      const selectById = db.prepare('SELECT * FROM sync_outbox WHERE id = ?');
      const claimed = [];
      for (const row of candidates) {
        const result = update.run(workerId, nowIso, leaseIso, row.id);
        if (result.changes === 1) claimed.push(mapRow(selectById.get(row.id)));
      }
      return Object.freeze(claimed);
    });
    return claimTx();
  }

  function ack(eventId) {
    requireString(eventId, 200);
    const ackTx = db.transaction(() => {
      const row = rowByEventId(eventId);
      if (!row) throw new OutboxError('OUTBOX_EVENT_NOT_FOUND');
      if (row.status === 'acked') {
        return Object.freeze({ updated: false, alreadyAcked: true, status: 'acked' });
      }
      const ackedAt = isoAt(0);
      db.prepare(`
        UPDATE sync_outbox
        SET status = 'acked', acked_at = ?, last_error = NULL,
            claimed_by = NULL, lease_expires_at = NULL
        WHERE event_id = ?
      `).run(ackedAt, eventId);
      return Object.freeze({ updated: true, alreadyAcked: false, status: 'acked' });
    });
    return ackTx();
  }

  function retry(eventId, retryOptions = {}) {
    requireString(eventId, 200);
    if (retryOptions === null || typeof retryOptions !== 'object' || Array.isArray(retryOptions)) throw invalid();
    const delayMs = validateInteger(retryOptions.delayMs, 0, MAX_DELAY_MS, 0);
    const permanent = retryOptions.permanent === true;
    let errorText;
    if (retryOptions.error === undefined) {
      errorText = 'worker_error';
    } else if (typeof retryOptions.error === 'string') {
      errorText = retryOptions.error.slice(0, MAX_ERROR_LENGTH) || 'worker_error';
    } else {
      const candidate = retryOptions.error && (retryOptions.error.code || retryOptions.error.name);
      errorText = typeof candidate === 'string' ? candidate.slice(0, MAX_ERROR_LENGTH) : 'worker_error';
    }

    const retryTx = db.transaction(() => {
      const row = rowByEventId(eventId);
      if (!row) throw new OutboxError('OUTBOX_EVENT_NOT_FOUND');
      if (row.status === 'acked') {
        return Object.freeze({ updated: false, status: 'acked', reason: 'already_acked' });
      }
      if (row.status === 'dead') {
        return Object.freeze({ updated: false, status: 'dead', reason: 'already_dead' });
      }
      const nextStatus = permanent || row.attempts >= maxAttempts ? 'dead' : 'pending';
      const availableAt = isoAt(nextStatus === 'pending' ? delayMs : 0);
      db.prepare(`
        UPDATE sync_outbox
        SET status = ?, available_at = ?, last_error = ?,
            claimed_by = NULL, claimed_at = NULL, lease_expires_at = NULL
        WHERE event_id = ?
      `).run(nextStatus, availableAt, errorText, eventId);
      return Object.freeze({ updated: true, status: nextStatus, availableAt });
    });
    return retryTx();
  }

  function stats() {
    const counts = { pending: 0, claimed: 0, acked: 0, dead: 0 };
    const rows = db.prepare('SELECT status, COUNT(*) AS count FROM sync_outbox GROUP BY status').all();
    for (const row of rows) {
      if (Object.prototype.hasOwnProperty.call(counts, row.status)) counts[row.status] = Number(row.count);
    }
    return Object.freeze(counts);
  }

  function transaction(fn) {
    if (typeof fn !== 'function') throw invalid();
    const wrapped = db.transaction(fn);
    return (...args) => wrapped(...args);
  }

  return Object.freeze({
    addEvent,
    getEvent,
    list,
    claim,
    ack,
    retry,
    stats,
    transaction,
  });
}

module.exports = {
  OutboxError,
  OUTBOX_STATUSES,
  DEFAULT_MAX_ATTEMPTS,
  MAX_PAYLOAD_BYTES,
  createOutbox,
};
