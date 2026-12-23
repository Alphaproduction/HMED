// Endpoint de diagnostic v2.3.17
import { Hono } from 'hono'
import { resolveSelfUrl } from './config/self-url'
import { serverError } from './middleware/errors'

type Bindings = {
  DB: D1Database   // D1 - Production (lecture/écriture)
  D2: D1Database   // D2 - Historique (lecture seule)
  SELF_URL?: string // URL publique de l'application (web uniquement ; stub en desktop)
  LOCAL_MODE?: string // true en mode desktop loopback
}

type DiagnosticDb = {
  name: string
  status: string
  tables: Record<string, number>
  stats: Record<string, unknown>
  error: string | null
}

export const diagnosticRoutes = new Hono<{ Bindings: Bindings }>()

// 🏥 v10.2.2: API Health Check - Bases de Données D1 & D2
diagnosticRoutes.get('/api/diagnostic/databases', async (c) => {
  const { DB, D2 } = c.env
  
  const results: { timestamp: string; d1: DiagnosticDb; d2: DiagnosticDb } = {
    timestamp: new Date().toISOString(),
    d1: {
      name: 'aic-760-production',
      status: 'unknown',
      tables: {},
      stats: {},
      error: null
    },
    d2: {
      name: 'webapp-history',
      status: 'unknown',
      tables: {},
      stats: {},
      error: null
    }
  }
  
  // ====================================================================
  // TEST D1 (Production Database)
  // ====================================================================
  try {
    // Test connexion basique
    const d1Test = await DB.prepare('SELECT 1 as test').first<{ test: number }>()
    results.d1.status = d1Test?.test === 1 ? 'connected' : 'error'
    
    // Compter lignes production_data
    const prodData = await DB.prepare(`
      SELECT COUNT(*) as count FROM production_data
    `).first<{ count: number }>()
    results.d1.tables.production_data = prodData?.count || 0
    
    // Compter lignes comments_store (architecture D3)
    const commentsStore = await DB.prepare(`
      SELECT COUNT(*) as count FROM comments_store
    `).first<{ count: number }>()
    results.d1.tables.comments_store = commentsStore?.count || 0
    
    // Compter lignes downtime_justifications
    const justifications = await DB.prepare(`
      SELECT COUNT(*) as count FROM downtime_justifications
    `).first<{ count: number }>()
    results.d1.tables.downtime_justifications = justifications?.count || 0
    
    // Dernière modification production_data
    const lastUpdate = await DB.prepare(`
      SELECT MAX(updated_at) as last_update FROM production_data
    `).first<{ last_update: string | null }>()
    results.d1.stats.last_update = lastUpdate?.last_update || null
    
    // Lignes modifiées aujourd'hui
    const today = new Date().toISOString().split('T')[0]
    const todayCount = await DB.prepare(`
      SELECT COUNT(*) as count FROM production_data 
      WHERE DATE(updated_at) = ?
    `).bind(today).first<{ count: number }>()
    results.d1.stats.updated_today = todayCount?.count || 0
    
  } catch (error: any) {
    console.error('[diagnostic] Erreur D1:', error)
    results.d1.status = 'error'
    results.d1.error = 'Erreur de connexion D1'
  }
  
  // ====================================================================
  // TEST D2 (History/Audit Database)
  // ====================================================================
  try {
    // Variable today pour D2 (définir ici pour scope local)
    const today = new Date().toISOString().split('T')[0]
    
    // Test connexion basique
    const d2Test = await D2.prepare('SELECT 1 as test').first<{ test: number }>()
    results.d2.status = d2Test?.test === 1 ? 'connected' : 'error'
    
    // Compter lignes audit_trail
    const auditTrail = await D2.prepare(`
      SELECT COUNT(*) as count FROM audit_trail
    `).first<{ count: number }>()
    results.d2.tables.audit_trail = auditTrail?.count || 0
    
    // Compter lignes production_data (backup)
    const prodDataBackup = await D2.prepare(`
      SELECT COUNT(*) as count FROM production_data
    `).first<{ count: number }>()
    results.d2.tables.production_data_backup = prodDataBackup?.count || 0
    
    // Dernière entrée audit_trail
    const lastAudit = await D2.prepare(`
      SELECT MAX(timestamp) as last_audit FROM audit_trail
    `).first<{ last_audit: string | null }>()
    results.d2.stats.last_audit = lastAudit?.last_audit || null
    
    // Nombre d'audits aujourd'hui
    const todayAudits = await D2.prepare(`
      SELECT COUNT(*) as count FROM audit_trail 
      WHERE DATE(timestamp) = ?
    `).bind(today).first<{ count: number }>()
    results.d2.stats.audits_today = todayAudits?.count || 0
    
    // Types d'actions audit aujourd'hui
    const actionTypes = await D2.prepare(`
      SELECT action_type, COUNT(*) as count 
      FROM audit_trail 
      WHERE DATE(timestamp) = ?
      GROUP BY action_type
      ORDER BY count DESC
    `).bind(today).all()
    results.d2.stats.action_types_today = actionTypes.results || []
    
  } catch (error: any) {
    console.error('[diagnostic] Erreur D2:', error)
    results.d2.status = 'error'
    results.d2.error = 'Erreur de connexion D2'
  }
  
  // Status global
  const globalStatus = 
    results.d1.status === 'connected' && results.d2.status === 'connected' 
      ? 'healthy' 
      : results.d1.status === 'error' || results.d2.status === 'error'
      ? 'critical'
      : 'degraded'
  
  return c.json({
    status: globalStatus,
    databases: results,
    summary: {
      d1_ok: results.d1.status === 'connected',
      d2_ok: results.d2.status === 'connected',
      total_production_records: results.d1.tables.production_data || 0,
      total_audit_records: results.d2.tables.audit_trail || 0
    }
  })
})

diagnosticRoutes.get('/api/diagnostic/version', async (c) => {
  try {
    // Récupérer le fichier d1-session.js via l'URL publique configurée (web) ou l'origine loopback locale.
    const selfUrl = c.env.LOCAL_MODE === 'true' ? new URL(c.req.url).origin : resolveSelfUrl(c.env)
    if (!selfUrl) {
      return c.json({ success: false, error: 'URL de diagnostic non configurée' }, 503)
    }
    const response = await fetch(`${selfUrl.replace(/\/+$/, '')}/static/utils/d1-session.js`)
    if (!response.ok) {
      return c.json({ success: false, error: 'Fichier de diagnostic introuvable' }, 502)
    }
    const content = await response.text()
    
    // Vérifier arrow function
    const hasArrowFunction = /fetch\s*=\s*async\s*\(url,\s*options\s*=\s*\{\}\)\s*=>/.test(content)
    
    // Vérifier window.fetch
    const hasWindowFetch = /await\s+window\.fetch\(url/.test(content)
    
    // Vérifier marker v2.3.17
    const hasV2317 = content.includes('v2.3.17')
    
    // Extraire la ligne fetch (premières 100 caractères)
    const fetchMatch = content.match(/fetch\s*=?\s*async.*?\{/)
    const fetchLine = fetchMatch ? fetchMatch[0].substring(0, 100) : 'NOT FOUND'
    
    const currentTimestamp = Date.now()
    const userReportedTimestamp = 1761495642514
    const minutesDiff = Math.floor((currentTimestamp - userReportedTimestamp) / 1000 / 60)
    
    return c.json({
      version: 'v2.3.17',
      serverTimestamp: currentTimestamp,
      checks: {
        arrowFunction: hasArrowFunction,
        windowFetch: hasWindowFetch,
        v2317Marker: hasV2317
      },
      fetchDefinition: fetchLine,
      fileSize: content.length,
      allCorrect: hasArrowFunction && hasWindowFetch && hasV2317,
      cacheWarning: {
        userReportedTimestamp: userReportedTimestamp,
        minutesSinceUserVersion: minutesDiff,
        message: minutesDiff > 10 ? 
          `⚠️ Votre navigateur utilise une version d'il y a ${minutesDiff} minutes. Videz le cache!` :
          '✅ Votre version semble récente'
      }
    })
  } catch (error) {
    return serverError(c, error, 500)
  }
})

// 🔍 v10.2.2: Diagnostic de sauvegarde D1→D2 (dernière sync)
diagnosticRoutes.get('/api/diagnostic/sync-status', async (c) => {
  const { DB, D2 } = c.env
  
  try {
    // Dernière ligne de production_data dans D1
    const d1Last = await DB.prepare(`
      SELECT id, production_date, hour, team_number, updated_at 
      FROM production_data 
      ORDER BY updated_at DESC 
      LIMIT 1
    `).first()
    
    // Dernière ligne de production_data dans D2 (backup)
    const d2Last = await D2.prepare(`
      SELECT id, production_date, hour, team_number, updated_at 
      FROM production_data 
      ORDER BY updated_at DESC 
      LIMIT 1
    `).first()
    
    // Dernière entrée audit_trail
    const auditLast = await D2.prepare(`
      SELECT timestamp, action_type, field_name 
      FROM audit_trail 
      ORDER BY timestamp DESC 
      LIMIT 1
    `).first()
    
    // Calcul du retard
    const d1Time = d1Last?.updated_at ? new Date(String(d1Last.updated_at)).getTime() : 0
    const d2Time = d2Last?.updated_at ? new Date(String(d2Last.updated_at)).getTime() : 0
    const lagMinutes = Math.round((d1Time - d2Time) / 1000 / 60)
    
    return c.json({
      status: 'ok',
      sync: {
        d1_last_update: d1Last?.updated_at || null,
        d2_last_backup: d2Last?.updated_at || null,
        audit_last_entry: auditLast?.timestamp || null,
        lag_minutes: lagMinutes,
        sync_status: lagMinutes <= 60 ? 'up_to_date' : lagMinutes <= 1440 ? 'delayed' : 'critical'
      },
      last_records: {
        d1: d1Last,
        d2: d2Last,
        audit: auditLast
      }
    })
  } catch (error) {
    return serverError(c, error, 500)
  }
})
