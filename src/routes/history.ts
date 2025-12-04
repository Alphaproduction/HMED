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

type Bindings = {
  DB: D1Database   // Production (D1)
  D2: D1Database   // Historique (D2) - LECTURE SEULE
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
    
    // 🔥 v9.6.16: Créer aussi la table manual_audit_logs
    await D2.prepare(`
      CREATE TABLE IF NOT EXISTS manual_audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        timestamp TEXT DEFAULT CURRENT_TIMESTAMP,
        action_type TEXT NOT NULL,
        table_name TEXT NOT NULL,
        record_id INTEGER,
        production_date TEXT,
        hour TEXT,
        team_number INTEGER,
        field_name TEXT,
        old_value TEXT,
        new_value TEXT,
        user_agent TEXT,
        session_id TEXT,
        synced_to_d1 INTEGER DEFAULT 1
      )
    `).run()
    
    await D2.prepare(`CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON manual_audit_logs(timestamp)`).run()
    await D2.prepare(`CREATE INDEX IF NOT EXISTS idx_audit_date ON manual_audit_logs(production_date)`).run()
    
    console.log('✅ [D2 INIT] Tables créées avec succès (incluant manual_audit_logs)')
    
    return c.json({ 
      success: true, 
      message: 'D2 database initialized successfully',
      tables: ['production_data', 'downtime_justifications', 'sync_metadata', 'manual_audit_logs']
    })
    
  } catch (error) {
    console.error('❌ [D2 INIT] Erreur:', error)
    return c.json({ success: false, error: String(error) }, 500)
  }
})

// ============================================================
// 🔥 v9.6.16: JOURNAL D'AUDIT (Boîte Noire) - Fire and Forget
// Trace chaque action manuelle de l'opérateur
// ============================================================
historyRoutes.post('/audit', async (c) => {
  try {
    const { D2 } = c.env
    
    if (!D2) {
      // Silencieux - on ne bloque jamais la prod pour un log
      return c.json({ success: false }, 200)
    }
    
    const body = await c.req.json()
    
    // Insertion asynchrone (Fire-and-Forget)
    await D2.prepare(`
      INSERT INTO manual_audit_logs 
      (action_type, table_name, record_id, production_date, hour, team_number,
       field_name, old_value, new_value, user_agent, session_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      body.action || 'UPDATE',
      'production_data',
      body.id || null,
      body.production_date || body.date || null,
      body.hour || null,
      body.team_number || body.team || null,
      body.field || 'production_entry',
      body.oldVal || null,
      body.newVal || null,
      c.req.header('User-Agent') || 'Unknown',
      body.session_id || null
    ).run()
    
    console.log(`📝 [AUDIT] ${body.action || 'UPDATE'} ${body.hour} T${body.team_number}: ${body.field}`)
    
    return c.json({ success: true })
    
  } catch (e) {
    // On ne bloque JAMAIS la prod pour un log qui échoue
    console.error('⚠️ [AUDIT] Erreur (non bloquante):', e)
    return c.json({ success: false }, 200) // On renvoie 200 quand même
  }
})

// ============================================================
// 🔥 v9.6.16: LECTURE DES LOGS D'AUDIT
// ============================================================
historyRoutes.get('/audit/logs', async (c) => {
  try {
    const { D2 } = c.env
    
    if (!D2) {
      return c.json({ success: false, error: 'D2 not available' }, 503)
    }
    
    const date = c.req.query('date')
    const hour = c.req.query('hour')
    const limit = parseInt(c.req.query('limit') || '100')
    
    let query = `SELECT * FROM manual_audit_logs`
    const bindings: any[] = []
    const conditions: string[] = []
    
    if (date) {
      conditions.push(`production_date = ?`)
      bindings.push(date)
    }
    
    if (hour) {
      conditions.push(`hour = ?`)
      bindings.push(hour)
    }
    
    if (conditions.length > 0) {
      query += ` WHERE ${conditions.join(' AND ')}`
    }
    
    query += ` ORDER BY timestamp DESC LIMIT ?`
    bindings.push(limit)
    
    const result = await D2.prepare(query).bind(...bindings).all()
    
    return c.json({
      success: true,
      source: 'D2_AUDIT_LOG',
      count: result.results?.length || 0,
      logs: result.results || []
    })
    
  } catch (error) {
    console.error('❌ [AUDIT LOGS] Erreur:', error)
    return c.json({ success: false, error: String(error) }, 500)
  }
})

// ============================================================
// LECTURE HISTORIQUE - GET /api/history/:date
// ============================================================
historyRoutes.get('/:date', async (c) => {
  try {
    const { D2 } = c.env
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
    
    console.log(`✅ [D2 READ] ${result.results?.length || 0} lignes trouvées`)
    
    return c.json({
      success: true,
      source: 'D2_HISTORY',
      readonly: true,
      data: result.results || [],
      count: result.results?.length || 0
    })
    
  } catch (error) {
    console.error('❌ [D2 READ] Erreur:', error)
    return c.json({ success: false, error: String(error) }, 500)
  }
})

// ============================================================
// LECTURE JUSTIFICATIONS HISTORIQUE
// ============================================================
historyRoutes.get('/:date/justifications', async (c) => {
  try {
    const { D2 } = c.env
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
    
    return c.json({
      success: true,
      source: 'D2_HISTORY',
      readonly: true,
      data: result.results || []
    })
    
  } catch (error) {
    console.error('❌ [D2 JUSTIF READ] Erreur:', error)
    return c.json({ success: false, error: String(error) }, 500)
  }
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
        await D2.prepare(`
          INSERT OR REPLACE INTO production_data 
          (production_date, hour, team_number, quantity_produced, quantity_compliant,
           downtime_minutes, operator_comment, supervisor_comment, fabrication_order,
           batch_number, impact_trs, created_at, updated_at, synced_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        `).bind(
          record.production_date,
          record.hour,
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
    return c.json({ success: false, error: String(error) }, 500)
  }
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
        const hour = record.hour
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
    return c.json({ success: false, error: String(error) }, 500)
  }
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
        hour = change.hour
        team = change.team
        produced = change.data.quantity_produced
        compliant = change.data.quantity_compliant
        comment = change.data.comment || ''
        downtime = change.data.downtime_minutes || 0
      } else {
        // Format legacy
        date = change.production_date || change.date
        hour = change.hour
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
    return c.json({ success: false, error: String(error) }, 500)
  }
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
    return c.json({ success: false, error: String(error) }, 500)
  }
})

// ============================================================
// LISTE DES DATES DISPONIBLES DANS L'HISTORIQUE
// ============================================================
historyRoutes.get('/dates/available', async (c) => {
  try {
    const { D2 } = c.env
    
    if (!D2) {
      return c.json({ success: false, error: 'D2 not available' }, 503)
    }
    
    const result = await D2.prepare(`
      SELECT DISTINCT production_date, 
             COUNT(*) as record_count,
             SUM(CASE WHEN quantity_produced IS NOT NULL THEN 1 ELSE 0 END) as data_count
      FROM production_data 
      GROUP BY production_date
      ORDER BY production_date DESC
    `).all()
    
    return c.json({
      success: true,
      source: 'D2_HISTORY',
      dates: result.results || []
    })
    
  } catch (error) {
    return c.json({ success: false, error: String(error) }, 500)
  }
})

export default historyRoutes
