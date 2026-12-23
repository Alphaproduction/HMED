/**
 * @jest-environment node
 *
 * Outbox transactionnelle H-MED — tests sur adaptateur SQLite réel en mémoire
 * (better-sqlite3 injecté), sans Electron ni réseau.
 */
'use strict';

const Database = require('better-sqlite3');
const {
  OutboxError,
  createOutbox,
  OUTBOX_STATUSES,
  DEFAULT_MAX_ATTEMPTS,
} = require('../../desktop/sync/outbox.cjs');

function baseEvent(overrides = {}) {
  return {
    eventId: 'evt-0001',
    deviceId: 'poste-01',
    entityType: 'production_cell',
    entityId: '2026-12-23|05h-06h|1',
    operation: 'set_quantity',
    payload: { quantityProduced: 1200, quantityCompliant: 1190 },
    ...overrides,
  };
}

describe('outbox — API transactionnelle et idempotence', () => {
  let db;
  let nowMs;
  let outbox;
  let idSeq;

  beforeEach(() => {
    db = new Database(':memory:');
    db.pragma('foreign_keys = ON');
    nowMs = Date.UTC(2026, 11, 23, 8, 0, 0);
    idSeq = 0;
    outbox = createOutbox({
      db,
      now: () => nowMs,
      idGenerator: () => `generated-${++idSeq}`,
      maxAttempts: 3,
    });
  });

  afterEach(() => {
    db.close();
  });

  test('crée le schéma et expose des constantes cohérentes', () => {
    expect(OUTBOX_STATUSES).toEqual(['pending', 'claimed', 'acked', 'dead']);
    expect(DEFAULT_MAX_ATTEMPTS).toBeGreaterThan(0);
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='sync_outbox'").all();
    expect(tables).toHaveLength(1);
    expect(outbox.stats()).toEqual({ pending: 0, claimed: 0, acked: 0, dead: 0 });
  });

  test('refuse un adaptateur incomplet ou une configuration invalide', () => {
    expect(() => createOutbox({})).toThrow(OutboxError);
    expect(() => createOutbox({ db: { exec() {}, prepare() {} } })).toThrow(OutboxError);
    expect(() => createOutbox({ db, maxAttempts: 0 })).toThrow(OutboxError);
    expect(() => createOutbox({ db, maxAttempts: 101 })).toThrow(OutboxError);
  });

  test('ajoute un événement, le liste avec payload désérialisé et le retrouve par id', () => {
    const added = outbox.addEvent(baseEvent());
    expect(added.inserted).toBe(true);
    expect(added.duplicate).toBe(false);
    expect(added.event).toMatchObject({
      eventId: 'evt-0001',
      idempotencyKey: 'poste-01:evt-0001',
      deviceId: 'poste-01',
      entityType: 'production_cell',
      entityId: '2026-12-23|05h-06h|1',
      operation: 'set_quantity',
      status: 'pending',
      attempts: 0,
      createdAt: '2026-12-23T08:00:00.000Z',
      availableAt: '2026-12-23T08:00:00.000Z',
      payload: { quantityProduced: 1200, quantityCompliant: 1190 },
    });
    const listed = outbox.list();
    expect(listed).toHaveLength(1);
    expect(listed[0].eventId).toBe('evt-0001');
    expect(outbox.getEvent('evt-0001').payload).toEqual(baseEvent().payload);
    expect(outbox.getEvent('inconnu')).toBeNull();
  });

  test('idempotence : réajouter la même clé et le même payload ne crée pas de doublon', () => {
    const first = outbox.addEvent(baseEvent());
    const second = outbox.addEvent(baseEvent());
    expect(first.inserted).toBe(true);
    expect(second.inserted).toBe(false);
    expect(second.duplicate).toBe(true);
    expect(second.event.id).toBe(first.event.id);
    expect(outbox.list()).toHaveLength(1);

    const withKey = outbox.addEvent(baseEvent({ eventId: 'evt-0002', idempotencyKey: 'stable-key' }));
    const withKeyAgain = outbox.addEvent(baseEvent({ eventId: 'evt-0003', idempotencyKey: 'stable-key' }));
    expect(withKey.inserted).toBe(true);
    expect(withKeyAgain.duplicate).toBe(true);
    expect(withKeyAgain.event.eventId).toBe('evt-0002');
    expect(outbox.list()).toHaveLength(2);
  });

  test('conflit d’idempotence : même clé avec un payload différent → erreur, aucune écrasée', () => {
    outbox.addEvent(baseEvent({ idempotencyKey: 'cle-unique' }));
    let error = null;
    try {
      outbox.addEvent(baseEvent({
        eventId: 'evt-autre',
        idempotencyKey: 'cle-unique',
        payload: { quantityProduced: 9999 },
      }));
    } catch (err) {
      error = err;
    }
    expect(error).toBeInstanceOf(OutboxError);
    expect(error.code).toBe('OUTBOX_IDEMPOTENCY_CONFLICT');
    expect(outbox.list()).toHaveLength(1);
    expect(outbox.list()[0].payload.quantityProduced).toBe(1200);
  });

  test('attend le délai disponible avant de réclamer, puis respecte l’ordre chronologique', () => {
    outbox.addEvent(baseEvent({ eventId: 'evt-1' }));
    outbox.addEvent(baseEvent({ eventId: 'evt-2' }));
    outbox.addEvent(baseEvent({ eventId: 'evt-3' }));

    const claimed = outbox.claim({ workerId: 'worker-A', limit: 2, leaseMs: 5000 });
    expect(claimed.map((e) => e.eventId)).toEqual(['evt-1', 'evt-2']);
    expect(claimed.every((e) => e.status === 'claimed' && e.attempts === 1 && e.claimedBy === 'worker-A')).toBe(true);
    expect(claimed[0].leaseExpiresAt).toBe('2026-12-23T08:00:05.000Z');

    const noneLeft = outbox.claim({ workerId: 'worker-B', limit: 10, leaseMs: 5000 });
    expect(noneLeft.map((e) => e.eventId)).toEqual(['evt-3']);

    // Les événements déjà traités sont acquittés pour isoler le test du délai de evt-3.
    outbox.ack('evt-1');
    outbox.ack('evt-2');
    // Le délai disponible est respecté : evt-3 est repoussé de 60 s.
    outbox.retry('evt-3', { error: 'BACKOFF', delayMs: 60000 });
    expect(outbox.claim({ workerId: 'worker-C', limit: 10, leaseMs: 5000 })).toHaveLength(0);
    nowMs += 59999;
    expect(outbox.claim({ workerId: 'worker-C', limit: 10, leaseMs: 5000 })).toHaveLength(0);
    nowMs += 1;
    const dueNow = outbox.claim({ workerId: 'worker-C', limit: 10, leaseMs: 5000 });
    expect(dueNow.map((e) => e.eventId)).toEqual(['evt-3']);
    expect(dueNow[0].attempts).toBe(2);
  });

  test('liste filtrée par statut, limite et curseur afterId', () => {
    for (let i = 1; i <= 5; i++) outbox.addEvent(baseEvent({ eventId: `evt-${i}` }));
    const claimed = outbox.claim({ workerId: 'worker-A', limit: 2, leaseMs: 5000 });
    outbox.ack(claimed[0].eventId);

    expect(outbox.list({ status: 'acked' }).map((e) => e.eventId)).toEqual(['evt-1']);
    expect(outbox.list({ status: 'claimed' }).map((e) => e.eventId)).toEqual(['evt-2']);
    expect(outbox.list({ status: 'pending' }).map((e) => e.eventId)).toEqual(['evt-3', 'evt-4', 'evt-5']);
    expect(outbox.list({ limit: 2 }).map((e) => e.eventId)).toEqual(['evt-1', 'evt-2']);
    expect(outbox.list({ limit: 2, afterId: 2 }).map((e) => e.eventId)).toEqual(['evt-3', 'evt-4']);
    expect(() => outbox.list({ status: 'inconnu' })).toThrow(OutboxError);
    expect(() => outbox.list({ limit: 0 })).toThrow(OutboxError);
    expect(() => outbox.list({ limit: 1001 })).toThrow(OutboxError);
    expect(() => outbox.list({ afterId: -1 })).toThrow(OutboxError);
  });

  test('acquittement idempotent : ack une fois, puis rejouable sans effet de bord', () => {
    outbox.addEvent(baseEvent());
    outbox.claim({ workerId: 'worker-A', limit: 1, leaseMs: 5000 });
    nowMs += 1000;
    const first = outbox.ack('evt-0001');
    expect(first).toMatchObject({ updated: true, alreadyAcked: false, status: 'acked' });
    const event = outbox.getEvent('evt-0001');
    expect(event.status).toBe('acked');
    expect(event.ackedAt).toBe('2026-12-23T08:00:01.000Z');

    nowMs += 1000;
    const second = outbox.ack('evt-0001');
    expect(second).toMatchObject({ updated: false, alreadyAcked: true, status: 'acked' });
    expect(outbox.getEvent('evt-0001').ackedAt).toBe('2026-12-23T08:00:01.000Z');
    expect(() => outbox.ack('inconnu')).toThrow(OutboxError);
    expect(outbox.stats()).toEqual({ pending: 0, claimed: 0, acked: 1, dead: 0 });
  });

  test('retry explicite : remet en attente avec délai, trace l’erreur tronquée, respecte maxAttempts', () => {
    outbox.addEvent(baseEvent());
    outbox.claim({ workerId: 'worker-A', limit: 1, leaseMs: 5000 });
    const retried = outbox.retry('evt-0001', { error: 'ECONNRESET', delayMs: 2000 });
    expect(retried).toMatchObject({ updated: true, status: 'pending', availableAt: '2026-12-23T08:00:02.000Z' });
    expect(outbox.getEvent('evt-0001')).toMatchObject({
      status: 'pending',
      attempts: 1,
      lastError: 'ECONNRESET',
      claimedBy: null,
      leaseExpiresAt: null,
    });
    expect(outbox.claim({ workerId: 'worker-B', limit: 1, leaseMs: 5000 })).toHaveLength(0);
    nowMs += 2000;
    const secondClaim = outbox.claim({ workerId: 'worker-B', limit: 1, leaseMs: 5000 });
    expect(secondClaim[0].attempts).toBe(2);
    outbox.retry('evt-0001', { error: 'X'.repeat(1000), delayMs: 0 });
    expect(outbox.getEvent('evt-0001').lastError.length).toBe(500);
    nowMs += 10;
    outbox.claim({ workerId: 'worker-C', limit: 1, leaseMs: 5000 }); // 3e tentative = maxAttempts
    const dead = outbox.retry('evt-0001', { error: 'HTTP_500' });
    expect(dead).toMatchObject({ updated: true, status: 'dead' });
    expect(outbox.getEvent('evt-0001').status).toBe('dead');
    expect(outbox.claim({ workerId: 'worker-D', limit: 5, leaseMs: 5000 })).toHaveLength(0);
  });

  test('retry permanent depuis la première tentative passe immédiatement en dead', () => {
    outbox.addEvent(baseEvent());
    outbox.claim({ workerId: 'worker-A', limit: 1, leaseMs: 5000 });
    const result = outbox.retry('evt-0001', { error: 'HTTP_422', permanent: true });
    expect(result.status).toBe('dead');
    expect(outbox.getEvent('evt-0001').status).toBe('dead');
  });

  test('bail expiré : un autre worker peut reprendre, et maxAttempts finit en dead sans boucle infinie', () => {
    outbox.addEvent(baseEvent());
    const first = outbox.claim({ workerId: 'worker-A', limit: 1, leaseMs: 5000 });
    expect(first[0].attempts).toBe(1);

    nowMs += 4999;
    expect(outbox.claim({ workerId: 'worker-B', limit: 1, leaseMs: 5000 })).toHaveLength(0);

    nowMs += 2; // bail expiré
    const reclaimed = outbox.claim({ workerId: 'worker-B', limit: 1, leaseMs: 5000 });
    expect(reclaimed).toHaveLength(1);
    expect(reclaimed[0]).toMatchObject({ eventId: 'evt-0001', attempts: 2, claimedBy: 'worker-B' });

    nowMs += 5001;
    const third = outbox.claim({ workerId: 'worker-C', limit: 1, leaseMs: 5000 });
    expect(third).toHaveLength(1);
    expect(third[0].attempts).toBe(3);

    nowMs += 5001;
    // 3e tentative non acquittée, bail expiré → dead, pas de 4e claim.
    expect(outbox.claim({ workerId: 'worker-D', limit: 1, leaseMs: 5000 })).toHaveLength(0);
    expect(outbox.getEvent('evt-0001')).toMatchObject({ status: 'dead', lastError: 'lease_expired' });
  });

  test('retry sur un événement déjà acquitté ou inconnu', () => {
    outbox.addEvent(baseEvent());
    outbox.claim({ workerId: 'worker-A', limit: 1, leaseMs: 5000 });
    outbox.ack('evt-0001');
    const res = outbox.retry('evt-0001', { error: 'LATE_FAILURE' });
    expect(res).toMatchObject({ updated: false, status: 'acked' });
    expect(outbox.getEvent('evt-0001').status).toBe('acked');
    expect(() => outbox.retry('inconnu', { error: 'X' })).toThrow(OutboxError);
  });

  test('transaction : l’écriture métier et l’événement outbox sont atomiques', () => {
    db.exec('CREATE TABLE business_rows (id INTEGER PRIMARY KEY, note TEXT NOT NULL)');
    const insertBusiness = db.prepare('INSERT INTO business_rows (note) VALUES (?)');
    const txFail = outbox.transaction(() => {
      insertBusiness.run('doit-être-annulé');
      outbox.addEvent(baseEvent({ eventId: 'evt-rollback' }));
      throw new Error('échec métier simulé');
    });
    expect(() => txFail()).toThrow('échec métier simulé');
    expect(db.prepare('SELECT COUNT(*) AS n FROM business_rows').get().n).toBe(0);
    expect(outbox.list()).toHaveLength(0);

    const txOk = outbox.transaction(() => {
      insertBusiness.run('validé');
      return outbox.addEvent(baseEvent({ eventId: 'evt-commit' }));
    });
    const result = txOk();
    expect(result.inserted).toBe(true);
    expect(db.prepare('SELECT COUNT(*) AS n FROM business_rows').get().n).toBe(1);
    expect(outbox.list().map((e) => e.eventId)).toEqual(['evt-commit']);
  });

  test('validation : champs obligatoires, JSON sérialisable, taille bornée, limites de claim', () => {
    for (const bad of [
      null,
      {},
      baseEvent({ deviceId: '' }),
      baseEvent({ entityType: 42 }),
      baseEvent({ payload: undefined }),
      baseEvent({ operation: '' }),
      baseEvent({ eventId: '' }),
      baseEvent({ payload: { big: 'x'.repeat(300 * 1024) } }),
    ]) {
      expect(() => outbox.addEvent(bad)).toThrow(OutboxError);
    }
    const cyclic = {};
    cyclic.self = cyclic;
    expect(() => outbox.addEvent(baseEvent({ payload: cyclic }))).toThrow(OutboxError);
    expect(outbox.list()).toHaveLength(0);

    outbox.addEvent(baseEvent());
    expect(() => outbox.claim({ workerId: '', limit: 1, leaseMs: 5000 })).toThrow(OutboxError);
    expect(() => outbox.claim({ workerId: 'w', limit: 0, leaseMs: 5000 })).toThrow(OutboxError);
    expect(() => outbox.claim({ workerId: 'w', limit: 501, leaseMs: 5000 })).toThrow(OutboxError);
    expect(() => outbox.claim({ workerId: 'w', limit: 1, leaseMs: 0 })).toThrow(OutboxError);
    expect(() => outbox.claim({ workerId: 'w', limit: 1, leaseMs: 3600001 })).toThrow(OutboxError);
  });

  test('un événement sans eventId reçoit un identifiant généré et une clé d’idempotence dérivée', () => {
    const event = baseEvent({ eventId: undefined });
    const added = outbox.addEvent(event);
    expect(added.event.eventId).toBe('generated-1');
    expect(added.event.idempotencyKey).toBe('poste-01:generated-1');
  });
});
