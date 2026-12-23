/**
 * 🔒 HISTORY ROUTES (D2) - BASE DE DONNÉES LECTURE SEULE
 * 
 * Cette API utilise la base D2 (webapp-history) qui est:
 * - ISOLÉE de la production (D1)
 * - EN LECTURE SEULE (aucune écriture depuis le frontend)
 * - SYNCHRONISÉE depuis D1 via /api/history/sync
 * 
 * @version 1.0.0
 */

import { Hono } from 'hono'
import { serverError } from '../middleware/errors'
import { timingSafeEqualString } from '../middleware/auth'

type Bindings = {
  DB: D1Database   // Production (D1)
  D2: D1Database   // Historique (D2) - LECTURE SEULE
  CRON_SECRET?: string // Secret de synchronisation planifiee (secret Wrangler)
}

/**
 * 🔥 v9.6.62 ROOT CAUSE FIX: Normalisation du format d'heure dans history.ts
 * 
 * CAUSE RACINE IDENTIFIÉE:
 * Les routes history.ts effectuaient des INSERT dans production_data
 * SANS normaliser le format d'heure, créant des doublons:
 * - Entrées correctes: '05h-06h' (format HHh-HHh)
 * - Entrées incorrectes: '05:00' (format HH:MM)
 * 
 * Ces doublons contournaient la contrainte UNIQUE car les formats sont différents.
 * La solution: normaliser TOUTES les heures AVANT insertion.
 */
function normalizeHourFormat(hour: string): string {
  if (!hour) return hour
  
  // Mapping des formats HH:00 vers HHh-HHh
  const hourMapping: Record<string, string> = {
    '05:00': '05h-06h', '06:00': '06h-07h', '07:00': '07h-08h',
    '08:00': '08h-09h', '09:00': '09h-10h', '10:00': '10h-11h',
    '11:00': '11h-12h', '12:00': '12h-13h', '13:00': '13h-14h',
    '14:00': '14h-15h', '15:00': '15h-16h', '16:00': '16h-17h',
    '17:00': '17h-18h', '18:00': '18h-19h', '19:00': '19h-20h',
    '20:00': '20h-21h', '21:00': '21h-22h',
    // Formats range HH:MM-HH:MM
    '05:00-06:00': '05h-06h', '06:00-07:00': '06h-07h', '07:00-08:00': '07h-08h',
    '08:00-09:00': '08h-09h', '09:00-10:00': '09h-10h', '10:00-11:00': '10h-11h',
    '11:00-12:00': '11h-12h', '12:00-13:00': '12h-13h', '13:00-14:00': '13h-14h',
    '14:00-15:00': '14h-15h', '15:00-16:00': '15h-16h', '16:00-17:00': '16h-17h',
    '17:00-18:00': '17h-18h', '18:00-19:00': '18h-19h', '19:00-20:00': '19h-20h',
    '20:00-21:00': '20h-21h', '21:00-22:00': '21h-22h'
  }
  
  // Si format déjà correct (contient 'h-'), retourner tel quel
  if (hour.includes('h-')) {
    return hour
  }
  
  // Sinon, chercher dans le mapping
  const normalized = hourMapping[hour]
  if (normalized) {
    console.log(`🔄 [v9.6.62 HISTORY] Normalisation heure: '${hour}' → '${normalized}'`)
    return normalized
  }
  
  // Aucune correspondance trouvée, retourner tel quel avec avertissement
  console.warn(`⚠️ [v9.6.62 HISTORY] Format d'heure non reconnu: '${hour}'`)
  return hour
}

export const historyRoutes = new Hono<{ Bindings: Bindings }>()

// ============================================================
// INITIALISATION D2 - Créer les tables si elles n'existent pas
// ============================================================
historyRoutes.post('/init', async (c) => {
  try {
    const { D2 } = c.env
    
    if (!D2) {
      return c.json({ success: false, error: 'D2 Database not configured' }, 503)
    }
    
    console.log('🔧 [D2 INIT] Création des tables dans D2...')
    
    // Créer les tables avec batch()
    const statements = [
      D2.prepare(`
        CREATE TABLE IF NOT EXISTS production_data (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          production_date TEXT NOT NULL,
          hour TEXT NOT NULL,
          team_number INTEGER NOT NULL,
          quantity_produced TEXT,
          quantity_compliant TEXT,
          downtime_minutes INTEGER DEFAULT 0,
          operator_comment TEXT DEFAULT '',
          supervisor_comment TEXT DEFAULT '',
          fabrication_order TEXT DEFAULT '',
          batch_number TEXT DEFAULT '',
          impact_trs REAL DEFAULT 1.0,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
          synced_at TEXT DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(production_date, hour, team_number)
        )
      `),
      D2.prepare(`CREATE INDEX IF NOT EXISTS idx_prod_date ON production_data(production_date)`),
      D2.prepare(`CREATE INDEX IF NOT EXISTS idx_prod_date_team ON production_data(production_date, team_number)`),
      D2.prepare(`
        CREATE TABLE IF NOT EXISTS downtime_justifications (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          production_date TEXT NOT NULL,
          hour TEXT NOT NULL,
          team_number INTEGER NOT NULL,
          equipment_id INTEGER,
          equipment_name TEXT,
          cause TEXT,
          duration_minutes INTEGER NOT NULL DEFAULT 0,
          is_planned INTEGER DEFAULT 0,
          comment TEXT DEFAULT '',
          created_at TEXT DEFAULT CURRENT_TIMESTAMP,
          synced_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
      `),
      D2.prepare(`CREATE INDEX IF NOT EXISTS idx_justif_date ON downtime_justifications(production_date)`),
      D2.prepare(`
        CREATE TABLE IF NOT EXISTS sync_metadata (
          id INTEGER PRIMARY KEY,
          last_sync_date TEXT,
          last_sync_timestamp TEXT,
          records_synced INTEGER DEFAULT 0
        )
      `),
      D2.prepare(`INSERT OR IGNORE INTO sync_metadata (id) VALUES (1)`)
    ]
    
    await D2.batch(statements)
    
    // 🔥 v9.6.17: Créer la table audit_trail IMMUABLE (Blockchain-like)
    await D2.prepare(`
      CREATE TABLE IF NOT EXISTS audit_trail (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        timestamp TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),
        action_type TEXT NOT NULL,
        table_name TEXT NOT NULL DEFAULT 'production_data',
        record_id INTEGER,
        production_date TEXT NOT NULL,
        hour TEXT NOT NULL,
        team_number INTEGER NOT NULL,
        field_name TEXT,
        old_value TEXT,
        new_value TEXT,
        operator_id TEXT,
        operator_name TEXT,
        workstation TEXT,
        change_reason TEXT,
        supervisor_approval TEXT,
        user_agent TEXT,
        ip_address TEXT,
        session_id TEXT,
        client_timestamp TEXT,
        previous_hash TEXT,
        entry_hash TEXT NOT NULL,
        sequence_number INTEGER,
        is_verified INTEGER DEFAULT 0,
        verified_by TEXT,
        verified_at TEXT
      )
    `).run()
    
    await D2.prepare(`CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON audit_trail(timestamp)`).run()
    await D2.prepare(`CREATE INDEX IF NOT EXISTS idx_audit_date ON audit_trail(production_date)`).run()
    await D2.prepare(`CREATE INDEX IF NOT EXISTS idx_audit_hash ON audit_trail(entry_hash)`).run()
    await D2.prepare(`CREATE INDEX IF NOT EXISTS idx_audit_sequence ON audit_trail(sequence_number)`).run()
    
    // Table de métadonnées pour la chaîne d'intégrité
    await D2.prepare(`
      CREATE TABLE IF NOT EXISTS audit_chain_metadata (
        id INTEGER PRIMARY KEY,
        last_sequence_number INTEGER DEFAULT 0,
        last_entry_hash TEXT,
        chain_created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        last_verified_at TEXT,
        total_entries INTEGER DEFAULT 0
      )
    `).run()
    
    await D2.prepare(`INSERT OR IGNORE INTO audit_chain_metadata (id, last_sequence_number) VALUES (1, 0)`).run()
    
    console.log('✅ [D2 INIT] Tables créées avec succès (incluant audit_trail IMMUABLE)')
    
    return c.json({ 
      success: true, 
      message: 'D2 database initialized successfully',
      tables: ['production_data', 'downtime_justifications', 'sync_metadata', 'audit_trail', 'audit_chain_metadata']
    })
    
  } catch (error) {
    console.error('❌ [D2 INIT] Erreur:', error)
    return serverError(c, error, 500);}
})

// ============================================================
// 🔥 v9.6.17: JOURNAL D'AUDIT IMMUABLE (Blockchain-like)
// Conforme BPF/GMP - Traçabilité Qualité
// ============================================================

/**
 * Génère un hash SHA-256 pour l'intégrité de l'entrée
 * Utilise l'API Web Crypto disponible dans Cloudflare Workers
 */
async function generateEntryHash(data: string): Promise<string> {
  const encoder = new TextEncoder()
  const dataBuffer = encoder.encode(data)
  const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
}

/**
 * POST /api/history/audit - Enregistre une entrée IMMUABLE
 * Fire-and-Forget pour ne pas bloquer l'UI
 * 
 * 🔧 v9.6.23: Utilisation de batch() pour atomicité (éviter race conditions)
 */
historyRoutes.post('/audit', async (c) => {
  try {
    const { D2 } = c.env
    
    if (!D2) {
      return c.json({ success: false }, 200)
    }
    
    const body = await c.req.json()
    const timestamp = new Date().toISOString()
    
    // 🔧 v9.6.23: Utiliser une approche plus robuste avec UUID pour éviter les collisions
    // Générer un ID unique basé sur timestamp + random pour identifier cette entrée
    const uniqueId = `${Date.now()}_${Math.random().toString(36).substring(2, 11)}`
    
    // 1️⃣ Récupérer les métadonnées de la chaîne avec lock simulé
    // En D1, on ne peut pas vraiment faire de lock, donc on accepte les doublons
    const metadata = await D2.prepare(
      `SELECT last_sequence_number, last_entry_hash FROM audit_chain_metadata WHERE id = 1`
    ).first() as any
    
    const newSequence = (metadata?.last_sequence_number || 0) + 1
    const previousHash = metadata?.last_entry_hash || 'GENESIS'
    
    // 2️⃣ Construire les données pour le hash
    // 🔧 v9.6.23: IMPORTANT - Normaliser TOUTES les valeurs à null (pas undefined)
    // pour garantir que JSON.stringify produit le même résultat lors de la vérification
    const entryData = JSON.stringify({
      sequence: newSequence,
      previous: previousHash,
      timestamp: timestamp,
      action: body.action || 'UPDATE',
      date: body.production_date || body.date || null,
      hour: body.hour || null,
      team: body.team_number || body.team || null,
      field: body.field || 'production_entry',
      oldVal: body.oldVal || null,
      newVal: body.newVal || null,
      operator: body.operator_id || body.operator_name || null,
      reason: body.change_reason || null
    })
    
    // 3️⃣ Générer le hash d'intégrité
    const entryHash = await generateEntryHash(entryData)
    
    // 4️⃣ 🔧 v9.6.23: Utiliser batch() pour atomicité - INSERT + UPDATE ensemble
    // Cela réduit les race conditions mais ne les élimine pas totalement en D1
    try {
      await D2.batch([
        // INSERT l'entrée audit
        D2.prepare(`
          INSERT INTO audit_trail 
          (timestamp, action_type, table_name, record_id, production_date, hour, team_number,
           field_name, old_value, new_value, operator_id, operator_name, workstation,
           change_reason, user_agent, ip_address, session_id, client_timestamp,
           previous_hash, entry_hash, sequence_number)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
          timestamp,
          body.action || 'UPDATE',
          'production_data',
          body.id || null,
          body.production_date || body.date || '',
          body.hour || '',
          body.team_number || body.team || 0,
          body.field || 'production_entry',
          body.oldVal || null,
          body.newVal || null,
          body.operator_id || null,
          body.operator_name || null,
          body.workstation || null,
          body.change_reason || null,
          c.req.header('User-Agent') || 'Unknown',
          c.req.header('CF-Connecting-IP') || c.req.header('X-Forwarded-For') || 'Unknown',
          body.session_id || null,
          body.client_timestamp || null,
          previousHash,
          entryHash,
          newSequence
        ),
        // UPDATE les métadonnées (avec condition pour éviter régression)
        D2.prepare(`
          UPDATE audit_chain_metadata 
          SET last_sequence_number = MAX(last_sequence_number, ?), 
              last_entry_hash = ?, 
              total_entries = total_entries + 1
          WHERE id = 1
        `).bind(newSequence, entryHash)
      ])
    } catch (batchError) {
      // En cas d'erreur batch, essayer l'approche séquentielle (fallback)
      console.warn('⚠️ [AUDIT] Batch failed, trying sequential:', batchError)
      
      await D2.prepare(`
        INSERT INTO audit_trail 
        (timestamp, action_type, table_name, record_id, production_date, hour, team_number,
         field_name, old_value, new_value, operator_id, operator_name, workstation,
         change_reason, user_agent, ip_address, session_id, client_timestamp,
         previous_hash, entry_hash, sequence_number)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        timestamp,
        body.action || 'UPDATE',
        'production_data',
        body.id || null,
        body.production_date || body.date || '',
        body.hour || '',
        body.team_number || body.team || 0,
        body.field || 'production_entry',
        body.oldVal || null,
        body.newVal || null,
        body.operator_id || null,
        body.operator_name || null,
        body.workstation || null,
        body.change_reason || null,
        c.req.header('User-Agent') || 'Unknown',
        c.req.header('CF-Connecting-IP') || c.req.header('X-Forwarded-For') || 'Unknown',
        body.session_id || null,
        body.client_timestamp || null,
        previousHash,
        entryHash,
        newSequence
      ).run()
      
      await D2.prepare(`
        UPDATE audit_chain_metadata 
        SET last_sequence_number = ?, last_entry_hash = ?, total_entries = total_entries + 1
        WHERE id = 1
      `).bind(newSequence, entryHash).run()
    }
    
    console.log(`📝 [AUDIT #${newSequence}] ${body.action || 'UPDATE'} ${body.hour} T${body.team_number} | Hash: ${entryHash.substring(0, 8)}...`)
    
    return c.json({ 
      success: true, 
      sequence: newSequence,
      hash: entryHash 
    })
    
  } catch (e) {
    console.error('⚠️ [AUDIT] Erreur (non bloquante):', e)
    return c.json({ success: false }, 200)
  }
})

/**
 * GET /api/history/audit/logs - Lecture des logs d'audit
 * v9.6.17: Filtres améliorés pour interface utilisateur
 */
historyRoutes.get('/audit/logs', async (c) => {
  try {
    const { D2 } = c.env
    
    if (!D2) {
      return c.json({ success: false, error: 'D2 not available' }, 503)
    }
    
    const date = c.req.query('date')
    const dateFrom = c.req.query('date_from') // v9.6.17: Filtre période
    const dateTo = c.req.query('date_to')     // v9.6.17: Filtre période
    const hour = c.req.query('hour')
    const team = c.req.query('team')          // v9.6.17: Filtre équipe
    const operator = c.req.query('operator')
    const action = c.req.query('action')      // v9.6.17: Filtre type action
    const limit = parseInt(c.req.query('limit') || '100')
    const offset = parseInt(c.req.query('offset') || '0') // v9.6.17: Pagination
    
    let query = `SELECT * FROM audit_trail`
    const bindings: any[] = []
    const conditions: string[] = []
    
    // Filtre date exacte ou période
    if (date) {
      conditions.push(`production_date = ?`)
      bindings.push(date)
    } else if (dateFrom || dateTo) {
      if (dateFrom) {
        conditions.push(`production_date >= ?`)
        bindings.push(dateFrom)
      }
      if (dateTo) {
        conditions.push(`production_date <= ?`)
        bindings.push(dateTo)
      }
    }
    
    if (hour) {
      conditions.push(`hour = ?`)
      bindings.push(hour)
    }
    
    // v9.6.17: Filtre équipe
    if (team && team !== 'all') {
      conditions.push(`team_number = ?`)
      bindings.push(parseInt(team))
    }
    
    if (operator) {
      conditions.push(`(operator_id = ? OR operator_name LIKE ? OR session_id = ?)`)
      bindings.push(operator, `%${operator}%`, operator)
    }
    
    // v9.6.17: Filtre type d'action
    if (action) {
      conditions.push(`action_type = ?`)
      bindings.push(action)
    }
    
    if (conditions.length > 0) {
      query += ` WHERE ${conditions.join(' AND ')}`
    }
    
    query += ` ORDER BY sequence_number DESC LIMIT ? OFFSET ?`
    bindings.push(limit, offset)
    
    const result = await D2.prepare(query).bind(...bindings).all()
    
    // v9.6.17: Compter le total pour la pagination
    let countQuery = `SELECT COUNT(*) as total FROM audit_trail`
    if (conditions.length > 0) {
      // Retirer limit et offset des bindings pour le count
      const countBindings = bindings.slice(0, -2)
      countQuery += ` WHERE ${conditions.join(' AND ')}`
      const countResult = await D2.prepare(countQuery).bind(...countBindings).first() as any
      var totalCount = countResult?.total || 0
    } else {
      const countResult = await D2.prepare(`SELECT COUNT(*) as total FROM audit_trail`).first() as any
      var totalCount = countResult?.total || 0
    }
    
    return c.json({
      success: true,
      source: 'D2_AUDIT_TRAIL',
      immutable: true,
      count: result.results?.length || 0,
      total: totalCount,
      offset: offset,
      limit: limit,
      logs: result.results || []
    })
    
  } catch (error) {
    console.error('❌ [AUDIT LOGS] Erreur:', error)
    return serverError(c, error, 500);}
})

/**
 * GET /api/history/audit/verify - Vérification d'intégrité de la chaîne
 * 🔧 v9.6.23: Tolérant aux race conditions (doublons de sequence)
 * 
 * En cas de requêtes simultanées, plusieurs entrées peuvent avoir le même sequence_number
 * La vérification cherche donc le hash attendu parmi TOUTES les entrées de la séquence précédente
 */
historyRoutes.get('/audit/verify', async (c) => {
  try {
    const { D2 } = c.env
    
    if (!D2) {
      return c.json({ success: false, error: 'D2 not available' }, 503)
    }
    
    // Récupérer toutes les entrées ordonnées par séquence puis par id
    const entries = await D2.prepare(
      `SELECT id, sequence_number, previous_hash, entry_hash, timestamp, action_type, 
              production_date, hour, team_number, field_name, old_value, new_value,
              operator_id, operator_name, change_reason
       FROM audit_trail ORDER BY sequence_number ASC, id ASC`
    ).all()
    
    const results = entries.results || []
    
    if (results.length === 0) {
      return c.json({
        success: true,
        chain_valid: true,
        total_entries: 0,
        verified_at: new Date().toISOString(),
        message: '✅ Aucune entrée dans le journal d\'audit'
      })
    }
    
    // Grouper les entrées par sequence_number (pour gérer les doublons dus aux race conditions)
    const entriesBySequence = new Map<number, any[]>()
    for (const entry of results as any[]) {
      const seq = entry.sequence_number
      if (!entriesBySequence.has(seq)) {
        entriesBySequence.set(seq, [])
      }
      entriesBySequence.get(seq)!.push(entry)
    }
    
    // Obtenir les séquences triées
    const sequences = Array.from(entriesBySequence.keys()).sort((a, b) => a - b)
    
    let isValid = true
    let brokenAt: number | null = null
    let errorReason = ''
    let validHashes = new Set<string>(['GENESIS']) // Hash valides pour la prochaine séquence
    let verifiedCount = 0
    let duplicatesCount = 0
    
    for (const seq of sequences) {
      const seqEntries = entriesBySequence.get(seq)!
      
      // Compter les doublons
      if (seqEntries.length > 1) {
        duplicatesCount += seqEntries.length - 1
      }
      
      const nextValidHashes = new Set<string>()
      let anyValidInSequence = false
      
      for (const entry of seqEntries) {
        // 1️⃣ Vérifier que previous_hash est dans l'ensemble des hash valides
        if (!validHashes.has(entry.previous_hash)) {
          // Ce n'est pas forcément une erreur si d'autres entrées de cette séquence sont valides
          continue
        }
        
        // 2️⃣ Recalculer le hash pour vérifier l'intégrité des données
        // 🔧 v9.6.23: Normaliser à null pour correspondre à la création
        const entryData = JSON.stringify({
          sequence: entry.sequence_number,
          previous: entry.previous_hash,
          timestamp: entry.timestamp,
          action: entry.action_type,
          date: entry.production_date || null,
          hour: entry.hour || null,
          team: entry.team_number || null,
          field: entry.field_name,
          oldVal: entry.old_value || null,
          newVal: entry.new_value || null,
          operator: entry.operator_id || entry.operator_name || null,
          reason: entry.change_reason || null
        })
        
        const recalculatedHash = await generateEntryHash(entryData)
        
        if (recalculatedHash !== entry.entry_hash) {
          // Hash corrompu - mais continuer à vérifier les autres entrées de la séquence
          continue
        }
        
        // Cette entrée est valide
        anyValidInSequence = true
        nextValidHashes.add(entry.entry_hash)
        verifiedCount++
      }
      
      if (!anyValidInSequence) {
        // Aucune entrée valide dans cette séquence
        isValid = false
        brokenAt = seq
        errorReason = seqEntries.length > 1 
          ? `Aucune entrée valide parmi les ${seqEntries.length} doublons`
          : `Hash corrompu ou previous_hash invalide`
        break
      }
      
      // Mettre à jour les hash valides pour la prochaine séquence
      validHashes = nextValidHashes
    }
    
    // Mettre à jour la date de vérification
    if (isValid) {
      await D2.prepare(
        `UPDATE audit_chain_metadata SET last_verified_at = CURRENT_TIMESTAMP WHERE id = 1`
      ).run()
    }
    
    return c.json({
      success: true,
      chain_valid: isValid,
      total_entries: results.length,
      verified_entries: verifiedCount,
      duplicate_entries: duplicatesCount,
      unique_sequences: sequences.length,
      broken_at_sequence: brokenAt,
      error_reason: errorReason || undefined,
      verified_at: new Date().toISOString(),
      message: isValid 
        ? `✅ Chaîne d'audit intègre (${verifiedCount} entrées vérifiées, ${duplicatesCount} doublons tolérés)`
        : `❌ ALERTE: Chaîne brisée à la séquence #${brokenAt} - ${errorReason}`
    })
    
  } catch (error) {
    console.error('❌ [AUDIT VERIFY] Erreur:', error)
    return serverError(c, error, 500);}
})

/**
 * GET /api/history/audit/timeline - Chronologie des modifications par créneau
 * v9.6.17: Pour affichage dans l'interface historique
 */
historyRoutes.get('/audit/timeline', async (c) => {
  try {
    const { D2 } = c.env
    
    if (!D2) {
      return c.json({ success: false, error: 'D2 not available' }, 503)
    }
    
    const date = c.req.query('date')
    const team = c.req.query('team')
    
    if (!date) {
      return c.json({ success: false, error: 'date parameter required' }, 400)
    }
    
    // Récupérer toutes les modifications pour cette date, groupées par heure
    let query = `
      SELECT 
        hour,
        COUNT(*) as modification_count,
        GROUP_CONCAT(DISTINCT session_id) as sessions,
        MIN(timestamp) as first_modification,
        MAX(timestamp) as last_modification,
        json_group_array(json_object(
          'id', id,
          'timestamp', timestamp,
          'action', action_type,
          'field', field_name,
          'old_value', old_value,
          'new_value', new_value,
          'sequence', sequence_number,
          'hash', substr(entry_hash, 1, 12)
        )) as modifications
      FROM audit_trail
      WHERE production_date = ?
    `
    const bindings: any[] = [date]
    
    if (team && team !== 'all') {
      query += ` AND team_number = ?`
      bindings.push(parseInt(team))
    }
    
    query += ` GROUP BY hour ORDER BY hour ASC`
    
    const result = await D2.prepare(query).bind(...bindings).all()
    
    // Parser les JSON groupés
    const timeline = (result.results || []).map((row: any) => ({
      hour: row.hour,
      modification_count: row.modification_count,
      sessions: row.sessions ? row.sessions.split(',').filter(Boolean) : [],
      first_modification: row.first_modification,
      last_modification: row.last_modification,
      modifications: JSON.parse(row.modifications || '[]')
    }))
    
    return c.json({
      success: true,
      source: 'D2_AUDIT_TIMELINE',
      date: date,
      team: team || 'all',
      hourly_modifications: timeline,
      total_hours_modified: timeline.length
    })
    
  } catch (error) {
    console.error('❌ [AUDIT TIMELINE] Erreur:', error)
    return serverError(c, error, 500);}
})

/**
 * GET /api/history/audit/summary - Résumé des modifications par date
 * v9.6.17: Vue globale pour le calendrier
 */
historyRoutes.get('/audit/summary', async (c) => {
  try {
    const { D2 } = c.env
    
    if (!D2) {
      return c.json({ success: false, error: 'D2 not available' }, 503)
    }
    
    const days = parseInt(c.req.query('days') || '30')
    
    // Résumé des modifications par date
    const result = await D2.prepare(`
      SELECT 
        production_date,
        COUNT(*) as total_modifications,
        COUNT(DISTINCT hour) as hours_modified,
        COUNT(DISTINCT session_id) as unique_sessions,
        COUNT(DISTINCT team_number) as teams_involved,
        MIN(timestamp) as first_modification,
        MAX(timestamp) as last_modification
      FROM audit_trail
      WHERE production_date >= date('now', '-' || ? || ' days')
      GROUP BY production_date
      ORDER BY production_date DESC
    `).bind(days).all()
    
    return c.json({
      success: true,
      source: 'D2_AUDIT_SUMMARY',
      days_requested: days,
      summary: result.results || []
    })
    
  } catch (error) {
    console.error('❌ [AUDIT SUMMARY] Erreur:', error)
    return serverError(c, error, 500);}
})

/**
 * GET /api/history/audit/chain - Métadonnées de la chaîne d'audit
 */
historyRoutes.get('/audit/chain', async (c) => {
  try {
    const { D2 } = c.env
    
    if (!D2) {
      return c.json({ success: false, error: 'D2 not available' }, 503)
    }
    
    const metadata = await D2.prepare(
      `SELECT * FROM audit_chain_metadata WHERE id = 1`
    ).first()
    
    return c.json({
      success: true,
      chain: metadata
    })
    
  } catch (error) {
    return serverError(c, error, 500);}
})

// ============================================================
// 🕐 v9.6.26: TIME TRAVEL - Historique et restauration granulaire
// ============================================================

/**
 * GET /api/history/audit/cell/:date/:hour/:team/:field
 * Récupère l'historique complet d'une cellule spécifique
 */
historyRoutes.get('/audit/cell/:date/:hour/:team/:field', async (c) => {
  try {
    const { D2 } = c.env
    
    if (!D2) {
      return c.json({ success: false, error: 'D2 not available' }, 503)
    }
    
    const date = c.req.param('date')
    const hour = decodeURIComponent(c.req.param('hour'))
    const team = parseInt(c.req.param('team'))
    const field = c.req.param('field')
    
    console.log(`🕐 [TIME TRAVEL] Historique cellule: ${date} ${hour} T${team} - ${field}`)
    
    // Récupérer toutes les modifications de cette cellule
    const result = await D2.prepare(`
      SELECT 
        id, timestamp, action_type, field_name,
        old_value, new_value, operator_id, operator_name,
        change_reason, session_id, sequence_number, 
        substr(entry_hash, 1, 12) as hash_prefix
      FROM audit_trail
      WHERE production_date = ? 
        AND hour = ? 
        AND team_number = ?
        AND (field_name = ? OR field_name = 'production_entry')
      ORDER BY id DESC
    `).bind(date, hour, team, field).all()
    
    // Extraire les valeurs du champ si stockées dans production_entry
    const history = (result.results || []).map((entry: any) => {
      let oldVal = entry.old_value
      let newVal = entry.new_value
      
      // Si c'est un production_entry, extraire la valeur du champ spécifique
      if (entry.field_name === 'production_entry') {
        try {
          const oldObj = oldVal ? JSON.parse(oldVal) : {}
          const newObj = newVal ? JSON.parse(newVal) : {}
          
          // Mapping des noms de champs
          const fieldMap: Record<string, string> = {
            'quantity_produced': 'quantity_produced',
            'quantity_compliant': 'quantity_compliant',
            'downtime_minutes': 'downtime_minutes',
            'operator_comment': 'operator_comment',
            'produced': 'quantity_produced',
            'compliant': 'quantity_compliant',
            'downtime': 'downtime_minutes',
            'comment': 'operator_comment'
          }
          
          const mappedField = fieldMap[field] || field
          
          if (mappedField in oldObj || mappedField in newObj) {
            oldVal = oldObj[mappedField] ?? null
            newVal = newObj[mappedField] ?? null
          }
        } catch (e) {
          // Garder les valeurs brutes si parse échoue
        }
      }
      
      return {
        id: entry.id,
        timestamp: entry.timestamp,
        action: entry.action_type,
        field: entry.field_name,
        old_value: oldVal,
        new_value: newVal,
        operator: entry.operator_id || entry.operator_name || 'Inconnu',
        reason: entry.change_reason,
        session: entry.session_id,
        sequence: entry.sequence_number,
        hash: entry.hash_prefix
      }
    })
    
    // Récupérer la valeur actuelle depuis D2
    const currentData = await D2.prepare(`
      SELECT * FROM production_data
      WHERE production_date = ? AND hour = ? AND team_number = ?
    `).bind(date, hour, team).first() as any
    
    const currentValue = currentData ? currentData[field] : null
    
    return c.json({
      success: true,
      cell: {
        date,
        hour,
        team,
        field,
        current_value: currentValue
      },
      history: history,
      total_changes: history.length,
      message: history.length > 0 
        ? `📜 ${history.length} modification(s) trouvée(s)` 
        : '✨ Aucune modification enregistrée'
    })
    
  } catch (error) {
    console.error('❌ [TIME TRAVEL] Erreur:', error)
    return serverError(c, error, 500);}
})

/**
 * POST /api/history/audit/rollback
 * Restaure une valeur antérieure et crée un log ROLLBACK
 */
historyRoutes.post('/audit/rollback', async (c) => {
  try {
    const { DB, D2 } = c.env
    
    if (!DB || !D2) {
      return c.json({ success: false, error: 'Databases not available' }, 503)
    }
    
    const body = await c.req.json()
    const { 
      production_date, 
      hour, 
      team_number, 
      field,
      restore_value,
      restore_from_audit_id,
      operator_name,
      reason
    } = body
    
    if (!production_date || !hour || !team_number || !field) {
      return c.json({ success: false, error: 'Missing required parameters' }, 400)
    }
    
    // Whitelist stricte : le nom de colonne SQL ne provient jamais de l'entrée brute.
    const fieldMap: Record<string, string> = {
      'quantity_produced': 'quantity_produced',
      'quantity_compliant': 'quantity_compliant',
      'downtime_minutes': 'downtime_minutes',
      'supervisor_comment': 'supervisor_comment',
      'produced': 'quantity_produced',
      'compliant': 'quantity_compliant',
      'downtime': 'downtime_minutes'
      // 'operator_comment' / 'comment' retirés : colonne supprimée de production_data par la migration 0029 (D3: comments_store)
    }
    
    if (typeof field !== 'string' || !Object.prototype.hasOwnProperty.call(fieldMap, field)) {
      return c.json({ success: false, error: 'Champ de rollback non autorisé' }, 400)
    }
    
    const columnName = fieldMap[field]
    
    console.log(`⏪ [ROLLBACK] ${production_date} ${hour} T${team_number} - ${columnName} → ${restore_value}`)
    
    // 1. Récupérer la valeur actuelle (avant rollback)
    const currentData = await DB.prepare(`
      SELECT * FROM production_data
      WHERE production_date = ? AND hour = ? AND team_number = ?
    `).bind(production_date, hour, team_number).first() as any
    
    const oldValue = currentData ? currentData[columnName] : null
    
    // 2. Vérifier que la valeur est différente
    if (String(oldValue) === String(restore_value)) {
      return c.json({ 
        success: false, 
        error: 'La valeur est déjà identique, pas de rollback nécessaire' 
      }, 400)
    }
    
    // 4. Mettre à jour D1 (production)
    await DB.prepare(`
      UPDATE production_data 
      SET ${columnName} = ?, updated_at = CURRENT_TIMESTAMP
      WHERE production_date = ? AND hour = ? AND team_number = ?
    `).bind(restore_value, production_date, hour, team_number).run()
    
    // 5. Mettre à jour D2 (historique)
    await D2.prepare(`
      UPDATE production_data 
      SET ${columnName} = ?, updated_at = CURRENT_TIMESTAMP
      WHERE production_date = ? AND hour = ? AND team_number = ?
    `).bind(restore_value, production_date, hour, team_number).run()
    
    // 6. Créer le log d'audit ROLLBACK
    const timestamp = new Date().toISOString()
    
    // Récupérer métadonnées de la chaîne
    const metadata = await D2.prepare(
      `SELECT last_sequence_number, last_entry_hash FROM audit_chain_metadata WHERE id = 1`
    ).first() as any
    
    const newSequence = (metadata?.last_sequence_number || 0) + 1
    const previousHash = metadata?.last_entry_hash || 'GENESIS'
    
    // Créer les données pour le hash
    const entryData = JSON.stringify({
      sequence: newSequence,
      previous: previousHash,
      timestamp: timestamp,
      action: 'ROLLBACK',
      date: production_date || null,
      hour: hour || null,
      team: team_number || null,
      field: field,
      oldVal: String(oldValue) || null,
      newVal: String(restore_value) || null,
      operator: operator_name || null,
      reason: reason || `Restauration depuis audit #${restore_from_audit_id}` || null
    })
    
    // Calculer le hash
    const encoder = new TextEncoder()
    const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(entryData))
    const hashArray = Array.from(new Uint8Array(hashBuffer))
    const entryHash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
    
    // Insérer dans audit_trail avec transaction
    await D2.batch([
      D2.prepare(`
        INSERT INTO audit_trail 
        (timestamp, action_type, table_name, production_date, hour, team_number,
         field_name, old_value, new_value, operator_name, change_reason,
         previous_hash, entry_hash, sequence_number)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        timestamp, 'ROLLBACK', 'production_data', production_date, hour, team_number,
        field, String(oldValue), String(restore_value), operator_name || 'SUPERVISOR',
        reason || `Restauration depuis audit #${restore_from_audit_id}`,
        previousHash, entryHash, newSequence
      ),
      D2.prepare(`
        UPDATE audit_chain_metadata 
        SET last_sequence_number = ?, last_entry_hash = ?, total_entries = total_entries + 1
        WHERE id = 1
      `).bind(newSequence, entryHash)
    ])
    
    console.log(`✅ [ROLLBACK] Succès: ${field} = ${oldValue} → ${restore_value}`)
    
    return c.json({
      success: true,
      message: 'Rollback effectué avec succès',
      rollback: {
        date: production_date,
        hour,
        team: team_number,
        field,
        previous_value: oldValue,
        restored_value: restore_value,
        from_audit_id: restore_from_audit_id
      },
      audit: {
        sequence: newSequence,
        hash_prefix: entryHash.substring(0, 12),
        action: 'ROLLBACK'
      }
    })
    
  } catch (error) {
    console.error('❌ [ROLLBACK] Erreur:', error)
    return serverError(c, error, 500);}
})

/**
 * GET /api/history/audit/cell-summary/:date/:hour/:team
 * Résumé rapide de toutes les cellules modifiées pour un créneau
 */
historyRoutes.get('/audit/cell-summary/:date/:hour/:team', async (c) => {
  try {
    const { D2 } = c.env
    
    if (!D2) {
      return c.json({ success: false, error: 'D2 not available' }, 503)
    }
    
    const date = c.req.param('date')
    const hour = decodeURIComponent(c.req.param('hour'))
    const team = parseInt(c.req.param('team'))
    
    // Compter les modifications par champ
    const result = await D2.prepare(`
      SELECT 
        field_name,
        COUNT(*) as change_count,
        MAX(timestamp) as last_change
      FROM audit_trail
      WHERE production_date = ? AND hour = ? AND team_number = ?
      GROUP BY field_name
      ORDER BY change_count DESC
    `).bind(date, hour, team).all()
    
    return c.json({
      success: true,
      slot: { date, hour, team },
      fields_modified: result.results || [],
      total_modifications: (result.results || []).reduce((sum: number, r: any) => sum + r.change_count, 0)
    })
    
  } catch (error) {
    return serverError(c, error, 500);}
})

/**
 * POST /api/history/audit/reset - Réinitialise la chaîne d'audit
 * ⚠️ ATTENTION: Supprime toutes les entrées d'audit existantes
 * À utiliser uniquement pour corriger une chaîne corrompue
 */
historyRoutes.post('/audit/reset', async (c) => {
  try {
    const { D2 } = c.env
    
    if (!D2) {
      return c.json({ success: false, error: 'D2 not available' }, 503)
    }
    
    const body = await c.req.json().catch(() => ({}))
    
    // Sécurité: Exiger confirmation explicite
    if (body.confirm !== 'RESET_AUDIT_CHAIN') {
      return c.json({ 
        success: false, 
        error: 'Confirmation required: send { "confirm": "RESET_AUDIT_CHAIN" }' 
      }, 400)
    }
    
    console.log('⚠️ [AUDIT RESET] Réinitialisation de la chaîne d\'audit...')
    
    // Compter les entrées avant suppression
    const countBefore = await D2.prepare('SELECT COUNT(*) as count FROM audit_trail').first() as any
    
    // Supprimer toutes les entrées
    await D2.prepare('DELETE FROM audit_trail').run()
    
    // Réinitialiser les métadonnées
    await D2.prepare(`
      UPDATE audit_chain_metadata 
      SET last_sequence_number = 0, 
          last_entry_hash = NULL, 
          total_entries = 0,
          last_verified_at = NULL
      WHERE id = 1
    `).run()
    
    console.log(`✅ [AUDIT RESET] ${countBefore?.count || 0} entrées supprimées, chaîne réinitialisée`)
    
    return c.json({
      success: true,
      message: 'Chaîne d\'audit réinitialisée',
      entries_deleted: countBefore?.count || 0,
      reset_at: new Date().toISOString()
    })
    
  } catch (error) {
    console.error('❌ [AUDIT RESET] Erreur:', error)
    return serverError(c, error, 500);}
})

/**
 * GET /api/history/audit/entry/:id - Détail d'une entrée avec preuve d'intégrité
 * 🔧 v9.6.23: Inclut debug de hash pour diagnostic
 */
historyRoutes.get('/audit/entry/:id', async (c) => {
  try {
    const { D2 } = c.env
    const id = c.req.param('id')
    
    if (!D2) {
      return c.json({ success: false, error: 'D2 not available' }, 503)
    }
    
    const entry = await D2.prepare(
      `SELECT * FROM audit_trail WHERE id = ?`
    ).bind(id).first() as any
    
    if (!entry) {
      return c.json({ success: false, error: 'Entry not found' }, 404)
    }
    
    // 🔧 v9.6.23: Recalculer le hash pour debug (avec normalisation à null)
    const entryData = JSON.stringify({
      sequence: entry.sequence_number,
      previous: entry.previous_hash,
      timestamp: entry.timestamp,
      action: entry.action_type,
      date: entry.production_date || null,
      hour: entry.hour || null,
      team: entry.team_number || null,
      field: entry.field_name,
      oldVal: entry.old_value || null,
      newVal: entry.new_value || null,
      operator: entry.operator_id || entry.operator_name || null,
      reason: entry.change_reason || null
    })
    
    const recalculatedHash = await generateEntryHash(entryData)
    const hashMatches = recalculatedHash === entry.entry_hash
    
    return c.json({
      success: true,
      entry: entry,
      integrity: {
        sequence: entry.sequence_number,
        hash: entry.entry_hash,
        previous_hash: entry.previous_hash,
        message: 'Cette entrée fait partie d\'une chaîne immuable et vérifiable'
      },
      debug: {
        recalculated_hash: recalculatedHash,
        stored_hash: entry.entry_hash,
        hash_matches: hashMatches,
        entry_data_for_hash: entryData
      }
    })
    
  } catch (error) {
    return serverError(c, error, 500);}
})

// ============================================================
// LECTURE HISTORIQUE - GET /api/history/:date
// 🔧 v9.6.33: FALLBACK D2 → D1 pour anciennes dates non synchronisées
// ============================================================
historyRoutes.get('/:date', async (c) => {
  try {
    const { DB, D2 } = c.env
    const date = c.req.param('date')
    const team = c.req.query('team') || 'all'
    
    if (!D2) {
      console.error('❌ [D2] Database D2 non configurée')
      return c.json({ success: false, error: 'History database not available' }, 503)
    }
    
    console.log(`📖 [D2 READ] Lecture historique: ${date}, team=${team}`)
    
    let query = `
      SELECT * FROM production_data 
      WHERE production_date = ?
    `
    const bindings: any[] = [date]
    
    if (team !== 'all') {
      query += ` AND team_number = ?`
      bindings.push(parseInt(team))
    }
    
    query += ` ORDER BY hour ASC`
    
    const result = await D2.prepare(query).bind(...bindings).all()
    
    console.log(`✅ [D2 READ] ${result.results?.length || 0} lignes trouvées dans D2`)
    
    // 🔧 v9.6.33: FALLBACK vers D1 si D2 est vide pour cette date
    // Cela permet de charger les anciennes données qui n'ont pas été synchronisées vers D2
    if ((!result.results || result.results.length === 0) && DB) {
      console.log(`⚠️ [v9.6.33 FALLBACK] D2 vide pour ${date} → Tentative D1...`)
      
      try {
        // Construire la même requête pour D1
        let d1Query = `
          SELECT * FROM production_data 
          WHERE production_date = ?
        `
        const d1Bindings: any[] = [date]
        
        if (team !== 'all') {
          d1Query += ` AND team_number = ?`
          d1Bindings.push(parseInt(team))
        }
        
        d1Query += ` ORDER BY hour ASC`
        
        const d1Result = await DB.prepare(d1Query).bind(...d1Bindings).all()
        
        if (d1Result.results && d1Result.results.length > 0) {
          console.log(`✅ [v9.6.33 FALLBACK] ${d1Result.results.length} lignes trouvées dans D1 (fallback)`)
          
          // 🔧 v9.6.33: Synchroniser automatiquement vers D2 pour les prochaines fois
          // (fire-and-forget pour ne pas bloquer la réponse)
          try {
            // 🔥 v9.6.62 FIX: Normaliser le format d'heure pour éviter les doublons HH:00 vs HHh-HHh
          const syncPromises = (d1Result.results as any[]).map(record => 
              D2.prepare(`
                INSERT OR REPLACE INTO production_data 
                (production_date, hour, team_number, quantity_produced, quantity_compliant,
                 downtime_minutes, operator_comment, supervisor_comment, fabrication_order,
                 batch_number, impact_trs, created_at, updated_at, synced_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
              `).bind(
                record.production_date,
                normalizeHourFormat(record.hour),
                record.team_number,
                record.quantity_produced,
                record.quantity_compliant,
                record.downtime_minutes || 0,
                record.operator_comment || '',
                record.supervisor_comment || '',
                record.fabrication_order || '',
                record.batch_number || '',
                record.impact_trs ?? 1.0,
                record.created_at,
                record.updated_at
              ).run()
            )
            
            // Attendre la sync (max 2 secondes)
            await Promise.race([
              Promise.all(syncPromises),
              new Promise(resolve => setTimeout(resolve, 2000))
            ])
            
            console.log(`🔄 [v9.6.33 FALLBACK] Données D1 synchronisées vers D2 pour ${date}`)
          } catch (syncError) {
            console.warn(`⚠️ [v9.6.33 FALLBACK] Sync D1→D2 échouée:`, syncError)
            // Continuer même si la sync échoue
          }
          
          return c.json({
            success: true,
            source: 'D1_FALLBACK',  // Indiquer que les données viennent de D1
            readonly: true,
            data: d1Result.results || [],
            count: d1Result.results?.length || 0,
            fallback: true,
            message: 'Données chargées depuis D1 (anciennes données non synchronisées)'
          })
        } else {
          console.log(`⚠️ [v9.6.33 FALLBACK] D1 aussi vide pour ${date}`)
        }
      } catch (d1Error) {
        console.error(`❌ [v9.6.33 FALLBACK] Erreur lecture D1:`, d1Error)
        // Continuer avec D2 vide
      }
    }
    
    return c.json({
      success: true,
      source: 'D2_HISTORY',
      readonly: true,
      data: result.results || [],
      count: result.results?.length || 0
    })
    
  } catch (error) {
    console.error('❌ [D2 READ] Erreur:', error)
    return serverError(c, error, 500);}
})

// ============================================================
// LECTURE JUSTIFICATIONS HISTORIQUE
// 🔧 v9.6.33: FALLBACK D2 → D1 pour anciennes justifications
// ============================================================
historyRoutes.get('/:date/justifications', async (c) => {
  try {
    const { DB, D2 } = c.env
    const date = c.req.param('date')
    const team = c.req.query('team') || 'all'
    
    if (!D2) {
      return c.json({ success: false, error: 'History database not available' }, 503)
    }
    
    let query = `
      SELECT * FROM downtime_justifications 
      WHERE production_date = ?
    `
    const bindings: any[] = [date]
    
    if (team !== 'all') {
      query += ` AND team_number = ?`
      bindings.push(parseInt(team))
    }
    
    const result = await D2.prepare(query).bind(...bindings).all()
    
    // 🔧 v9.6.33: FALLBACK vers D1 si D2 est vide
    if ((!result.results || result.results.length === 0) && DB) {
      console.log(`⚠️ [v9.6.33 JUSTIF FALLBACK] D2 vide pour ${date} → Tentative D1...`)
      
      try {
        let d1Query = `
          SELECT * FROM downtime_justifications 
          WHERE production_date = ?
        `
        const d1Bindings: any[] = [date]
        
        if (team !== 'all') {
          d1Query += ` AND team_number = ?`
          d1Bindings.push(parseInt(team))
        }
        
        const d1Result = await DB.prepare(d1Query).bind(...d1Bindings).all()
        
        if (d1Result.results && d1Result.results.length > 0) {
          console.log(`✅ [v9.6.33 JUSTIF FALLBACK] ${d1Result.results.length} justifications trouvées dans D1`)
          
          // Sync automatique vers D2 (fire-and-forget)
          try {
            for (const j of d1Result.results as any[]) {
              await D2.prepare(`
                INSERT OR REPLACE INTO downtime_justifications
                (production_date, hour, team_number, equipment_id, equipment_name, cause,
                 duration_minutes, is_planned, comment, created_at, synced_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
              `).bind(
                j.production_date, j.hour, j.team_number, j.equipment_id, j.equipment_name,
                j.cause, j.duration_minutes, j.is_planned, j.comment, j.created_at
              ).run()
            }
            console.log(`🔄 [v9.6.33 JUSTIF FALLBACK] Justifications D1 synchronisées vers D2 pour ${date}`)
          } catch (syncError) {
            console.warn(`⚠️ [v9.6.33 JUSTIF FALLBACK] Sync échouée:`, syncError)
          }
          
          return c.json({
            success: true,
            source: 'D1_FALLBACK',
            readonly: true,
            data: d1Result.results || [],
            fallback: true
          })
        }
      } catch (d1Error) {
        console.error(`❌ [v9.6.33 JUSTIF FALLBACK] Erreur D1:`, d1Error)
      }
    }
    
    return c.json({
      success: true,
      source: 'D2_HISTORY',
      readonly: true,
      data: result.results || []
    })
    
  } catch (error) {
    console.error('❌ [D2 JUSTIF READ] Erreur:', error)
    return serverError(c, error, 500);}
})

// ============================================================
// SYNCHRONISATION D1 → D2 (appelé manuellement ou par cron)
// ============================================================
historyRoutes.post('/sync', async (c) => {
  const startTime = Date.now()
  
  try {
    const { DB, D2 } = c.env
    
    if (!DB || !D2) {
      return c.json({ success: false, error: 'Databases not available' }, 503)
    }
    
    const body = await c.req.json().catch(() => ({}))
    const targetDate = body.date || null // null = toutes les dates passées
    
    console.log(`🔄 [SYNC D1→D2] Début synchronisation${targetDate ? ` pour ${targetDate}` : ' (toutes dates)'}`)
    
    // Obtenir la date d'aujourd'hui
    const today = new Date().toISOString().split('T')[0]
    
    // Récupérer les données de D1 (exclure aujourd'hui si pas de date spécifique)
    let query = `SELECT * FROM production_data`
    const bindings: any[] = []
    
    if (targetDate) {
      query += ` WHERE production_date = ?`
      bindings.push(targetDate)
    } else {
      // Synchroniser uniquement les jours passés (pas aujourd'hui)
      query += ` WHERE production_date < ?`
      bindings.push(today)
    }
    
    const sourceData = await DB.prepare(query).bind(...bindings).all()
    const records = sourceData.results || []
    
    console.log(`📦 [SYNC] ${records.length} enregistrements à synchroniser depuis D1`)
    
    if (records.length === 0) {
      return c.json({
        success: true,
        message: 'Aucune donnée à synchroniser',
        synced: 0
      })
    }
    
    // Insérer/mettre à jour dans D2
    let syncedCount = 0
    const errors: string[] = []
    
    for (const record of records as any[]) {
      try {
        // 🔥 v9.6.62 FIX: Normaliser le format d'heure
        const normalizedHour = normalizeHourFormat(record.hour)
        
        await D2.prepare(`
          INSERT OR REPLACE INTO production_data 
          (production_date, hour, team_number, quantity_produced, quantity_compliant,
           downtime_minutes, operator_comment, supervisor_comment, fabrication_order,
           batch_number, impact_trs, created_at, updated_at, synced_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        `).bind(
          record.production_date,
          normalizedHour,
          record.team_number,
          record.quantity_produced,
          record.quantity_compliant,
          record.downtime_minutes || 0,
          record.operator_comment || '',
          record.supervisor_comment || '',
          record.fabrication_order || '',
          record.batch_number || '',
          record.impact_trs ?? 1.0,
          record.created_at,
          record.updated_at
        ).run()
        
        syncedCount++
      } catch (err) {
        errors.push(`${record.production_date}/${record.hour}/T${record.team_number}: ${err}`)
      }
    }
    
    // Synchroniser aussi les justifications
    let justifQuery = `SELECT * FROM downtime_justifications`
    const justifBindings: any[] = []
    
    if (targetDate) {
      justifQuery += ` WHERE production_date = ?`
      justifBindings.push(targetDate)
    } else {
      justifQuery += ` WHERE production_date < ?`
      justifBindings.push(today)
    }
    
    const justifData = await DB.prepare(justifQuery).bind(...justifBindings).all()
    const justifications = justifData.results || []
    
    let justifSynced = 0
    for (const j of justifications as any[]) {
      try {
        await D2.prepare(`
          INSERT OR REPLACE INTO downtime_justifications
          (production_date, hour, team_number, equipment_id, equipment_name, cause,
           duration_minutes, is_planned, comment, created_at, synced_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        `).bind(
          j.production_date, j.hour, j.team_number, j.equipment_id, j.equipment_name,
          j.cause, j.duration_minutes, j.is_planned, j.comment, j.created_at
        ).run()
        justifSynced++
      } catch (err) {
        // Ignore duplicates
      }
    }
    
    // Mettre à jour métadonnées
    await D2.prepare(`
      UPDATE sync_metadata 
      SET last_sync_date = ?, last_sync_timestamp = CURRENT_TIMESTAMP, records_synced = ?
      WHERE id = 1
    `).bind(targetDate || today, syncedCount).run()
    
    const duration = Date.now() - startTime
    
    console.log(`✅ [SYNC D1→D2] Terminé: ${syncedCount} production + ${justifSynced} justifications en ${duration}ms`)
    
    return c.json({
      success: true,
      message: `Synchronisation terminée`,
      production_synced: syncedCount,
      justifications_synced: justifSynced,
      errors: errors.length > 0 ? errors.slice(0, 10) : undefined,
      duration_ms: duration
    })
    
  } catch (error) {
    console.error('❌ [SYNC D1→D2] Erreur:', error)
    return serverError(c, error, 500);}
})

// ============================================================
// 🔥 v9.6.25: SYNCHRONISATION AUTOMATIQUE NOCTURNE (CRON)
// Route à appeler par le planificateur local (ou un service externe autorise)
// Synchronise la veille et purge les données > 7 jours de D1
// ============================================================
historyRoutes.post('/sync/auto', async (c) => {
  const startTime = Date.now()

  try {
    const { DB, D2 } = c.env

    if (!DB || !D2) {
      return c.json({ success: false, error: 'Databases not available' }, 503)
    }

    // Authentification par secret dedie (CRON_SECRET). Fail-closed.
    const authHeader = c.req.header('X-Cron-Secret')
    const body = await c.req.json().catch(() => ({}))
    const providedSecret = authHeader || (typeof body?.secret === 'string' ? body.secret : '')
    const expectedSecret = c.env.CRON_SECRET
    const secretMatches = Boolean(expectedSecret && providedSecret)
      && await timingSafeEqualString(providedSecret, expectedSecret as string)
    if (!secretMatches) {
      console.warn('⚠️ [SYNC AUTO] Tentative non autorisée')
      return c.json({ success: false, error: 'Unauthorized' }, 401)
    }

    const requestedDate = c.req.query('date')
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    const targetDate = requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate)
      ? requestedDate
      : yesterday.toISOString().split('T')[0]

    const purgeDate = new Date()
    purgeDate.setDate(purgeDate.getDate() - 7)
    const purgeBefore = purgeDate.toISOString().split('T')[0]

    // Production D1 : schema courant uniquement (operator_comment vit dans comments_store,
    // les impacts dans downtime_justifications). Aucune colonne legacy de production_data.
    const productionData = await DB.prepare(`
      SELECT pd.production_date, pd.hour, pd.team_number,
        pd.quantity_produced, pd.quantity_compliant, pd.downtime_minutes,
        pd.fabrication_order, pd.batch_number, pd.created_at, pd.updated_at,
        COALESCE((
          SELECT cs.operator_comment FROM comments_store cs
          WHERE cs.production_date = pd.production_date
            AND cs.hour_slot = pd.hour AND cs.team_number = pd.team_number
          LIMIT 1
        ), '') AS operator_comment,
        COALESCE((
          SELECT MIN(dj.impactTRS) FROM downtime_justifications dj
          WHERE dj.production_date = pd.production_date
            AND dj.hour = pd.hour AND dj.team_number = pd.team_number
        ), 1.0) AS impact_trs
      FROM production_data pd
      WHERE pd.production_date = ?
    `).bind(targetDate).all()

    const justifData = await DB.prepare(`
      SELECT production_date, hour, team_number, category, reason,
        duration_minutes, type, created_at
      FROM downtime_justifications
      WHERE production_date = ?
    `).bind(targetDate).all()

    type ProductionRow = {
      production_date: string; hour: string; team_number: number;
      quantity_produced: string | number | null; quantity_compliant: string | number | null;
      downtime_minutes: number | null; fabrication_order: string | null; batch_number: string | null;
      created_at: string | null; updated_at: string | null; operator_comment: string; impact_trs: number;
    }
    type JustifRow = {
      production_date: string; hour: string; team_number: number;
      category: string | null; reason: string | null; duration_minutes: number | null;
      type: string | null; created_at: string | null;
    }
    const records = (productionData.results || []) as unknown as ProductionRow[]
    const justifications = (justifData.results || []) as unknown as JustifRow[]
    // D2 conserve quantity_produced/quantity_compliant en TEXT : un nombre lie tel quel
    // par better-sqlite3 peut devenir '321.0' au lieu de '321'. On fixe la representation
    // textuelle sans modifier la valeur metier (321 -> '321', '00' -> '00').
    const toArchiveText = (value: string | number | null | undefined): string | null => {
      if (value === null || value === undefined) return null
      return String(value)
    }

    // Toutes les ecritures D2 sont preparees puis executees dans UN batch atomique.
    // INSERT OR IGNORE / WHERE NOT EXISTS : compatible avec les triggers D2 qui
    // interdisent UPDATE et DELETE sur production_data et downtime_justifications.
    const d2Statements: D1PreparedStatement[] = []
    for (const record of records) {
      const normalizedHour = normalizeHourFormat(record.hour)
      d2Statements.push(D2.prepare(`
        INSERT OR IGNORE INTO production_data
        (production_date, hour, team_number, quantity_produced, quantity_compliant,
         downtime_minutes, operator_comment, supervisor_comment, fabrication_order,
         batch_number, impact_trs, created_at, updated_at, synced_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `).bind(
        record.production_date, normalizedHour, record.team_number,
        toArchiveText(record.quantity_produced), toArchiveText(record.quantity_compliant),
        record.downtime_minutes ?? 0, record.operator_comment ?? '',
        record.fabrication_order ?? '', record.batch_number ?? '',
        record.impact_trs ?? 1.0, record.created_at, record.updated_at
      ))
    }
    for (const j of justifications) {
      const cause = j.category ?? ''
      const comment = j.reason ?? ''
      const duration = j.duration_minutes ?? 0
      const isPlanned = j.type === 'planned' ? 1 : 0
      const createdAt = j.created_at ?? new Date().toISOString()
      d2Statements.push(D2.prepare(`
        INSERT INTO downtime_justifications
        (production_date, hour, team_number, equipment_id, equipment_name, cause,
         duration_minutes, is_planned, comment, created_at, synced_at)
        SELECT ?, ?, ?, NULL, NULL, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP
        WHERE NOT EXISTS (
          SELECT 1 FROM downtime_justifications
          WHERE production_date = ? AND hour = ? AND team_number = ?
            AND cause = ? AND duration_minutes = ? AND created_at = ?
        )
      `).bind(
        j.production_date, normalizeHourFormat(j.hour), j.team_number, cause, duration,
        isPlanned, comment, createdAt,
        j.production_date, normalizeHourFormat(j.hour), j.team_number, cause, duration, createdAt
      ))
    }

    // Metadonnees de synchronisation (table D2, non immutable).
    d2Statements.push(D2.prepare(`
      UPDATE sync_metadata
      SET last_sync_date = ?, last_sync_timestamp = CURRENT_TIMESTAMP, records_synced = ?
      WHERE id = 1
    `).bind(targetDate, records.length))

    // Audit chaine d'integrite : calcule avant le batch, insere dans le meme batch D2.
    const metadata = await D2.prepare(
      'SELECT last_sequence_number, last_entry_hash FROM audit_chain_metadata WHERE id = 1'
    ).first() as { last_sequence_number?: number; last_entry_hash?: string } | null
    const newSequence = (metadata?.last_sequence_number || 0) + 1
    const previousHash = metadata?.last_entry_hash || 'GENESIS'
    const timestamp = new Date().toISOString()
    const purgedProbe = await DB.prepare(
      'SELECT COUNT(*) as count FROM production_data WHERE production_date < ?'
    ).bind(purgeBefore).first() as { count?: number } | null
    const purgeCandidate = purgedProbe?.count || 0
    const auditData = JSON.stringify({
      synced_production: records.length,
      synced_justifications: justifications.length,
      purged_records: 0,
      purge_candidate: purgeCandidate,
      target_date: targetDate
    })
    const entryDataStr = JSON.stringify({
      sequence: newSequence, previous: previousHash, timestamp,
      action: 'CRON_SYNC', date: targetDate, hour: 'AUTO', team: null,
      field: 'system_sync', oldVal: null, newVal: auditData,
      operator: 'SYSTEM_CRON', reason: 'Sync automatique'
    })
    const hashBuffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(entryDataStr))
    const entryHash = Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('')
    d2Statements.push(D2.prepare(`
      INSERT INTO audit_trail
      (timestamp, action_type, table_name, production_date, hour, team_number,
       field_name, new_value, operator_id, change_reason,
       previous_hash, entry_hash, sequence_number)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      timestamp, 'CRON_SYNC', 'system', targetDate, 'AUTO', 0,
      'system_sync', auditData, 'SYSTEM_CRON', 'Sync automatique',
      previousHash, entryHash, newSequence
    ))
    d2Statements.push(D2.prepare(`
      UPDATE audit_chain_metadata
      SET last_sequence_number = ?, last_entry_hash = ?, total_entries = total_entries + 1
      WHERE id = 1
    `).bind(newSequence, entryHash))

    // 1) Archive D2 atomique : si une seule ecriture echoue, rien n'est valide.
    await D2.batch(d2Statements)

    // 2) Purge D1 uniquement apres succes D2 et apres verification de couverture.
    let purgedCount = 0
    if (purgeCandidate > 0) {
      const d2Count = await D2.prepare(
        'SELECT COUNT(*) as count FROM production_data WHERE production_date < ?'
      ).bind(purgeBefore).first() as { count?: number } | null
      if ((d2Count?.count || 0) >= purgeCandidate) {
        await DB.batch([
          DB.prepare('DELETE FROM production_data WHERE production_date < ?').bind(purgeBefore),
          DB.prepare('DELETE FROM downtime_justifications WHERE production_date < ?').bind(purgeBefore)
        ])
        purgedCount = purgeCandidate
      } else {
        console.warn('⚠️ [SYNC AUTO] Purge annulee - D2 incomplet')
      }
    }

    const duration = Date.now() - startTime
    return c.json({
      success: true,
      message: 'Synchronisation automatique terminee',
      target_date: targetDate,
      synced: { production: records.length, justifications: justifications.length },
      purged: purgedCount,
      duration_ms: duration,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('❌ [SYNC AUTO] Erreur:', error)
    return serverError(c, error, 500)
  }
})

// 🔥 v9.6.25: STATUT SYNCHRONISATION - Historique des syncs CRON
// ============================================================
historyRoutes.get('/sync/status', async (c) => {
  try {
    const { DB, D2 } = c.env
    
    if (!D2) {
      return c.json({ success: false, error: 'D2 not available' }, 503)
    }
    
    // Récupérer les métadonnées de sync
    const syncMeta = await D2.prepare(
      `SELECT * FROM sync_metadata WHERE id = 1`
    ).first()
    
    // Récupérer les dernières syncs CRON depuis audit_trail
    const cronSyncs = await D2.prepare(`
      SELECT 
        id, timestamp, production_date, new_value, 
        sequence_number, entry_hash
      FROM audit_trail 
      WHERE action_type = 'CRON_SYNC'
      ORDER BY id DESC
      LIMIT 10
    `).all()
    
    // Stats D1 vs D2
    const d1Count = await DB?.prepare(`SELECT COUNT(*) as count FROM production_data`).first() as any
    const d2Count = await D2.prepare(`SELECT COUNT(*) as count FROM production_data`).first() as any
    
    // Dates disponibles dans D2
    const d2Dates = await D2.prepare(`
      SELECT DISTINCT production_date, COUNT(*) as records
      FROM production_data
      GROUP BY production_date
      ORDER BY production_date DESC
      LIMIT 30
    `).all()
    
    // Prochaine sync théorique (03h00 UTC)
    const now = new Date()
    const nextSync = new Date()
    nextSync.setUTCHours(3, 0, 0, 0)
    if (now.getUTCHours() >= 3) {
      nextSync.setDate(nextSync.getDate() + 1)
    }
    
    return c.json({
      success: true,
      sync_status: {
        last_sync_date: syncMeta?.last_sync_date || null,
        last_sync_timestamp: syncMeta?.last_sync_timestamp || null,
        records_synced: syncMeta?.records_synced || 0,
        next_scheduled: nextSync.toISOString()
      },
      databases: {
        d1_records: d1Count?.count || 0,
        d2_records: d2Count?.count || 0,
        d2_is_larger: (d2Count?.count || 0) > (d1Count?.count || 0)
      },
      recent_cron_syncs: (cronSyncs.results || []).map((sync: any) => ({
        id: sync.id,
        timestamp: sync.timestamp,
        target_date: sync.production_date,
        details: sync.new_value ? JSON.parse(sync.new_value) : null,
        sequence: sync.sequence_number,
        hash_prefix: sync.entry_hash?.substring(0, 12)
      })),
      available_dates: d2Dates.results || [],
      message: '🔄 Sync automatique configurée (planificateur local ou cron)'
    })
    
  } catch (error) {
    console.error('❌ [SYNC STATUS] Erreur:', error)
    return serverError(c, error, 500);}
})

// ============================================================
// 🔥 v9.6.15: BACKUP TEMPS RÉEL - Sauvegarde immédiate dans D2
// Chaque modification manuelle de l'opérateur est dupliquée dans D2
// ============================================================
historyRoutes.post('/backup', async (c) => {
  try {
    const { D2 } = c.env
    
    if (!D2) {
      return c.json({ success: false, error: 'D2 not available' }, 503)
    }
    
    const body = await c.req.json()
    
    // Support batch ou single
    const records = body.records || (body.production_date ? [body] : [])
    
    if (records.length === 0) {
      return c.json({ success: false, error: 'No records to backup' }, 400)
    }
    
    console.log(`💾 [D2 BACKUP] Sauvegarde temps réel: ${records.length} enregistrement(s)`)
    
    let savedCount = 0
    const errors: string[] = []
    
    for (const record of records) {
      try {
        // Extraire les données (supporter plusieurs formats)
        const date = record.production_date || record.date
        // 🔥 v9.6.62 FIX: Normaliser le format d'heure pour éviter les doublons
        const hour = normalizeHourFormat(record.hour)
        const team = record.team_number || record.team
        const produced = record.quantity_produced ?? record.produced
        const compliant = record.quantity_compliant ?? record.compliant
        const downtime = record.downtime_minutes ?? record.downtime ?? 0
        const comment = record.operator_comment ?? record.comment ?? ''
        const supervisor = record.supervisor_comment ?? ''
        const impactTrs = record.impact_trs ?? 1.0
        
        if (!date || !hour || !team) {
          errors.push(`Missing required fields: date=${date}, hour=${hour}, team=${team}`)
          continue
        }
        
        // INSERT OR REPLACE dans D2
        await D2.prepare(`
          INSERT OR REPLACE INTO production_data 
          (production_date, hour, team_number, quantity_produced, quantity_compliant,
           downtime_minutes, operator_comment, supervisor_comment, impact_trs,
           updated_at, synced_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        `).bind(
          date,
          hour,
          team,
          produced,
          compliant,
          downtime,
          comment,
          supervisor,
          impactTrs
        ).run()
        
        savedCount++
        console.log(`✅ [D2 BACKUP] ${date} ${hour} T${team}: prod=${produced}, conf=${compliant}`)
        
      } catch (err) {
        const errMsg = `${record.production_date}/${record.hour}/T${record.team_number}: ${err}`
        errors.push(errMsg)
        console.error(`❌ [D2 BACKUP] ${errMsg}`)
      }
    }
    
    return c.json({
      success: true,
      message: `Backup D2: ${savedCount}/${records.length} enregistrement(s)`,
      saved: savedCount,
      total: records.length,
      errors: errors.length > 0 ? errors : undefined
    })
    
  } catch (error) {
    console.error('❌ [D2 BACKUP] Erreur:', error)
    return serverError(c, error, 500);}
})

// ============================================================
// 🔥 v9.6.15: BACKUP BATCH - Pour synchronisation après batch save D1
// ============================================================
historyRoutes.post('/backup/batch', async (c) => {
  const startTime = Date.now()
  
  try {
    const { D2 } = c.env
    
    if (!D2) {
      return c.json({ success: false, error: 'D2 not available' }, 503)
    }
    
    const body = await c.req.json()
    const changes = body.changes || body.rows || []
    
    if (changes.length === 0) {
      return c.json({ success: true, message: 'No changes to backup', saved: 0 })
    }
    
    console.log(`💾 [D2 BATCH BACKUP] ${changes.length} modification(s) à sauvegarder`)
    
    // Construire les statements batch
    const statements: any[] = []
    
    for (const change of changes) {
      // Extraire données (supporter plusieurs formats)
      let date: string, hour: string, team: number
      let produced: any, compliant: any, comment: string, downtime: number
      
      if (change.data) {
        // Format ProductionSync v9.6.x
        date = change.production_date
        // 🔥 v9.6.62 FIX: Normaliser le format d'heure
        hour = normalizeHourFormat(change.hour)
        team = change.team
        produced = change.data.quantity_produced
        compliant = change.data.quantity_compliant
        comment = change.data.comment || ''
        downtime = change.data.downtime_minutes || 0
      } else {
        // Format legacy
        date = change.production_date || change.date
        // 🔥 v9.6.62 FIX: Normaliser le format d'heure
        hour = normalizeHourFormat(change.hour)
        team = change.team_number || change.team
        produced = change.quantity_produced
        compliant = change.quantity_compliant
        comment = change.operator_comment || ''
        downtime = change.downtime_minutes || 0
      }
      
      // Ignorer les lignes vides
      if (produced === null && compliant === null && (!comment || comment === '')) {
        continue
      }
      
      statements.push(
        D2.prepare(`
          INSERT OR REPLACE INTO production_data 
          (production_date, hour, team_number, quantity_produced, quantity_compliant,
           downtime_minutes, operator_comment, updated_at, synced_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        `).bind(date, hour, team, produced, compliant, downtime, comment)
      )
    }
    
    if (statements.length === 0) {
      return c.json({ success: true, message: 'All rows empty, nothing to backup', saved: 0 })
    }
    
    // Exécuter en batch
    await D2.batch(statements)
    
    const duration = Date.now() - startTime
    console.log(`✅ [D2 BATCH BACKUP] ${statements.length} enregistrement(s) en ${duration}ms`)
    
    return c.json({
      success: true,
      message: `Backup D2 batch: ${statements.length} enregistrement(s)`,
      saved: statements.length,
      duration_ms: duration
    })
    
  } catch (error) {
    console.error('❌ [D2 BATCH BACKUP] Erreur:', error)
    return serverError(c, error, 500);}
})

// ============================================================
// STATUT DE SYNCHRONISATION
// ============================================================
historyRoutes.get('/sync/status', async (c) => {
  try {
    const { D2 } = c.env
    
    if (!D2) {
      return c.json({ success: false, error: 'D2 not available' }, 503)
    }
    
    const metadata = await D2.prepare(`SELECT * FROM sync_metadata WHERE id = 1`).first()
    
    // Compter les enregistrements dans D2
    const countResult = await D2.prepare(`SELECT COUNT(*) as count FROM production_data`).first()
    
    // Lister les dates disponibles
    const datesResult = await D2.prepare(`
      SELECT DISTINCT production_date FROM production_data ORDER BY production_date DESC LIMIT 30
    `).all()
    
    return c.json({
      success: true,
      metadata: metadata,
      total_records: (countResult as any)?.count || 0,
      available_dates: (datesResult.results || []).map((r: any) => r.production_date)
    })
    
  } catch (error) {
    console.error('❌ [SYNC STATUS] Erreur:', error)
    return serverError(c, error, 500);}
})

// ============================================================
// LISTE DES DATES DISPONIBLES DANS L'HISTORIQUE
// 🔧 v9.6.18: Enrichi avec statistiques complètes pour affichage frontend
// ============================================================
historyRoutes.get('/dates/available', async (c) => {
  try {
    const { D2 } = c.env
    
    if (!D2) {
      return c.json({ success: false, error: 'D2 not available' }, 503)
    }
    
    // 🔧 v9.6.18: Requête enrichie avec totaux et qualité
    const result = await D2.prepare(`
      SELECT 
        production_date,
        COUNT(*) as record_count,
        SUM(CASE WHEN quantity_produced IS NOT NULL THEN 1 ELSE 0 END) as data_count,
        COALESCE(SUM(quantity_produced), 0) as total_produced,
        COALESCE(SUM(quantity_compliant), 0) as total_compliant,
        ROUND(
          CASE 
            WHEN SUM(quantity_produced) > 0 
            THEN (SUM(quantity_compliant) * 100.0 / SUM(quantity_produced))
            ELSE 0 
          END, 1
        ) as conformity_rate
      FROM production_data 
      GROUP BY production_date
      ORDER BY production_date DESC
    `).all()
    
    // 🔧 v9.6.18: Formater pour compatibilité avec date-navigation.js
    const dates = (result.results || []).map((r: any) => ({
      production_date: r.production_date,
      record_count: r.record_count,
      data_count: r.data_count,
      total_produced: r.total_produced,
      total_compliant: r.total_compliant,
      conformity_rate: r.conformity_rate,
      // Qualité des données basée sur le taux de remplissage
      data_quality: r.data_count >= r.record_count * 0.8 ? 'complete' :
                    r.data_count >= r.record_count * 0.5 ? 'partial' : 'minimal'
    }))
    
    return c.json({
      success: true,
      source: 'D2_HISTORY',
      dates,
      count: dates.length
    })
    
  } catch (error) {
    return serverError(c, error, 500);}
})

export default historyRoutes
