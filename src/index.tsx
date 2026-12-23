declare const __APP_VERSION__: string
import { resolveSelfUrl } from './config/self-url'
import { Hono, type MiddlewareHandler } from 'hono'
import type { ContentfulStatusCode } from 'hono/utils/http-status'
import { serverError, onError, getErrorMessage } from './middleware/errors'
import type { JustificationInput } from './types/justification'
// 🔥 v9.3.81: serveStatic désactivé - wrangler pages dev gère les fichiers statiques
// import { serveStatic } from 'hono/cloudflare-workers'
import { renderer } from './renderer'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { diagnosticRoutes } from './diagnostic'
import { requireAuth, requireRole, getAuthUser, clearSessionCookie, setSessionCookie, createSessionToken, verifyAdminPassword, isAdminPasswordHashFormatValid, DEFAULT_SESSION_TTL_SECONDS, type AuthUser } from './middleware/auth'
import { apiCors, securityHeaders } from './middleware/security'
import { apiRateLimit } from './middleware/rateLimit'
import { loginRateLimit } from './middleware/loginRateLimit'
// 🎯 v4.0.83: MODULARISATION - Import routes production
import { productionRoutes } from "./routes/production"
import { auditRoutes } from "./routes/audit"
// 🎯 v4.0.173: MODULARISATION - Import routes history, AIC, justifications
import { historyRoutes } from "./routes/history"
import { aicRoutes } from "./routes/aic"
import { justificationRoutes } from "./routes/justification"
// 📝 v10.0.0: MODULARISATION - Import routes comments (table indépendante)
import { commentRoutes } from "./routes/comments"
// 🔒 v10.3.1: MODULARISATION - Import routes comments-store (isolation totale D3)
import commentsStoreRoutes from "./routes/commentsStoreRoutes"
// 🔄 v10.3.1: MODULARISATION - Import routes production-fusion (lecture combinée D1)
import productionFusionRoutes from "./routes/productionFusionRoutes"
// 🔄 MIGRATION: Import routes migration temporaires
import migrationRoutes from "./routes/migrationRoutes"

type Bindings = {
  DB: D1Database
  D2: D1Database
  ENABLE_LEGACY_D1_ROUTES?: string
  ALLOWED_ORIGINS?: string
  SESSION_SECRET?: string
  ADMIN_PASSWORD_HASH?: string
  CRON_SECRET?: string
  SELF_URL?: string
  RATE_LIMIT_MAX_REQUESTS?: string
  RATE_LIMIT_WINDOW_SECONDS?: string
  LOGIN_RATE_LIMIT_MAX_ATTEMPTS?: string
  LOGIN_RATE_LIMIT_WINDOW_SECONDS?: string
  LOCAL_MODE?: string
}

// 🔥 v9.6.25: Types pour Cron Triggers
interface ScheduledEvent {
  cron: string
  scheduledTime: number
}

// 🚨 v2.3.11: Ajout type pour D1 Session (sequential consistency)
type Variables = {
  session: D1DatabaseSession | D1Database
  user?: AuthUser
}

interface PreservationSnapshot {
  timestamp: number
  date: string
  version: string
  production: Record<string, unknown>[]
  justifications: Record<string, unknown>[]
  columnState: Record<string, unknown>[]
  integrity_hash?: string
}

interface PreservationCountsRow {
  unique_days: number
  total_lines: number
  oldest_date: string | null
  newest_date: string | null
  total_production: number | null
}

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>()

// Erreurs non capturées : détail dans les logs serveur uniquement
app.onError(onError)

// 🛡️ v2026-12: En-têtes de sécurité sur toutes les réponses du worker
app.use('*', securityHeaders)

// 🚨 v9.6.32 FIX CRITIQUE: Middleware AVANT routes pour que c.get('session') fonctionne
// CORS restreint à une allowlist (ALLOWED_ORIGINS, sinon même origine)
app.use('/api/*', apiCors())

// ⏱️ Rate limiting par IP (mémoire d'isolate) : 300 requêtes / 60 s par défaut, configurable via c.env
app.use('/api/*', apiRateLimit())

// 🚨 v9.6.32: MIDDLEWARE D1 SESSION - Cohérence Forte Garantie
// Implémente la Sessions API de Cloudflare D1 pour read-after-write garanti
// DOIT être AVANT les routes pour que c.get('session') retourne la session
app.use('/api/*', async (c, next) => {
  const DB = c.env?.DB

  // Récupérer le bookmark depuis le header (si client l'envoie)
  const clientBookmark = c.req.header('x-d1-bookmark')

  // Créer une session D1 avec cohérence séquentielle
  // - Si bookmark fourni : garantit que la session voit au moins cet état
  // - Sinon 'first-unconstrained' : première requête peut aller vers n'importe quel replica
  const bookmark = clientBookmark || 'first-unconstrained'

  // D1 Sessions API (disponible en production) ; tolère l'absence de binding DB
  // pour les routes qui n'en dépendent pas (ex. /api/auth/*).
  const session: D1DatabaseSession | D1Database | undefined = DB
    ? (typeof DB.withSession === 'function' ? DB.withSession(bookmark) : DB)
    : undefined

  // Stocker la session dans le contexte pour les routes
  if (session) {
    c.set('session', session)
  }

  await next()

  // Après traitement, retourner le bookmark au client
  // Le client peut l'inclure dans la prochaine requête pour garantir la cohérence
  if (session && 'getBookmark' in session && typeof session.getBookmark === 'function') {
    const returnedBookmark = session.getBookmark()
    if (returnedBookmark) c.res.headers.set('x-d1-bookmark', returnedBookmark)
  }
})

// 🔐 v2026-12: AUTHENTIFICATION SERVEUR OBLIGATOIRE SUR /api/*
// Exemptions gérées dans requireAuth : /api/health, /api/auth/*, preflight CORS,
// et /api/history/sync/auto (authentifié par CRON_SECRET dans la route).
app.use('/api/*', requireAuth)

// 👮 RÔLES ADMIN - routes destructives / administration / debug
app.use('/api/emergency/*', requireRole('admin'))
app.use('/api/migration/*', requireRole('admin'))
app.use('/api/init/*', requireRole('admin'))
app.use('/api/debug/*', requireRole('admin'))
app.use('/api/backups', requireRole('admin'))
app.use('/api/diagnostic/*', requireRole('admin'))
app.use('/api/db-init', requireRole('admin'))
app.use('/api/db-migrate', requireRole('admin'))
app.use('/api/data/preservation/backup', requireRole('admin'))
app.use('/api/data/preservation/stats', requireRole('admin'))
app.use('/api/production/reset/*', requireRole('admin'))
app.use('/api/production/reset-cell', requireRole('admin'))
app.use('/api/production/cleanup-duplicates/*', requireRole('admin'))
app.use('/api/production/normalize-all-hours', requireRole('admin'))
app.use('/api/production/repair/*', requireRole('admin'))
app.use('/api/production/sync/push', requireRole('admin'))
app.use('/api/production/team-correction', requireRole('admin'))
app.use('/api/production/fix-team-assignments', requireRole('admin'))
app.use('/api/history/audit/rollback', requireRole('admin'))
app.use('/api/production/history/audit/rollback', requireRole('admin'))

// 🚫 Routes legacy D1 (schéma pré-D3 : production_comments / production_data.operator_comment supprimés par 0028/0029).
// Désactivées par défaut ; activables uniquement avec ENABLE_LEGACY_D1_ROUTES="true" (rôle admin déjà exigé ci-dessus).
const legacyD1Only: MiddlewareHandler<{ Bindings: Bindings; Variables: Variables }> = async (c, next) => {
  if (c.env.ENABLE_LEGACY_D1_ROUTES !== 'true') {
    return c.json({ success: false, error: 'Route legacy désactivée', deprecated: true }, 410)
  }
  await next()
}
app.use('/api/emergency/recover-data', legacyD1Only)
app.use('/api/migration/*', legacyD1Only)
app.use('/api/init/*', legacyD1Only)
app.use('/api/db-init', legacyD1Only)
app.use('/api/db-migrate', legacyD1Only)

// 🛠️ Pages de debug / sauvegarde : administrateur uniquement
app.use('/backup', requireRole('admin'))
app.use('/backups', requireRole('admin'))
app.use('/test-gauges', requireRole('admin'))
app.use('/diagnostic-databases', requireRole('admin'))
app.use('/diagnostic-databases.html', requireRole('admin'))
app.use('/diagnostic-pause', requireRole('admin'))
app.use('/static/backups.html', requireRole('admin'))

// 🔑 ENDPOINTS DE SESSION (aucune identité ni mot de passe codé en dur)
app.get('/api/auth/me', async (c) => {
  const user = await getAuthUser(c)
  if (!user) {
    return c.json({ success: false, authenticated: false }, 401)
  }
  return c.json({
    success: true,
    authenticated: true,
    user: { sub: user.sub, role: user.role, email: user.email, via: user.via }
  })
})

app.post('/api/auth/logout', (c) => {
  clearSessionCookie(c)
  return c.json({ success: true })
})

// Connexion administrateur native : mot de passe verifie contre ADMIN_PASSWORD_HASH
// (PBKDF2-SHA256 sale), puis session HMAC hmed_session HttpOnly/Secure/SameSite=Lax.
const adminLoginSchema = z.object({ password: z.string().min(1).max(1024) }).strict()

function expectedLoginOrigin(c: { env?: Bindings; req: { url: string } }): string {
  // En mode local, l'origine de reference est toujours l'origine loopback de la requete :
  // ignorer toute URL publique heritee de la configuration web.
  if (c.env?.LOCAL_MODE === 'true') {
    return new URL(c.req.url).origin
  }
  const selfUrl = resolveSelfUrl(c.env)
  if (selfUrl) {
    try {
      return new URL(selfUrl).origin
    } catch {
      // URL publique malformee : repli sur l'origine de la requete.
    }
  }
  return new URL(c.req.url).origin
}

app.post('/api/auth/login', loginRateLimit(), async (c) => {
  const env = c.env
  if (c.req.header('Origin') !== expectedLoginOrigin(c)) {
    return c.json({ success: false, error: 'Requête refusée' }, 403)
  }
  if (!env?.SESSION_SECRET || !isAdminPasswordHashFormatValid(env?.ADMIN_PASSWORD_HASH)) {
    console.warn('[AUTH] Configuration de connexion incomplète')
    return c.json({ success: false, error: 'Connexion indisponible' }, 503)
  }

  let rawBody: unknown
  try {
    rawBody = await c.req.json()
  } catch {
    return c.json({ success: false, error: 'Requête invalide' }, 400)
  }
  const parsed = adminLoginSchema.safeParse(rawBody)
  if (!parsed.success) {
    return c.json({ success: false, error: 'Requête invalide' }, 400)
  }

  let passwordValid = false
  try {
    passwordValid = await verifyAdminPassword(parsed.data.password, env.ADMIN_PASSWORD_HASH)
  } catch {
    passwordValid = false
  }
  if (!passwordValid) {
    return c.json({ success: false, error: 'Échec de la connexion' }, 401)
  }

  try {
    const token = await createSessionToken({ sub: 'admin', role: 'admin' }, env.SESSION_SECRET, DEFAULT_SESSION_TTL_SECONDS)
    setSessionCookie(c, token, DEFAULT_SESSION_TTL_SECONDS)
  } catch {
    console.warn('[AUTH] Émission de session impossible')
    return c.json({ success: false, error: 'Connexion indisponible' }, 503)
  }
  return c.json({ success: true, user: { sub: 'admin', role: 'admin', via: 'session' } })
})

app.all('/api/auth/login', (c) => {
  return c.json({ success: false, error: 'Méthode non autorisée' }, 405)
})

// 🔗 v4.0.83: Monter les routes modulaires (APRÈS middlewares)
// Note: Routes production migrées vers src/routes/production.ts
// 🔧 CRITICAL FIX: Monter sur /api/production (pas -NEW) pour compatibilité frontend

// 🔄 v10.4.0: REDIRECTION GET /api/production/:date → /api/production-fusion/:date (D3 Architecture)
// Cette route capture GET /api/production/:date AVANT productionRoutes
// et redirige vers l'API Fusion pour éviter les erreurs 503 avec production_comments (table supprimée)
app.get("/api/production/:date{[0-9]{4}-[0-9]{2}-[0-9]{2}}", async (c) => {
  const date = c.req.param('date')
  const team = c.req.query('team') || 'all'
  
  console.log(`🔄 [v10.4.0] REDIRECTION: GET /api/production/${date}?team=${team} → /api/production-fusion/${date}`)
  
  try {
    // Récupérer les données depuis l'API Fusion
    const fusionRequest = new Request(`https://dummy.com/api/production-fusion/${date}`, {
      method: 'GET',
      headers: c.req.raw.headers
    })
    
    // Appeler l'app Hono interne
    const fusionResponse = await app.fetch(fusionRequest, c.env)
    const fusionData = await fusionResponse.json() as any
    
    // Si filtre par équipe, appliquer côté serveur
    if (team !== 'all' && fusionData.success && fusionData.data) {
      const teamNumber = parseInt(team)
      fusionData.data = fusionData.data.filter((row: any) => row.team_number === teamNumber)
      fusionData.count = fusionData.data.length
    }
    
    const fusionStatus = fusionResponse.status as ContentfulStatusCode
    return c.json(fusionData, fusionStatus)
  } catch (error) {
    console.error(`❌ [v10.4.0] Erreur redirection:`, error)
    return c.json({ 
      success: false, 
      error: 'Redirection Failed',
      message: 'Impossible de charger les données via API Fusion' 
    }, 500)
  }
})

// IA locale/hors ligne : aucune dependance externe. Le frontend recoit une reponse
// deterministe et peut fonctionner sans Internet ; aucune ecriture automatique.
app.post('/api/ai-suggestions', async (c) => {
  let payload: Record<string, unknown> = {}
  try {
    const raw = await c.req.json()
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) payload = raw as Record<string, unknown>
  } catch {
    return c.json({ success: false, error: 'Requête invalide' }, 400)
  }
  const context = typeof payload.context === 'string' ? payload.context.slice(0, 500) : ''
  return c.json({
    success: true,
    offline: true,
    engine: 'local-deterministic',
    suggestions: [],
    message: context
      ? 'Assistant IA désactivé hors ligne. Analysez les indicateurs localement ou activez une option réseau autorisée.'
      : 'Assistant IA désactivé hors ligne.',
  })
})

app.route("/api/production", productionRoutes)
app.route("/api/audit", auditRoutes)  // 📜 v4.0.84: Routes audit BPF/GMP
// 🔗 v4.0.173: Monter les routes modulaires supplémentaires
app.route("/api/production/history", historyRoutes)  // 📅 Routes historique (legacy)
// 🔒 v9.6.14: Routes D2 - Base historique LECTURE SEULE
app.route("/api/history", historyRoutes)  // 📅 Routes D2 historique (nouveau)
app.route("/api/improvements", aicRoutes)  // 💡 Routes amélioration continue
app.route("/api/downtime-justifications", justificationRoutes)  // 🔧 Routes justifications
// 📝 v10.3.2: REDIRECTION - /api/comments → /api/comments-store (production_comments supprimée)
// Ancienne route obsolète : app.route("/api/comments", commentRoutes)
// Redirection automatique vers D3 pour compatibilité frontend
app.get("/api/comments/stats", async (c) => {
  // Redirection transparente vers comments-store (D3)
  return c.redirect("/api/comments-store/stats", 307)
})
app.get("/api/comments/:date", async (c) => {
  const date = c.req.param('date')
  const team = c.req.query('team')
  const url = team ? `/api/comments-store/${date}?team=${team}` : `/api/comments-store/${date}`
  return c.redirect(url, 307)
})
// 🔒 v10.3.1: Routes comments-store - ISOLATION TOTALE D3 (table comments_store)
app.route("/api/comments-store", commentsStoreRoutes)  // 🛡️ API D3 - Aucun accès production_data
// 🔄 v10.3.1: Routes production-fusion - LECTURE COMBINÉE (production_data + comments_store)
app.route("/api/production-fusion", productionFusionRoutes)  // 📊 Fusion applicative JavaScript
// 🔄 MIGRATION: Routes migration temporaires (à supprimer après migration réussie)
app.route("/api/migration", migrationRoutes)  // 📦 Migration production_comments → comments_store

// 🚨 v10.0.2: Route d'initialisation manuelle de la table production_comments
app.post('/api/init/comments-table', async (c) => {
  const { DB } = c.env
  const result = await ensureProductionCommentsTables(DB)
  
  if (result.success) {
    return c.json({ success: true, message: 'Table production_comments créée avec succès' })
  } else {
    return c.json({ success: false, error: result.error }, 500)
  }
})

// ====================================================================
// 📦 v9.5.40: API PALETTISATION - Persistance D1
// ====================================================================

// 🚨 v10.0.2 FIX MIGRATION: Créer table production_comments manuellement (migration API bloquée)
async function ensureProductionCommentsTables(DB: D1Database) {
  try {
    // Créer la table production_comments
    await DB.prepare(`
      CREATE TABLE IF NOT EXISTS production_comments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        production_date DATE NOT NULL,
        hour_slot TEXT NOT NULL,
        team_number INTEGER NOT NULL,
        operator_comment TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(production_date, hour_slot, team_number)
      )
    `).run()

    // Index pour performances
    await DB.prepare(`
      CREATE INDEX IF NOT EXISTS idx_comments_date_hour_team 
        ON production_comments(production_date, hour_slot, team_number)
    `).run()

    await DB.prepare(`
      CREATE INDEX IF NOT EXISTS idx_comments_date 
        ON production_comments(production_date)
    `).run()

    console.log('✅ Table production_comments initialisée avec succès')
    return { success: true }
  } catch (error) {
    console.error('❌ Erreur initialisation production_comments:', error)
    return { success: false, error: 'Erreur initialisation table commentaires' }
  }
}

// 🔥 v9.5.40: Créer les tables de palettisation si elles n'existent pas
async function ensurePalettisationTables(DB: D1Database) {
  try {
    // Table principale
    await DB.prepare(`
      CREATE TABLE IF NOT EXISTS palettisation (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        production_date TEXT NOT NULL,
        team_number INTEGER NOT NULL DEFAULT 1,
        numero_palette_base INTEGER DEFAULT 1,
        produits_par_carton INTEGER DEFAULT 24,
        cartons_par_palette INTEGER DEFAULT 48,
        cartons_initial_palette INTEGER DEFAULT 0,
        cartons_produits_jour INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(production_date, team_number)
      )
    `).run();
    
    // Table historique
    await DB.prepare(`
      CREATE TABLE IF NOT EXISTS palettisation_historique (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        production_date TEXT NOT NULL,
        team_number INTEGER NOT NULL DEFAULT 1,
        heure TEXT NOT NULL,
        cartons_ajoutes INTEGER NOT NULL,
        cartons_total INTEGER NOT NULL,
        numero_palette INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `).run();
    
    // Index
    await DB.prepare(`CREATE INDEX IF NOT EXISTS idx_palettisation_date ON palettisation(production_date)`).run();
    await DB.prepare(`CREATE INDEX IF NOT EXISTS idx_palettisation_hist_date ON palettisation_historique(production_date, team_number)`).run();
    
    console.log('✅ [API] Tables palettisation vérifiées/créées');
  } catch (e) {
    console.log('📦 [API] Tables palettisation déjà existantes ou erreur:', e);
  }
}

// GET /api/palettisation/:date - Récupérer les données de palettisation pour une date
app.get('/api/palettisation/:date', async (c) => {
  const { DB } = c.env
  const date = c.req.param('date')
  const teamNumber = parseInt(c.req.query('team') || '1')
  
  console.log(`📦 [API] GET palettisation: date=${date}, team=${teamNumber}`)
  
  try {
    // Assurer que les tables existent
    await ensurePalettisationTables(DB);
    
    // Récupérer la configuration de palettisation
    const result = await DB.prepare(`
      SELECT * FROM palettisation 
      WHERE production_date = ? AND team_number = ?
    `).bind(date, teamNumber).first()
    
    if (!result) {
      // Retourner les valeurs par défaut si pas de données
      return c.json({
        success: true,
        data: {
          production_date: date,
          team_number: teamNumber,
          numero_palette_base: 1,
          produits_par_carton: 24,
          cartons_par_palette: 48,
          cartons_initial_palette: 0,
          cartons_produits_jour: 0,
          isDefault: true
        }
      })
    }
    
    return c.json({
      success: true,
      data: {
        ...result,
        isDefault: false
      }
    })
  } catch (error) {
    console.error('❌ [API] Erreur GET palettisation:', error)
    return serverError(c, error, 500);}
})

// POST /api/palettisation - Sauvegarder/mettre à jour les données de palettisation
app.post('/api/palettisation', async (c) => {
  const { DB } = c.env
  
  try {
    const body = await c.req.json()
    const {
      production_date,
      team_number = 1,
      numero_palette_base = 1,
      produits_par_carton = 24,
      cartons_par_palette = 48,
      cartons_initial_palette = 0,
      cartons_produits_jour = 0
    } = body
    
    if (!production_date) {
      return c.json({ success: false, error: 'production_date requis' }, 400)
    }
    
    console.log(`📦 [API] POST palettisation: date=${production_date}, team=${team_number}`)
    console.log(`📦 [API] Données:`, { numero_palette_base, produits_par_carton, cartons_par_palette, cartons_initial_palette, cartons_produits_jour })
    
    // UPSERT: Insérer ou mettre à jour
    await DB.prepare(`
      INSERT INTO palettisation (
        production_date, team_number, numero_palette_base, produits_par_carton,
        cartons_par_palette, cartons_initial_palette, cartons_produits_jour, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(production_date, team_number) DO UPDATE SET
        numero_palette_base = excluded.numero_palette_base,
        produits_par_carton = excluded.produits_par_carton,
        cartons_par_palette = excluded.cartons_par_palette,
        cartons_initial_palette = excluded.cartons_initial_palette,
        cartons_produits_jour = excluded.cartons_produits_jour,
        updated_at = CURRENT_TIMESTAMP
    `).bind(
      production_date, team_number, numero_palette_base, produits_par_carton,
      cartons_par_palette, cartons_initial_palette, cartons_produits_jour
    ).run()
    
    console.log(`✅ [API] Palettisation sauvegardée: ${production_date} / team ${team_number}`)
    
    return c.json({ 
      success: true, 
      message: 'Palettisation sauvegardée',
      data: {
        production_date,
        team_number,
        numero_palette_base,
        produits_par_carton,
        cartons_par_palette,
        cartons_initial_palette,
        cartons_produits_jour
      }
    })
  } catch (error) {
    console.error('❌ [API] Erreur POST palettisation:', error)
    return serverError(c, error, 500);}
})

// POST /api/palettisation/historique - Ajouter une entrée à l'historique
app.post('/api/palettisation/historique', async (c) => {
  const { DB } = c.env
  
  try {
    const body = await c.req.json()
    const {
      production_date,
      team_number = 1,
      heure,
      cartons_ajoutes,
      cartons_total,
      numero_palette
    } = body
    
    if (!production_date || !heure || cartons_ajoutes === undefined) {
      return c.json({ success: false, error: 'Paramètres manquants' }, 400)
    }
    
    await DB.prepare(`
      INSERT INTO palettisation_historique (
        production_date, team_number, heure, cartons_ajoutes, cartons_total, numero_palette
      ) VALUES (?, ?, ?, ?, ?, ?)
    `).bind(production_date, team_number, heure, cartons_ajoutes, cartons_total, numero_palette).run()
    
    console.log(`📦 [API] Historique palettisation ajouté: ${heure} +${cartons_ajoutes} cartons`)
    
    return c.json({ success: true, message: 'Historique ajouté' })
  } catch (error) {
    console.error('❌ [API] Erreur historique palettisation:', error)
    return serverError(c, error, 500);}
})

// GET /api/palettisation/historique/:date - Récupérer l'historique
app.get('/api/palettisation/historique/:date', async (c) => {
  const { DB } = c.env
  const date = c.req.param('date')
  const teamNumber = parseInt(c.req.query('team') || '1')
  
  try {
    const results = await DB.prepare(`
      SELECT * FROM palettisation_historique 
      WHERE production_date = ? AND team_number = ?
      ORDER BY created_at ASC
    `).bind(date, teamNumber).all()
    
    return c.json({ success: true, data: results.results || [] })
  } catch (error) {
    console.error('❌ [API] Erreur GET historique palettisation:', error)
    return serverError(c, error, 500);}
})

// ====================================================================

// 📦 v4.0.160: Route pour servir backups.html directement (AVANT serveStatic)
app.get('/static/backups.html', (c) => {
  c.header('Content-Type', 'text/html; charset=UTF-8')
  return c.html(`<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>📦 Backups v4.0.159 - COMPLETS</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            padding: 20px;
        }
        .container {
            max-width: 1200px;
            margin: 0 auto;
            background: white;
            border-radius: 20px;
            padding: 40px;
            box-shadow: 0 20px 60px rgba(0,0,0,0.3);
        }
        h1 {
            color: #667eea;
            font-size: 36px;
            margin-bottom: 10px;
            display: flex;
            align-items: center;
            gap: 15px;
        }
        .subtitle {
            color: #666;
            font-size: 18px;
            margin-bottom: 30px;
        }
        .backup-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(350px, 1fr));
            gap: 25px;
            margin: 30px 0;
        }
        .backup-card {
            background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%);
            border-radius: 15px;
            padding: 25px;
            border: 2px solid #e2e8f0;
            transition: all 0.3s ease;
            position: relative;
            overflow: hidden;
        }
        .backup-card:hover {
            transform: translateY(-5px);
            box-shadow: 0 15px 40px rgba(102, 126, 234, 0.3);
            border-color: #667eea;
        }
        .backup-card::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 4px;
            background: linear-gradient(90deg, #667eea 0%, #764ba2 100%);
        }
        .backup-title {
            font-size: 24px;
            font-weight: bold;
            color: #2d3748;
            margin-bottom: 15px;
            display: flex;
            align-items: center;
            gap: 10px;
        }
        .backup-info {
            margin: 15px 0;
        }
        .info-row {
            display: flex;
            justify-content: space-between;
            padding: 8px 0;
            border-bottom: 1px solid rgba(0,0,0,0.1);
        }
        .info-label {
            color: #718096;
            font-weight: 600;
        }
        .info-value {
            color: #2d3748;
            font-weight: bold;
        }
        .download-btn {
            display: block;
            width: 100%;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 15px;
            border-radius: 10px;
            text-align: center;
            text-decoration: none;
            font-weight: bold;
            font-size: 16px;
            margin-top: 20px;
            transition: all 0.3s ease;
            border: none;
            cursor: pointer;
        }
        .download-btn:hover {
            transform: scale(1.02);
            box-shadow: 0 10px 25px rgba(102, 126, 234, 0.4);
        }
        .download-btn:active {
            transform: scale(0.98);
        }
        .features {
            background: #f7fafc;
            border-radius: 10px;
            padding: 15px;
            margin: 15px 0;
        }
        .feature-item {
            padding: 8px 0;
            display: flex;
            align-items: center;
            gap: 10px;
        }
        .feature-icon {
            font-size: 20px;
        }
        .warning-box {
            background: #fff3cd;
            border-left: 4px solid #ffc107;
            padding: 20px;
            margin: 30px 0;
            border-radius: 8px;
        }
        .success-box {
            background: #d4edda;
            border-left: 4px solid #28a745;
            padding: 20px;
            margin: 30px 0;
            border-radius: 8px;
        }
        .info-box {
            background: #d1ecf1;
            border-left: 4px solid #17a2b8;
            padding: 20px;
            margin: 30px 0;
            border-radius: 8px;
        }
        .code-block {
            background: #2d3748;
            color: #f7fafc;
            padding: 20px;
            border-radius: 10px;
            overflow-x: auto;
            margin: 15px 0;
            font-family: 'Courier New', monospace;
            font-size: 14px;
            line-height: 1.6;
        }
        .comparison-table {
            width: 100%;
            border-collapse: collapse;
            margin: 20px 0;
        }
        .comparison-table th,
        .comparison-table td {
            padding: 12px;
            text-align: left;
            border-bottom: 1px solid #e2e8f0;
        }
        .comparison-table th {
            background: #667eea;
            color: white;
            font-weight: bold;
        }
        .comparison-table tr:hover {
            background: #f7fafc;
        }
        .badge {
            display: inline-block;
            padding: 4px 12px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: bold;
            margin-left: 10px;
        }
        .badge-recommended {
            background: #48bb78;
            color: white;
        }
        .badge-complete {
            background: #4299e1;
            color: white;
        }
        .badge-ultimate {
            background: #ed8936;
            color: white;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>📦 Backups Disponibles</h1>
        <p class="subtitle">Version v4.0.159 - SINGLE SOURCE OF TRUTH COMPLÈTE | Commit: f0a33bc</p>

        <div class="success-box">
            <h3>✅ Backups Créés avec Succès</h3>
            <p><strong>3 versions disponibles</strong> selon vos besoins de restauration.</p>
            <p>Tous les backups sont prêts et stockés dans le sandbox.</p>
        </div>

        <div class="backup-grid">
            <!-- BACKUP 1: ESSENTIEL -->
            <div class="backup-card">
                <div class="backup-title">
                    📄 Backup ESSENTIEL
                    <span class="badge badge-recommended">RECOMMANDÉ</span>
                </div>
                <div class="backup-info">
                    <div class="info-row">
                        <span class="info-label">Taille:</span>
                        <span class="info-value">559 KB</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">Fichier:</span>
                        <span class="info-value">backup.zip</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">Temps DL:</span>
                        <span class="info-value">~2 secondes</span>
                    </div>
                </div>
                <div class="features">
                    <div class="feature-item"><span class="feature-icon">✅</span> Code source</div>
                    <div class="feature-item"><span class="feature-icon">✅</span> Configuration</div>
                    <div class="feature-item"><span class="feature-icon">✅</span> Migrations DB</div>
                    <div class="feature-item"><span class="feature-icon">❌</span> node_modules</div>
                    <div class="feature-item"><span class="feature-icon">❌</span> .wrangler</div>
                    <div class="feature-item"><span class="feature-icon">❌</span> .git</div>
                </div>
                <button class="download-btn" onclick="downloadFile('/static/backup.zip', 'webapp_v4.0.159_ESSENTIAL.zip')">
                    📥 Télécharger (559 KB)
                </button>
            </div>

            <!-- BACKUP 2: COMPLET -->
            <div class="backup-card">
                <div class="backup-title">
                    💼 Backup COMPLET
                    <span class="badge badge-complete">RAPIDE</span>
                </div>
                <div class="backup-info">
                    <div class="info-row">
                        <span class="info-label">Taille:</span>
                        <span class="info-value">567 MB</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">Fichier:</span>
                        <span class="info-value">COMPLET.tar.gz</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">Restauration:</span>
                        <span class="info-value">Prêt à lancer</span>
                    </div>
                </div>
                <div class="features">
                    <div class="feature-item"><span class="feature-icon">✅</span> Code source</div>
                    <div class="feature-item"><span class="feature-icon">✅</span> Configuration</div>
                    <div class="feature-item"><span class="feature-icon">✅</span> Migrations DB</div>
                    <div class="feature-item"><span class="feature-icon">✅</span> node_modules</div>
                    <div class="feature-item"><span class="feature-icon">✅</span> .wrangler</div>
                    <div class="feature-item"><span class="feature-icon">❌</span> .git</div>
                </div>
                <div class="info-box" style="margin-top: 15px; padding: 10px; font-size: 12px;">
                    <strong>📍 Disponible dans le sandbox:</strong><br>
                    <code style="font-size: 11px;">/home/user/webapp_v4.0.159_COMPLET_20251114_000914.tar.gz</code>
                </div>
            </div>

            <!-- BACKUP 3: ULTRA-COMPLET -->
            <div class="backup-card">
                <div class="backup-title">
                    🔥 Backup ULTRA-COMPLET
                    <span class="badge badge-ultimate">TOTAL</span>
                </div>
                <div class="backup-info">
                    <div class="info-row">
                        <span class="info-label">Taille:</span>
                        <span class="info-value">694 MB</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">Fichier:</span>
                        <span class="info-value">ULTRA_COMPLET.tar.gz</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">Historique:</span>
                        <span class="info-value">Git inclus</span>
                    </div>
                </div>
                <div class="features">
                    <div class="feature-item"><span class="feature-icon">✅</span> Code source</div>
                    <div class="feature-item"><span class="feature-icon">✅</span> Configuration</div>
                    <div class="feature-item"><span class="feature-icon">✅</span> Migrations DB</div>
                    <div class="feature-item"><span class="feature-icon">✅</span> node_modules</div>
                    <div class="feature-item"><span class="feature-icon">✅</span> .wrangler</div>
                    <div class="feature-item"><span class="feature-icon">✅</span> .git (historique complet)</div>
                </div>
                <div class="info-box" style="margin-top: 15px; padding: 10px; font-size: 12px;">
                    <strong>📍 Disponible dans le sandbox:</strong><br>
                    <code style="font-size: 11px;">/home/user/webapp_v4.0.159_ULTRA_COMPLET_20251114_001003.tar.gz</code>
                </div>
            </div>
        </div>

        <h2 style="margin-top: 40px; color: #2d3748;">📊 Tableau Comparatif</h2>
        <table class="comparison-table">
            <thead>
                <tr>
                    <th>Caractéristique</th>
                    <th>ESSENTIEL</th>
                    <th>COMPLET</th>
                    <th>ULTRA-COMPLET</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td><strong>Taille</strong></td>
                    <td>559 KB</td>
                    <td>567 MB</td>
                    <td>694 MB</td>
                </tr>
                <tr>
                    <td><strong>Téléchargement</strong></td>
                    <td>✅ Direct</td>
                    <td>⚠️ Sandbox uniquement</td>
                    <td>⚠️ Sandbox uniquement</td>
                </tr>
                <tr>
                    <td><strong>Restauration</strong></td>
                    <td>npm install requis</td>
                    <td>Prêt à lancer</td>
                    <td>Prêt + Git</td>
                </tr>
                <tr>
                    <td><strong>node_modules</strong></td>
                    <td>❌</td>
                    <td>✅</td>
                    <td>✅</td>
                </tr>
                <tr>
                    <td><strong>.wrangler (DB)</strong></td>
                    <td>❌</td>
                    <td>✅</td>
                    <td>✅</td>
                </tr>
                <tr>
                    <td><strong>.git (historique)</strong></td>
                    <td>❌</td>
                    <td>❌</td>
                    <td>✅</td>
                </tr>
            </tbody>
        </table>

        <h2 style="margin-top: 40px; color: #2d3748;">🔄 Instructions de Restauration</h2>
        
        <h3 style="margin-top: 20px; color: #4a5568;">Option 1: Backup ESSENTIEL (Recommandé)</h3>
        <div class="code-block">unzip webapp_v4.0.159_ESSENTIAL.zip -d webapp/
cd webapp
npm install
npm run build
pm2 start ecosystem.config.cjs</div>

        <h3 style="margin-top: 20px; color: #4a5568;">Option 2: Backup COMPLET (Rapide)</h3>
        <div class="code-block">tar -xzf webapp_v4.0.159_COMPLET.tar.gz
cd webapp
npm run build
pm2 start ecosystem.config.cjs</div>

        <h3 style="margin-top: 20px; color: #4a5568;">Option 3: Backup ULTRA-COMPLET (Tout inclus)</h3>
        <div class="code-block">tar -xzf webapp_v4.0.159_ULTRA_COMPLET.tar.gz
cd webapp
pm2 start ecosystem.config.cjs</div>

        <div class="warning-box">
            <h3>⚠️ Important</h3>
            <ul style="margin-left: 20px; margin-top: 10px;">
                <li>Les backups COMPLET et ULTRA-COMPLET sont disponibles <strong>uniquement dans le sandbox</strong></li>
                <li>Le backup ESSENTIEL est téléchargeable directement via le navigateur</li>
                <li>Pour récupérer les gros backups, utilisez <code>scp</code> ou copiez-les vers AI Drive</li>
            </ul>
        </div>

        <div class="info-box">
            <h3>📝 Note sur la Version</h3>
            <p><strong>Version restaurée:</strong> v4.0.159 - SINGLE SOURCE OF TRUTH</p>
            <p><strong>Commit Git:</strong> f0a33bc</p>
            <p><strong>Caractéristiques:</strong></p>
            <ul style="margin-left: 20px; margin-top: 10px;">
                <li>✅ Tableau fonctionnel avec 16 lignes</li>
                <li>✅ TRS = 97.7% (Disponibilité × Performance × Qualité)</li>
                <li>✅ TRG = 99.3% (Performance × Qualité, sans Disponibilité)</li>
                <li>✅ Corrections chirurgicales TRS/TRG</li>
                <li>⚠️ Problème connu: Justifications disparaissent après F5</li>
            </ul>
        </div>

        <p style="text-align: center; margin-top: 40px; color: #666; font-size: 14px;">
            🔒 Backups créés le 2025-11-14 00:09 UTC | Version v4.0.159 | Commit f0a33bc
        </p>
    </div>

    <script>
        function downloadFile(url, filename) {
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        }
    </script>
</body>
</html>`)
})

// 🚨 v2.5.10: FIX CRITIQUE - Serve static avec charset UTF-8 forcé
// 🔥 v9.3.81: serveStatic désactivé - wrangler pages dev gère automatiquement les fichiers statiques
// Les fichiers dans dist/ sont servis directement par wrangler pages dev
// En production Cloudflare Pages, les assets sont automatiquement servis via le réseau CDN
// 
// Cloudflare Workers ne supporte pas response.headers.set() après création
// Solution: utiliser onNotFound pour intercepter et modifier
// const staticHandler = serveStatic({ 
//   root: './',
//   onNotFound: (path, c) => {
//     // Laisse passer si fichier non trouvé
//     return undefined
//   }
// })

// app.use('/static/*', async (c, next) => {
//   // 📦 v4.0.160: Skip backups.html pour laisser la route personnalisée le gérer
//   if (c.req.path === '/static/backups.html') {
//     return next()
//   }
//   
//   // Wrapper autour de serveStatic pour modifier les headers
//   const res = await staticHandler(c, next)
//   
//   if (res && res.headers) {
//     const ct = res.headers.get('content-type')
//     if (ct && !ct.includes('charset')) {
//       // Créer nouvelle response avec headers modifiés
//       const newHeaders = new Headers(res.headers)
//       newHeaders.set('Content-Type', `${ct}; charset=UTF-8`)
//       
//       return c.newResponse(res.body, {
//         status: res.status,
//         headers: newHeaders
//       })
//     }
//   }
//   
//   return res
// })

// 🔥 v9.3.81: Les fichiers statiques sont servis automatiquement par wrangler/Cloudflare
// Pas besoin de middleware serveStatic

app.use(renderer)

// 🚨 v2.3.17: Routes de diagnostic
app.route('/', diagnosticRoutes)

// 🏥 v10.2.4: Route page diagnostic D1/D2
app.get('/diagnostic-databases', (c) => {
  return c.redirect('/static/diagnostic-databases.html')
})

app.get('/diagnostic-databases.html', (c) => {
  return c.redirect('/static/diagnostic-databases.html')
})

// Redirection favicon (pour compatibilité navigateur)
app.get('/favicon.ico', (c) => c.redirect('/static/favicon.ico'))

// 🔍 v2.9.9: Route de diagnostic PAUSE
app.get('/diagnostic-pause', (c) => {
  return c.redirect('/static/pause-diagnostic.html')
})

// 📦 v4.0.160: Route backup (contourne le problème serveStatic avec .html)
app.get('/backups', (c) => {
  c.header('Content-Type', 'text/html; charset=UTF-8')
  return c.html(`<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>📦 Backups v4.0.159 - COMPLETS</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            padding: 20px;
        }
        .container {
            max-width: 1200px;
            margin: 0 auto;
            background: white;
            border-radius: 20px;
            padding: 40px;
            box-shadow: 0 20px 60px rgba(0,0,0,0.3);
        }
        h1 {
            color: #667eea;
            font-size: 36px;
            margin-bottom: 10px;
            display: flex;
            align-items: center;
            gap: 15px;
        }
        .subtitle {
            color: #666;
            font-size: 18px;
            margin-bottom: 30px;
        }
        .backup-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(350px, 1fr));
            gap: 25px;
            margin: 30px 0;
        }
        .backup-card {
            background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%);
            border-radius: 15px;
            padding: 25px;
            border: 2px solid #e2e8f0;
            transition: all 0.3s ease;
            position: relative;
            overflow: hidden;
        }
        .backup-card:hover {
            transform: translateY(-5px);
            box-shadow: 0 15px 40px rgba(102, 126, 234, 0.3);
            border-color: #667eea;
        }
        .backup-card::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 4px;
            background: linear-gradient(90deg, #667eea 0%, #764ba2 100%);
        }
        .backup-title {
            font-size: 24px;
            font-weight: bold;
            color: #2d3748;
            margin-bottom: 15px;
            display: flex;
            align-items: center;
            gap: 10px;
        }
        .backup-info {
            margin: 15px 0;
        }
        .info-row {
            display: flex;
            justify-content: space-between;
            padding: 8px 0;
            border-bottom: 1px solid rgba(0,0,0,0.1);
        }
        .info-label {
            color: #718096;
            font-weight: 600;
        }
        .info-value {
            color: #2d3748;
            font-weight: bold;
        }
        .download-btn {
            display: block;
            width: 100%;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 15px;
            border-radius: 10px;
            text-align: center;
            text-decoration: none;
            font-weight: bold;
            font-size: 16px;
            margin-top: 20px;
            transition: all 0.3s ease;
            border: none;
            cursor: pointer;
        }
        .download-btn:hover {
            transform: scale(1.02);
            box-shadow: 0 10px 25px rgba(102, 126, 234, 0.4);
        }
        .download-btn:active {
            transform: scale(0.98);
        }
        .features {
            background: #f7fafc;
            border-radius: 10px;
            padding: 15px;
            margin: 15px 0;
        }
        .feature-item {
            padding: 8px 0;
            display: flex;
            align-items: center;
            gap: 10px;
        }
        .feature-icon {
            font-size: 20px;
        }
        .warning-box {
            background: #fff3cd;
            border-left: 4px solid #ffc107;
            padding: 20px;
            margin: 30px 0;
            border-radius: 8px;
        }
        .success-box {
            background: #d4edda;
            border-left: 4px solid #28a745;
            padding: 20px;
            margin: 30px 0;
            border-radius: 8px;
        }
        .info-box {
            background: #d1ecf1;
            border-left: 4px solid #17a2b8;
            padding: 20px;
            margin: 30px 0;
            border-radius: 8px;
        }
        .code-block {
            background: #2d3748;
            color: #f7fafc;
            padding: 20px;
            border-radius: 10px;
            overflow-x: auto;
            margin: 15px 0;
            font-family: 'Courier New', monospace;
            font-size: 14px;
            line-height: 1.6;
        }
        .comparison-table {
            width: 100%;
            border-collapse: collapse;
            margin: 20px 0;
        }
        .comparison-table th,
        .comparison-table td {
            padding: 12px;
            text-align: left;
            border-bottom: 1px solid #e2e8f0;
        }
        .comparison-table th {
            background: #667eea;
            color: white;
            font-weight: bold;
        }
        .comparison-table tr:hover {
            background: #f7fafc;
        }
        .badge {
            display: inline-block;
            padding: 4px 12px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: bold;
            margin-left: 10px;
        }
        .badge-recommended {
            background: #48bb78;
            color: white;
        }
        .badge-complete {
            background: #4299e1;
            color: white;
        }
        .badge-ultimate {
            background: #ed8936;
            color: white;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>📦 Backups Disponibles</h1>
        <p class="subtitle">Version v4.0.159 - SINGLE SOURCE OF TRUTH COMPLÈTE | Commit: f0a33bc</p>

        <div class="success-box">
            <h3>✅ Backups Créés avec Succès</h3>
            <p><strong>3 versions disponibles</strong> selon vos besoins de restauration.</p>
            <p>Tous les backups sont prêts et stockés dans le sandbox.</p>
        </div>

        <div class="backup-grid">
            <!-- BACKUP 1: ESSENTIEL -->
            <div class="backup-card">
                <div class="backup-title">
                    📄 Backup ESSENTIEL
                    <span class="badge badge-recommended">RECOMMANDÉ</span>
                </div>
                <div class="backup-info">
                    <div class="info-row">
                        <span class="info-label">Taille:</span>
                        <span class="info-value">559 KB</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">Fichier:</span>
                        <span class="info-value">backup.zip</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">Temps DL:</span>
                        <span class="info-value">~2 secondes</span>
                    </div>
                </div>
                <div class="features">
                    <div class="feature-item"><span class="feature-icon">✅</span> Code source</div>
                    <div class="feature-item"><span class="feature-icon">✅</span> Configuration</div>
                    <div class="feature-item"><span class="feature-icon">✅</span> Migrations DB</div>
                    <div class="feature-item"><span class="feature-icon">❌</span> node_modules</div>
                    <div class="feature-item"><span class="feature-icon">❌</span> .wrangler</div>
                    <div class="feature-item"><span class="feature-icon">❌</span> .git</div>
                </div>
                <button class="download-btn" onclick="downloadFile('/static/backup.zip', 'webapp_v4.0.159_ESSENTIAL.zip')">
                    📥 Télécharger (559 KB)
                </button>
            </div>

            <!-- BACKUP 2: COMPLET -->
            <div class="backup-card">
                <div class="backup-title">
                    💼 Backup COMPLET
                    <span class="badge badge-complete">RAPIDE</span>
                </div>
                <div class="backup-info">
                    <div class="info-row">
                        <span class="info-label">Taille:</span>
                        <span class="info-value">567 MB</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">Fichier:</span>
                        <span class="info-value">COMPLET.tar.gz</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">Restauration:</span>
                        <span class="info-value">Prêt à lancer</span>
                    </div>
                </div>
                <div class="features">
                    <div class="feature-item"><span class="feature-icon">✅</span> Code source</div>
                    <div class="feature-item"><span class="feature-icon">✅</span> Configuration</div>
                    <div class="feature-item"><span class="feature-icon">✅</span> Migrations DB</div>
                    <div class="feature-item"><span class="feature-icon">✅</span> node_modules</div>
                    <div class="feature-item"><span class="feature-icon">✅</span> .wrangler</div>
                    <div class="feature-item"><span class="feature-icon">❌</span> .git</div>
                </div>
                <div class="info-box" style="margin-top: 15px; padding: 10px; font-size: 12px;">
                    <strong>📍 Disponible dans le sandbox:</strong><br>
                    <code style="font-size: 11px;">/home/user/webapp_v4.0.159_COMPLET_20251114_000914.tar.gz</code>
                </div>
            </div>

            <!-- BACKUP 3: ULTRA-COMPLET -->
            <div class="backup-card">
                <div class="backup-title">
                    🔥 Backup ULTRA-COMPLET
                    <span class="badge badge-ultimate">TOTAL</span>
                </div>
                <div class="backup-info">
                    <div class="info-row">
                        <span class="info-label">Taille:</span>
                        <span class="info-value">694 MB</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">Fichier:</span>
                        <span class="info-value">ULTRA_COMPLET.tar.gz</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">Historique:</span>
                        <span class="info-value">Git inclus</span>
                    </div>
                </div>
                <div class="features">
                    <div class="feature-item"><span class="feature-icon">✅</span> Code source</div>
                    <div class="feature-item"><span class="feature-icon">✅</span> Configuration</div>
                    <div class="feature-item"><span class="feature-icon">✅</span> Migrations DB</div>
                    <div class="feature-item"><span class="feature-icon">✅</span> node_modules</div>
                    <div class="feature-item"><span class="feature-icon">✅</span> .wrangler</div>
                    <div class="feature-item"><span class="feature-icon">✅</span> .git (historique complet)</div>
                </div>
                <div class="info-box" style="margin-top: 15px; padding: 10px; font-size: 12px;">
                    <strong>📍 Disponible dans le sandbox:</strong><br>
                    <code style="font-size: 11px;">/home/user/webapp_v4.0.159_ULTRA_COMPLET_20251114_001003.tar.gz</code>
                </div>
            </div>
        </div>

        <h2 style="margin-top: 40px; color: #2d3748;">📊 Tableau Comparatif</h2>
        <table class="comparison-table">
            <thead>
                <tr>
                    <th>Caractéristique</th>
                    <th>ESSENTIEL</th>
                    <th>COMPLET</th>
                    <th>ULTRA-COMPLET</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td><strong>Taille</strong></td>
                    <td>559 KB</td>
                    <td>567 MB</td>
                    <td>694 MB</td>
                </tr>
                <tr>
                    <td><strong>Téléchargement</strong></td>
                    <td>✅ Direct</td>
                    <td>⚠️ Sandbox uniquement</td>
                    <td>⚠️ Sandbox uniquement</td>
                </tr>
                <tr>
                    <td><strong>Restauration</strong></td>
                    <td>npm install requis</td>
                    <td>Prêt à lancer</td>
                    <td>Prêt + Git</td>
                </tr>
                <tr>
                    <td><strong>node_modules</strong></td>
                    <td>❌</td>
                    <td>✅</td>
                    <td>✅</td>
                </tr>
                <tr>
                    <td><strong>.wrangler (DB)</strong></td>
                    <td>❌</td>
                    <td>✅</td>
                    <td>✅</td>
                </tr>
                <tr>
                    <td><strong>.git (historique)</strong></td>
                    <td>❌</td>
                    <td>❌</td>
                    <td>✅</td>
                </tr>
            </tbody>
        </table>

        <h2 style="margin-top: 40px; color: #2d3748;">🔄 Instructions de Restauration</h2>
        
        <h3 style="margin-top: 20px; color: #4a5568;">Option 1: Backup ESSENTIEL (Recommandé)</h3>
        <div class="code-block">unzip webapp_v4.0.159_ESSENTIAL.zip -d webapp/
cd webapp
npm install
npm run build
pm2 start ecosystem.config.cjs</div>

        <h3 style="margin-top: 20px; color: #4a5568;">Option 2: Backup COMPLET (Rapide)</h3>
        <div class="code-block">tar -xzf webapp_v4.0.159_COMPLET.tar.gz
cd webapp
npm run build
pm2 start ecosystem.config.cjs</div>

        <h3 style="margin-top: 20px; color: #4a5568;">Option 3: Backup ULTRA-COMPLET (Tout inclus)</h3>
        <div class="code-block">tar -xzf webapp_v4.0.159_ULTRA_COMPLET.tar.gz
cd webapp
pm2 start ecosystem.config.cjs</div>

        <div class="warning-box">
            <h3>⚠️ Important</h3>
            <ul style="margin-left: 20px; margin-top: 10px;">
                <li>Les backups COMPLET et ULTRA-COMPLET sont disponibles <strong>uniquement dans le sandbox</strong></li>
                <li>Le backup ESSENTIEL est téléchargeable directement via le navigateur</li>
                <li>Pour récupérer les gros backups, utilisez <code>scp</code> ou copiez-les vers AI Drive</li>
            </ul>
        </div>

        <div class="info-box">
            <h3>📝 Note sur la Version</h3>
            <p><strong>Version restaurée:</strong> v4.0.159 - SINGLE SOURCE OF TRUTH</p>
            <p><strong>Commit Git:</strong> f0a33bc</p>
            <p><strong>Caractéristiques:</strong></p>
            <ul style="margin-left: 20px; margin-top: 10px;">
                <li>✅ Tableau fonctionnel avec 16 lignes</li>
                <li>✅ TRS = 97.7% (Disponibilité × Performance × Qualité)</li>
                <li>✅ TRG = 99.3% (Performance × Qualité, sans Disponibilité)</li>
                <li>✅ Corrections chirurgicales TRS/TRG</li>
                <li>⚠️ Problème connu: Justifications disparaissent après F5</li>
            </ul>
        </div>

        <p style="text-align: center; margin-top: 40px; color: #666; font-size: 14px;">
            🔒 Backups créés le 2025-11-14 00:09 UTC | Version v4.0.159 | Commit f0a33bc
        </p>
    </div>

    <script>
        function downloadFile(url, filename) {
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        }
    </script>
</body>
</html>`)
})

// Page principale
app.get('/', async (c) => {
  const user = await getAuthUser(c)
  if (!user) return c.redirect('/static/login', 302)
  // 🚨 v3.3.3: FIX CRITIQUE UTF-8 - Utiliser c.header() AVANT c.render()
  // CRITICAL: This MUST be the first header to prevent encoding issues
  c.header('Content-Type', 'text/html; charset=UTF-8')
  
  // Cache busting dynamique - timestamp actuel
  // 🔥 v4.0.244: DEBUG DURÉE RESTANTE DANS MODAL JUSTIFICATION
  // Debug: Logs console.log détaillés pour identifier pourquoi currentDowntimeData est null
  // Nouvelle fonction updateRemainingTime() avec debug complet
  // Investigation du contexte this et de l'initialisation de currentDowntimeData
  // 
  // v4.0.243: FIX AFFICHAGE DURÉE RESTANTE (INCOMPLETE)
  // Tentative de fix mais problème persiste - currentDowntimeData null
  //
  // v4.0.242: PROTOCOLE ANTI-COLLISION (PAC)
  // Fix définitif race condition loadProductionData vs auto-save
  // Couche 1: Flag isInputActive + Merge intelligent
  // Couche 2: Suppression loadProductionData des saves
  // 🗑️ v4.0.267: Ancien système remplacé par ProductionState (state immutable)
  // 🔥 v4.0.252: Affichage quantités produites COLORÉES (🟢/🔴) et GRAS dans graphiques
  // 🔥 v4.0.253: Mise à jour AUTOMATIQUE graphique après sauvegarde réussie en base
  // 🔥 v4.0.254: ROBUSTESSE TOTALE commentaires (4 couches protection)
  // 🔥 v4.0.255: Mise à jour AUTOMATIQUE Alertes Prioritaires après justification arrêts
  // 🔥 v4.0.256: CRITIQUE - Affichage IMMÉDIAT alertes prioritaires (suppression debounce 250ms)
  // 🔥 v4.0.259: FIX PERSISTENCE - downtime_minutes TOUJOURS envoyé au backend (ligne 8051)
  // 🔥 v4.0.260: SAUVEGARDE AUTO après justification - Simule clic 💾 pour recalculer downtime_minutes
  // 🔥 v4.0.261: FIX calculateDowntime() - Utiliser rawProduced au lieu de produced (éviter "0"→null)
  // 🔥 v4.0.262: FIX production-calculations.js - Ne plus ignorer qty=0 && compliant=0 (arrêt volontaire)
  // 🔥 v4.0.263: FIX graphique oscillant - Anti-réentrance loadDataFromTable() (500ms throttle)
  // 🎯 v4.0.264: REFACTORING ARCHITECTURAL - Flux unidirectionnel AppContext → UI
  // 🎯 v4.0.265: FIX CHARGEMENT INITIAL - Lignes vides ne génèrent pas 60min downtime
  // 🎯 v4.0.266: FIX GRAPHIQUE TRS/TRG - Appliquer impactTRS (arrêts planifiés exclus downtime affiché)
  // 🔥 v4.0.267: REFONTE ARCHITECTURALE COMPLÈTE
  // - Single Source of Truth (ProductionState)
  // - Flux unidirectionnel strict
  // - Élimination 3 gestionnaires queue (QueueManager + patches)
  // - Calcul downtime unifié
  // - Justifications intégrées (pas séparées)
  // 🔥 v9.2.1: Mise à jour automatique graphique après justification
  // 🔥 v9.2.2: FIX CRITIQUE - Ne plus filtrer lignes vides (graphique + alertes)
  // 🔥 v9.2.3: FIX PERTE DONNÉES - Ne jamais envoyer NULL au backend (spread conditionnel)
  // 🔥 v9.2.4: SUPPRESSION DOUBLONS - Appels redondants loadDataFromContext supprimés
  // 🐛 v9.3.7: FIX GRAPHIQUE TRS/TRG - Ajouter impactTRG dans hourlyMetrics et aggregatedData
  // 🐛 v9.3.8: FIX COURBE TRS - Utiliser metrics.trg au lieu de recalculer (Perf×Qual)
  // 🐛 v9.3.9: DEBUG - Activer logs pour diagnostiquer pourquoi courbe TRS ne change pas
  // 🐛 v9.3.10: FIX CRITIQUE - Supprimer rechargement D1 après sauvegarde (modifiait saisies)
  // 🔥 v9.3.11: RECHARGEMENT INTELLIGENT - Protection 5s cellules + rechargement D1 réactivé
  // 🐛 v9.3.12: FIX createTableRow - Lire valeurs DOM au lieu de D1 pour cellules protégées
  // 🐛 v9.3.13: FIX updateTableRowData - Protection AVANT mise à jour (useTargetedUpdate)
  // 🔥 v9.3.36: FIX Alertes - Rechargement D1 IMMÉDIAT après save-success
  // BUG v9.3.35: Alertes affichées MAIS avec ANCIENNES données (pas mises à jour)
  // CAUSE: save-success appelait updatePriorityAlerts(AppContext.freshData) AVANT recharge D1
  // SOLUTION: Appeler loadProductionData() qui recharge D1 ET met à jour alertes
  // 💾 v9.3.38: SYSTÈME DE SAUVEGARDE EN 4 COUCHES avec logs détaillés
  // LAYER 1: LocalStorage (cache immédiat <1ms)
  // LAYER 2: Memory Queue (batch processing + debouncing 500ms)
  // LAYER 3: D1 Database (persistance ACID ~200-300ms)
  // LAYER 4: Backup Snapshot (IndexedDB recovery point every 5min)
  // 🚨 v9.3.39: ALERTES PRIORITAIRES RÉACTIVES - Mise à jour INSTANTANÉE sans F5
  // - Affiche TOUTES les alertes (justifiées + non-justifiées)
  // - Mise à jour automatique après chaque modification de cellule
  // - Debouncing 100ms pour optimisation
  // - Tri par criticité (non justifiés en premier)
  // 🔍 v9.3.40: DIAGNOSTIC - Logs détaillés pour debug alertes
  // - État complet AppContext (exists, hasFreshData, length)
  // - Analyse DOM détaillée (totalRows, tbodyExists)
  // - Logs à chaque étape de collectDataFromDOM()
  // 🔧 v9.3.41: FIX - Logger référence dans reactive-priority-alerts.js
  // - getLogger() function avec fallback vers console
  // - this.logger dans class au lieu de variable globale
  // 🔧 v9.3.42: FIX CRITIQUE - Logger en PREMIER dans constructor
  // - this.logger = getLogger() déplacé EN PREMIER (avant init())
  // 🔧 v9.3.50: RECHARGEMENT D1 COMPLET - Après CHAQUE modification
  // - USER: "ALERTE DOIT CHARGER AUTOMATIQUEMENT LES NOUVEAUX DONNEES"
  // - SOLUTION: Recharger depuis D1 après save (garantit cohérence totale)
  // - updateGraphAfterSave() appelle loadProductionData() au lieu de loadDataFromD1()
  // - loadProductionData() → AppContext.freshData + événement 'appcontext-updated'
  // - Déclenche aussi événement après ajout/suppression justification
  // - RÉSULTAT: Alertes se mettent à jour AUTOMATIQUEMENT après TOUTE modification
  // 
  // 🛠️ v9.3.51 (2025-11-24): FIX CRITIQUE - Colonnes DB manquantes
  // - Ajout colonnes type, impactTRS, impactTRG à downtime_justifications
  // - Correction erreur 500 lors sauvegarde justifications
  // - Backend essayait d'insérer dans colonnes inexistantes
  // - SOLUTION: ALTER TABLE pour ajouter les 3 colonnes manquantes
  //
  // 🎯 v9.3.52 (2025-11-24): FIX ALERTES - Ignorer heures NON saisies
  // - PROBLÈME: Alertes affichaient heures vides avec 60min downtime artificiel
  // - CAUSE: Code convertissait NULL en 0, puis calculait downtime fictif
  // - SOLUTION: Ignorer COMPLÈTEMENT si quantity_produced ET downtime_minutes sont NULL
  // - RÉSULTAT: Alertes n'affichent QUE les heures avec saisie opérateur
  //
  // 🔥 v9.3.53 (2025-11-24): FIX ROOT CAUSE - mergeData() convertissait NULL en 0
  // - PROBLÈME v9.3.52: Correction inefficace car mergeData() utilisait || 0
  // - CAUSE: parseInt(prodRow?.quantity_produced) || 0 convertit NULL/NaN en 0
  // - AppContext.freshData recevait 0 au lieu de null → alertes pensaient "saisi à 0"
  // - SOLUTION: Remplacer || 0 par vérification explicite != null
  // - quantity_produced != null ? parseInt(...) : null → Préserve NULL
  // - RÉSULTAT: AppContext.freshData contient vraiment NULL pour heures vides
  //
  // 🎯 v9.3.54 (2025-11-24): FIX ALERTES CLIGNOTANTES - Mise à jour justifications
  // - PROBLÈME: Alertes justifiées s'affichaient puis disparaissaient
  // - CAUSE: rowToUpdate.is_justified mis à jour MAIS PAS rowToUpdate.justifications[]
  // - Alertes lisaient justifications.length → 0 → isJustified=false → alerte rouge
  // - Après 2s: loadProductionData() → justifications chargées → isJustified=true → disparaît
  // - SOLUTION: Mettre à jour rowToUpdate.justifications = justifications array
  // - RÉSULTAT: Alertes vertes restent vertes, pas de clignotement
  // 🔥 v9.5.38: Changement de Format - Résultat COMPACT après saisie
  // - Formulaire masqué après calcul
  // - Résultat affiché EN MINUTES (pas en heures)
  // - Bouton "Modifier" pour rééditer
  // - Interface réduite et propre
  const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '10.3.6';
  const cacheBuster = `v=${APP_VERSION}-${Date.now()}`;
  
  // 🔥 v2.8.4: Headers no-cache agressifs pour forcer reload
  c.header('Cache-Control', 'no-cache, no-store, must-revalidate, max-age=0')
  c.header('Pragma', 'no-cache')
  c.header('Expires', '0')
  
  return c.render(
    <html lang="fr">
      <head>
        {/* v3.3.5 - Fixed apostrophe escaping */}
        <meta charSet="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Tableau de Production Cosmétique</title>
        <link rel="icon" type="image/x-icon" href="/static/favicon.ico" />
        <link href="/static/tailwind-output.css" rel="stylesheet" />
        <script src="/static/vendor/chart.umd.min.js"></script>
        <script src="/static/vendor/html2pdf.bundle.min.js"></script>
        <link href="/static/vendor/fontawesome/css/all.min.css" rel="stylesheet" />
        <link href="/static/style.css" rel="stylesheet" />
        <style>{`
          @keyframes fadeIn {
            from { opacity: 0; transform: scale(0.95); }
            to { opacity: 1; transform: scale(1); }
          }
          .animate-fadeIn {
            animation: fadeIn 0.3s ease-out;
          }
        `}</style>
        
        {/* 🔥 v9.3.15: Cache invalidation désactivé pour éviter boucles infinies */}
        {/* La fonctionnalité de lecture directe DOM est dans production-sync.js */}
      </head>
      <body class="bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 min-h-screen">
        {/* VIDÉO D'INTRODUCTION - Réactivée v1.4.24 */}
        <div id="video-intro-container" style="position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; z-index: 9999; background: #000; display: flex; align-items: center; justify-content: center;">
          <video id="intro-video" src="/static/intro.mp4" muted playsInline autoPlay style="width: 100%; height: 100%; object-fit: cover;">
            Votre navigateur ne supporte pas la lecture de vidéos.
          </video>
          {/* Bouton de lecture manuel (si autoplay échoue) */}
          <button id="play-intro-button" style="display: none; position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); background: rgba(255,255,255,0.9); color: #333; border: none; padding: 20px 40px; font-size: 18px; font-weight: bold; border-radius: 50px; cursor: pointer; box-shadow: 0 4px 20px rgba(0,0,0,0.3); transition: transform 0.2s;">
            Lancer la Video
          </button>
          {/* 🔥 v9.0.5: Bouton "Passer l'intro" */}
          <button id="skip-intro-button" style="position: absolute; bottom: 40px; right: 40px; background: rgba(255,255,255,0.15); backdrop-filter: blur(10px); color: white; border: 2px solid rgba(255,255,255,0.3); padding: 12px 30px; font-size: 16px; font-weight: 600; border-radius: 30px; cursor: pointer; box-shadow: 0 4px 15px rgba(0,0,0,0.2); transition: all 0.3s; display: flex; align-items: center; gap: 8px;">
            <span>Passer l'intro</span>
            <i class="fas fa-forward" style="font-size: 14px;"></i>
          </button>
        </div>

        {/* HEADER MODERNE */}
        <header class="bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-600 text-white shadow-xl">
          <div class="container mx-auto px-6 py-4">
            <div class="flex items-center justify-between">
              {/* --- MODIFICATION ICI --- */}
              <div class="flex items-center space-x-4">
                {/* Ajout du logo */}
                <img 
                  src="/static/hmed-logo.png" 
                  alt="Logo H-MED" 
                  class="h-12 w-auto"
                />
                {/* Conteneur pour le texte */}
                <div>
                  <h1 class="text-2xl font-bold">Tableau de Production Cosmétique</h1>
                  <p class="text-blue-100 text-sm">Supervision en temps réel</p>
                </div>
              </div>
              {/* --- FIN DE LA MODIFICATION --- */}
              <div class="flex items-center space-x-4">
                <div class="bg-white/10 px-4 py-2 rounded-lg backdrop-blur-sm">
                  <i class="fas fa-clock mr-2"></i>
                  <span id="currentTime"></span>
                </div>
                <div class="bg-green-500/20 px-3 py-2 rounded-lg">
                  <i class="fas fa-circle text-green-400 mr-1 animate-pulse"></i>
                  <span class="text-sm font-medium antialiased">En ligne</span>
                </div>
              </div>
            </div>
          </div>
        </header>

        <main>
          <div id="app" class="container mx-auto px-6 py-8 space-y-8">
          {/* PANNEAU DE CONTRÔLE MODERNE AVEC SLIDE */}
          <div id="controlPanel" class="bg-white/90 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 overflow-hidden transition-all duration-500 ease-in-out" style="max-height: 5000px; opacity: 1;">
            
            {/* EN-TÊTE DU PANNEAU */}
            <div class="bg-gradient-to-r from-slate-800 to-slate-900 text-white px-6 py-4">
              <div class="flex items-center justify-between">
                <div>
                  <h2 class="text-lg font-semibold flex items-center gap-2">
                    <i class="fas fa-tachometer-alt"></i>
                    Panneau de Contrôle Production
                  </h2>
                </div>
                
                <div class="flex items-center gap-4">
                  {/* INFORMATIONS DE TRAÇABILITÉ */}
                  <div class="flex items-center gap-4 text-sm">
                    <div class="bg-white/10 px-3 py-2 rounded-lg backdrop-blur-sm">
                      <i class="fas fa-clipboard-list mr-2 text-purple-300"></i>
                      <span class="text-gray-300">OF:</span>
                      <span id="currentOF" class="font-mono font-semibold ml-1">-</span>
                    </div>
                    <div class="bg-white/10 px-3 py-2 rounded-lg backdrop-blur-sm">
                      <i class="fas fa-barcode mr-2 text-amber-300"></i>
                      <span class="text-gray-300">Lot:</span>
                      <span id="currentLot" class="font-mono font-semibold ml-1">-</span>
                    </div>
                  </div>
                  
                  {/* BOUTON TOGGLE SLIDE */}
                  <button id="toggleControlPanelBtn" class="bg-white/20 hover:bg-white/30 text-white w-10 h-10 rounded-lg shadow-md hover:shadow-lg transition-all duration-200 flex items-center justify-center group">
                    <i id="toggleControlPanelIcon" class="fas fa-chevron-down text-lg group-hover:scale-110 transition-transform pointer-events-none"></i>
                  </button>
                </div>
              </div>
            </div>

            {/* CONTENU MASQUABLE DU PANNEAU */}
            <div id="controlPanelContent" class="grid transition-all duration-500 ease-in-out" style="grid-template-rows: 0fr;">
              <div class="overflow-hidden">
            
            {/* SECTION 1: PARAMETRES ET FILTRES */}
            <div class="p-6 border-b border-gray-100">
              <h3 class="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4 flex items-center gap-2">
                <i class="fas fa-sliders-h text-blue-500"></i>
                Paramètres Production
              </h3>
              <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {/* Note: Équipe Active maintenant dans la barre du tableau pour être toujours visible */}
                <div class="flex items-center gap-3 bg-gradient-to-r from-blue-50 to-indigo-50 px-4 py-3 rounded-xl border border-blue-200">
                  <div class="bg-blue-500 p-2 rounded-lg">
                    <i class="fas fa-calendar-day text-white text-sm"></i>
                  </div>
                  <div class="min-w-0 flex-1">
                    <label class="text-xs font-medium text-gray-600 uppercase tracking-wide">Date de Production</label>
                    <input type="date" id="productionDate" class="block mt-1 w-full border-none bg-transparent font-semibold text-gray-800 focus:outline-none" />
                  </div>
                </div>
                


                {/* Numéro OF - Ordre de Fabrication */}
                <div class="flex items-center gap-3 bg-gradient-to-r from-purple-50 to-violet-50 px-4 py-3 rounded-xl border border-purple-200">
                  <div class="bg-purple-500 p-2 rounded-lg">
                    <i class="fas fa-clipboard-list text-white text-sm"></i>
                  </div>
                  <div class="min-w-0 flex-1">
                    <label class="text-xs font-medium text-gray-600 uppercase tracking-wide">N° OF</label>
                    <input type="text" id="fabricationOrder" placeholder="Ex: OF-2024-001" maxlength={20}
                           class="block mt-1 w-full border-none bg-transparent font-semibold text-gray-800 focus:outline-none placeholder-gray-400" />
                  </div>
                </div>

                {/* Numéro de Lot */}
                <div class="flex items-center gap-3 bg-gradient-to-r from-amber-50 to-yellow-50 px-4 py-3 rounded-xl border border-amber-200">
                  <div class="bg-amber-500 p-2 rounded-lg">
                    <i class="fas fa-barcode text-white text-sm"></i>
                  </div>
                  <div class="min-w-0 flex-1">
                    <label class="text-xs font-medium text-gray-600 uppercase tracking-wide">N° Lot</label>
                    <input type="text" id="batchNumber" placeholder="Ex: LOT241006-001" maxlength={20}
                           class="block mt-1 w-full border-none bg-transparent font-semibold text-gray-800 focus:outline-none placeholder-gray-400" />
                  </div>
                </div>
              </div>
            </div>

            {/* Note: Objectifs de Production maintenant dans la barre du tableau pour être toujours visibles */}

            {/* SECTION 2: ACTIONS PRINCIPALES */}
            <div class="p-6 border-b border-gray-100">
              <h3 class="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-6 flex items-center justify-center gap-2">
                <i class="fas fa-play-circle text-green-500"></i>
                Actions Principales
              </h3>
              
              {/* 🎨 v1.1.4: Réorganisation selon image - Ligne unique avec badge petit */}
              <div class="flex justify-center">
                <div class="flex flex-wrap justify-center gap-4 max-w-7xl">
                  {/* Bouton 1: Actualiser Données */}
                  <button id="updateDataBtn" class="group bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white px-6 py-4 rounded-xl shadow-lg hover:shadow-2xl transition-all duration-300 flex items-center justify-center gap-3 font-semibold hover:scale-105 transform">
                    <i class="fas fa-sync text-xl group-hover:rotate-180 transition-transform duration-500"></i>
                    <span>Actualiser Données</span>
                  </button>
                  
                  {/* Bouton 2: Sauver Objectifs */}
                  <button id="saveTargetsBtn" class="group bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white px-6 py-4 rounded-xl shadow-lg hover:shadow-2xl transition-all duration-300 flex items-center justify-center gap-3 font-semibold hover:scale-105 transform">
                    <i class="fas fa-save text-xl group-hover:scale-110 transition-transform"></i>
                    <span>Sauver Objectifs</span>
                  </button>
                  
                  {/* Bouton 3: Amélioration Continue avec badge PETIT */}
                  <button id="ameliorationContinueBtn" class="group bg-gradient-to-r from-teal-500 to-teal-600 hover:from-teal-600 hover:to-teal-700 text-white px-6 py-4 rounded-xl shadow-lg hover:shadow-2xl transition-all duration-300 flex items-center justify-center gap-3 font-semibold hover:scale-105 transform relative" title="Système d&apos;amélioration continue (AIC)">
                    <i class="fas fa-lightbulb text-xl group-hover:scale-110 transition-transform"></i>
                    <span>Amélioration Continue</span>
                    
                    {/* 🔥 v1.1.4: Badge UNIQUE TRÈS PETIT (total en attente) */}
                    <button id="improvementTotalBadge" class="hidden absolute top-1 right-1 px-1 py-0.5 text-[9px] rounded-full bg-gradient-to-r from-orange-400 to-yellow-400 text-gray-900 font-bold shadow-sm border border-white animate-pulse hover:scale-125 transform transition-all cursor-pointer" title="Cliquez pour voir l&apos;historique">
                      <i class="fas fa-clock text-[8px]"></i>
                      <span id="improvementTotalCount" class="ml-0.5">0</span>
                    </button>
                  </button>
                  
                  {/* Bouton 4: Rapport AIC */}
                  <button id="reportBtn" class="group bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 text-white px-6 py-4 rounded-xl shadow-lg hover:shadow-2xl transition-all duration-300 flex items-center justify-center gap-3 font-semibold hover:scale-105 transform">
                    <i class="fas fa-file-chart-line text-xl group-hover:scale-110 transition-transform"></i>
                    <span>Rapport AIC</span>
                  </button>
                  
                  {/* Bouton 5: Historique */}
                  <button id="historyDaysBtn" class="group bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white px-6 py-4 rounded-xl shadow-lg hover:shadow-2xl transition-all duration-300 flex items-center justify-center gap-3 font-semibold hover:scale-105 transform" title="Ouvrir l&apos;historique complet (Ctrl+H)">
                    <i class="fas fa-history text-xl group-hover:scale-110 transition-transform"></i>
                    <span>Historique</span>
                  </button>
                  
                  {/* Bouton 6: Reset */}
                  <button id="resetBtn" class="group bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white px-6 py-4 rounded-xl shadow-lg hover:shadow-2xl transition-all duration-300 flex items-center justify-center gap-3 font-semibold hover:scale-105 transform">
                    <i class="fas fa-eraser text-xl group-hover:scale-110 transition-transform"></i>
                    <span>Reset</span>
                  </button>
                  
                  {/* Bouton 7: Réglages Alerte */}
                  <button id="reglagesAlerteBtn" class="group bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white px-6 py-4 rounded-xl shadow-lg hover:shadow-2xl transition-all duration-300 flex items-center justify-center gap-3 font-semibold hover:scale-105 transform" title="Réglages système d&apos;alerte (Test Alerte disponible dans cette modale)">
                    <i class="fas fa-cog text-xl group-hover:rotate-90 transition-transform duration-500"></i>
                    <span>Réglages Alerte</span>
                  </button>
                </div>
              </div>
            </div>
              </div>
            </div>
            {/* FIN CONTENU MASQUABLE */}

            {/* SECTION TABLEAU DE PRODUCTION INTÉGRÉE */}
            <div id="tableSection" class="block">
              <div class="bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
                
                {/* BARRE DE TITRE RÉDUISIBLE */}
                {/* 🚨 v2.3.12: Retrait onclick, attaché via JavaScript dans app.js */}
                <div id="tableHeader" class="bg-gradient-to-r from-gray-700 to-gray-800 text-white px-6 py-4 cursor-pointer select-none hover:from-gray-600 hover:to-gray-700 transition-all">
                  <div class="flex items-center justify-between">
                    <div class="flex items-center gap-4">
                      <div class="bg-white/10 p-2 rounded-lg backdrop-blur-sm">
                        <i class="fas fa-table text-xl"></i>
                      </div>
                      <div>
                        <h3 class="text-xl font-bold">Tableau de Production</h3>
                        <p class="text-slate-300 text-sm">Cliquez pour ouvrir/fermer</p>
                      </div>
                    </div>
                    
                    <div class="flex items-center gap-3">
                      {/* Filtre Date uniquement */}
                      <div class="flex items-center gap-2">
                        <input type="date" id="tableDateFilter" class="bg-white/10 border border-white/20 text-white px-3 py-1 rounded text-sm backdrop-blur-sm" />
                      </div>
                      
                      {/* Bouton réduire/agrandir */}
                      <button id="minimizeTableBtn" class="bg-white/10 hover:bg-white/20 px-3 py-2 rounded-lg backdrop-blur-sm transition-all">
                        <i id="minimizeTableIcon" class="fas fa-chevron-down transition-transform"></i>
                      </button>
                      
                      {/* Bouton fermer */}
                      <button id="closeTableBtn" class="bg-red-500/20 hover:bg-red-500/30 px-3 py-2 rounded-lg backdrop-blur-sm transition-all">
                        <i class="fas fa-times"></i>
                      </button>
                    </div>
                  </div>
                </div>

                {/* CONTENU DU TABLEAU */}
                <div id="tableContent" class="transition-all duration-300 ease-out">
                  {/* Barre d'informations */}
                  <div class="bg-gradient-to-r from-green-50 to-green-100 px-6 py-2 border-b border-green-200">
                    <div class="flex items-center justify-between text-sm">
                      <div class="flex items-center gap-6">
                        <div class="flex items-center gap-2">
                          <div id="tableSyncIndicator" class="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                          <span class="text-green-700 text-xs font-medium" id="tableSyncStatus">Synchronisé</span>
                        </div>
                        <div class="text-gray-600">
                          <i class="fas fa-clock mr-1 text-xs"></i>
                          <span id="tableLastUpdate" class="text-xs">Dernière mise à jour: 14:26:40</span>
                        </div>
                        
                        {/* 🔥 v1.1.1: Badges Amélioration Continue - Position Photo */}
                        <div class="flex items-center gap-2">
                          {/* Badge En Attente (Orange) */}
                          <button id="topImprovementPendingBadge" class="hidden flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-orange-400 to-yellow-400 text-gray-900 font-semibold shadow-lg border-2 border-white hover:scale-105 transform transition-all cursor-pointer animate-pulse" title="Cliquez pour ouvrir l&apos;Amélioration Continue">
                            <i class="fas fa-clock text-sm"></i>
                            <span id="topImprovementPendingCount" class="text-sm">0</span>
                            <span class="text-xs">en attente</span>
                          </button>
                          
                          {/* Badge Validées (Vert) */}
                          <button id="topImprovementValidatedBadge" class="hidden flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-green-400 to-emerald-500 text-white font-semibold shadow-lg border-2 border-white hover:scale-105 transform transition-all cursor-pointer" title="Cliquez pour ouvrir l&apos;Amélioration Continue">
                            <i class="fas fa-check-circle text-sm"></i>
                            <span id="topImprovementValidatedCount" class="text-sm">0</span>
                            <span class="text-xs">validées</span>
                          </button>
                        </div>
                        {/* SÉLECTEUR D'ÉQUIPE - Déplacé ici pour être toujours visible */}
                        <div class="flex items-center gap-3 bg-gradient-to-r from-emerald-50 to-green-50 px-4 py-3 rounded-xl border border-green-200">
                          <div class="bg-green-500 p-2 rounded-lg">
                            <i class="fas fa-users text-white text-sm"></i>
                          </div>
                          <div class="min-w-0 flex-1">
                            <label class="text-xs font-medium text-gray-600 uppercase tracking-wide">Équipe Active</label>
                            <select id="teamFilter" class="block mt-1 w-full border-none bg-transparent font-semibold text-gray-800 focus:outline-none">
                              <option value="all">Toutes les équipes</option>
                              <option value="1">Équipe 1 (05h-13h)</option>
                              <option value="2">Équipe 2 (13h-21h)</option>
                            </select>
                          </div>
                        </div>
                        
                        {/* 🔥 v9.5.16: BOUTON PALETTISATION avec BADGE + pour saisie cartons */}
                        <div class="relative">
                          <button id="palettisationBtn" 
                                  class="flex items-center gap-2 bg-gradient-to-r from-purple-500 to-violet-600 hover:from-purple-600 hover:to-violet-700 text-white px-4 py-3 rounded-xl border-2 border-purple-300 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105"
                                  title="Configurer la palettisation">
                            <div class="bg-white/20 p-2 rounded-lg">
                              <i class="fas fa-pallet text-white text-sm"></i>
                            </div>
                            <div class="text-left">
                              <div class="text-xs font-medium uppercase tracking-wide opacity-90">Palettisation</div>
                              <div class="text-sm font-bold" id="palettisationStatus">1</div>
                            </div>
                          </button>
                          {/* BADGE + pour saisir les cartons produits */}
                          <button id="addCartonsBtn" 
                                  class="absolute -top-2 -right-2 w-8 h-8 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white rounded-full shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-110 flex items-center justify-center border-2 border-white"
                                  title="Saisir cartons produits">
                            <i class="fas fa-plus text-sm font-bold"></i>
                          </button>
                        </div>
                        
                        {/* OBJECTIF HORAIRE */}
                        <div class="flex items-center gap-3 bg-gradient-to-r from-orange-50 to-red-50 px-4 py-3 rounded-xl border border-orange-200">
                          <div class="bg-orange-500 p-2 rounded-lg">
                            <i class="fas fa-bullseye text-white text-sm"></i>
                          </div>
                          <div class="min-w-0 flex-1">
                            <label class="text-xs font-medium text-gray-600 uppercase tracking-wide">Objectif Horaire</label>
                            <input type="number" id="hourlyTarget" value="2400" min="0" max="10000"
                                   class="block mt-1 w-full border-none bg-transparent font-semibold text-gray-800 focus:outline-none" />
                            <span class="text-xs text-gray-500">unités/heure</span>
                          </div>
                        </div>
                        
                        {/* TAUX CONFORMITÉ */}
                        <div class="flex items-center gap-3 bg-gradient-to-r from-green-50 to-emerald-50 px-4 py-3 rounded-xl border border-green-200">
                          <div class="bg-green-500 p-2 rounded-lg">
                            <i class="fas fa-percentage text-white text-sm"></i>
                          </div>
                          <div class="min-w-0 flex-1">
                            <label class="text-xs font-medium text-gray-600 uppercase tracking-wide">Taux Conformité</label>
                            <input type="number" id="conformityTarget" value="98" min="80" max="100" step="0.1"
                                   class="block mt-1 w-full border-none bg-transparent font-semibold text-gray-800 focus:outline-none" />
                            <span class="text-xs text-gray-500">% minimum</span>
                          </div>
                        </div>
                        
                        {/* ARRÊT MAX */}
                        <div class="flex items-center gap-3 bg-gradient-to-r from-blue-50 to-indigo-50 px-4 py-3 rounded-xl border border-blue-200">
                          <div class="bg-blue-500 p-2 rounded-lg">
                            <i class="fas fa-clock text-white text-sm"></i>
                          </div>
                          <div class="min-w-0 flex-1">
                            <label class="text-xs font-medium text-gray-600 uppercase tracking-wide">Arrêt Max</label>
                            <input type="number" id="maxDowntime" value="10" min="0" max="60"
                                   class="block mt-1 w-full border-none bg-transparent font-semibold text-gray-800 focus:outline-none" />
                            <span class="text-xs text-gray-500">min/heure</span>
                          </div>
                        </div>
                      </div>
                      <div class="flex items-center gap-4 text-gray-600 text-xs">
                        <div>
                          <span class="font-semibold text-blue-600" id="tableTotalLines">17</span> lignes
                        </div>
                        <div>
                          <span class="font-semibold text-green-600" id="tableActiveLines">0</span> actives
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* LE TABLEAU PRINCIPAL - SCROLLABLE HORIZONTALEMENT */}
                  <div class="p-4 bg-gradient-to-br from-slate-25 to-slate-50 max-h-[70vh] overflow-y-auto">
                    <div class="bg-white rounded-xl shadow-lg border border-slate-200 overflow-x-auto">
                      <table id="mainProductionTable" class="modern-production-table min-w-[1200px] w-full">
                        <thead class="bg-gradient-to-r from-gray-600 to-gray-700 text-white">
                          <tr class="text-xs">
                            <th class="px-4 py-3 text-left font-medium bg-blue-100 text-blue-800 border-r border-gray-300 min-w-[150px] w-[150px] sticky left-0 z-10">
                              <div class="flex items-center gap-1">
                                <i class="fas fa-clock text-xs"></i>
                                <span>Heure</span>
                              </div>
                            </th>
                            <th class="px-4 py-3 text-left font-medium bg-green-100 text-green-800 border-r border-gray-300 min-w-[80px]">
                              <div class="flex items-center gap-1">
                                <i class="fas fa-users text-xs"></i>
                                <span>Équipe</span>
                              </div>
                            </th>
                            <th class="px-4 py-3 text-left font-medium bg-purple-100 text-purple-800 border-r border-gray-300 min-w-[100px]">
                              <div class="flex items-center gap-1">
                                <i class="fas fa-cogs text-xs"></i>
                                <span>Qté Produite</span>
                              </div>
                            </th>
                            <th class="px-4 py-3 text-left font-medium bg-green-100 text-green-800 border-r border-gray-300 min-w-[100px]">
                              <div class="flex items-center gap-1">
                                <i class="fas fa-check-circle text-xs"></i>
                                <span>Qté Conforme</span>
                              </div>
                            </th>
                            <th class="px-4 py-3 text-left font-medium bg-red-100 text-red-800 border-r border-gray-300 min-w-[80px]">
                              <div class="flex items-center gap-1">
                                <i class="fas fa-times-circle text-xs"></i>
                                <span>Rebuts</span>
                              </div>
                            </th>
                            <th class="px-4 py-3 text-left font-medium bg-orange-100 text-orange-800 border-r border-gray-300 min-w-[100px]">
                              <div class="flex items-center gap-1">
                                <i class="fas fa-pause-circle text-xs"></i>
                                <span>Arrêts (min)</span>
                              </div>
                            </th>
                            <th class="px-4 py-3 text-left font-medium bg-yellow-100 text-yellow-800 border-r border-gray-300 min-w-[80px]">
                              <div class="flex items-center gap-1">
                                <i class="fas fa-target text-xs"></i>
                                <span>Objectif</span>
                              </div>
                            </th>
                            <th class="px-4 py-3 text-left font-medium bg-blue-100 text-blue-800 border-r border-gray-300 min-w-[150px]">
                              <div class="flex items-center gap-1">
                                <i class="fas fa-comment text-xs"></i>
                                <span>Commentaires</span>
                              </div>
                            </th>
                            <th class="px-4 py-3 text-left font-medium bg-gray-100 text-gray-800 min-w-[120px]">
                              <div class="flex items-center gap-1">
                                <i class="fas fa-wrench text-xs"></i>
                                <span>Actions</span>
                              </div>
                            </th>
                          </tr>
                        </thead>
                        <tbody id="productionTableBody">
                          {/* Le contenu sera chargé dynamiquement */}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* STATISTIQUES EN BAS */}
                  <div class="p-4 bg-gradient-to-r from-slate-50 to-slate-100 border-t border-slate-200">
                    <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div class="bg-white p-4 rounded-lg shadow-sm border border-slate-200 text-center">
                        <div class="text-2xl font-bold text-blue-600" id="tableStatProducts">0</div>
                        <div class="text-sm text-slate-600 font-medium">Produits Total</div>
                      </div>
                      <div class="bg-white p-4 rounded-lg shadow-sm border border-slate-200 text-center">
                        <div class="text-2xl font-bold text-green-600" id="tableStatConformes">0</div>
                        <div class="text-sm text-slate-600 font-medium">Conformes</div>
                      </div>
                      <div class="bg-white p-4 rounded-lg shadow-sm border border-slate-200 text-center">
                        <div class="text-2xl font-bold text-red-600" id="tableStatRebuts">0</div>
                        <div class="text-sm text-slate-600 font-medium">Rebuts</div>
                      </div>
                      <div class="bg-white p-4 rounded-lg shadow-sm border border-slate-200 text-center">
                        <div class="text-2xl font-bold text-orange-600" id="tableStatDowntime">0</div>
                        <div class="text-sm text-slate-600 font-medium">Arrêts (min)</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* SECTION 3: COMPTEURS TRS/TRG STYLE MOTO */}
            <div class="p-6">
              <h3 class="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4 flex items-center gap-2">
                <i class="fas fa-tachometer-alt text-blue-500"></i>
                Indicateurs Performance Temps Réel
              </h3>
              
              <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* TRS - Taux de Rendement Synthétique */}
                <div class="bg-gradient-to-br from-blue-50 to-indigo-50 p-6 rounded-xl border border-blue-200 cursor-pointer hover:shadow-lg hover:border-blue-400 transition-all duration-200" 
                     onclick="window.showTRSCalculationModal && window.showTRSCalculationModal('TRS')" 
                     title="Cliquez pour voir la méthode de calcul TRS">
                  <div class="flex items-center justify-between mb-4">
                    <div>
                      <h4 class="text-lg font-bold text-gray-800">TRS</h4>
                      <p class="text-sm text-gray-600">Taux de Rendement Synthétique</p>
                    </div>
                    <div class="bg-blue-500 p-2 rounded-lg">
                      <i class="fas fa-chart-line text-white text-lg"></i>
                    </div>
                  </div>
                  
                  {/* Compteur TRS */}
                  <div class="relative w-32 h-32 mx-auto mb-4">
                    <div class="trs-gauge-container">
                      <svg class="trs-gauge" width="128" height="128" viewBox="0 0 128 128">
                        {/* Fond du compteur */}
                        <circle cx="64" cy="64" r="50" fill="none" stroke="#e5e7eb" stroke-width="8" />
                        {/* Arc de progression */}
                        <circle cx="64" cy="64" r="50" fill="none" stroke="#3b82f6" stroke-width="8" 
                                stroke-linecap="round" stroke-dasharray="314" stroke-dashoffset="314" 
                                transform="rotate(-90 64 64)" class="trs-progress" />
                        {/* Aiguille */}
                        <line x1="64" y1="64" x2="64" y2="20" stroke="#1f2937" stroke-width="2" 
                              stroke-linecap="round" class="trs-needle" transform-origin="64 64" />
                        {/* Centre */}
                        <circle cx="64" cy="64" r="4" fill="#1f2937" />
                      </svg>
                      {/* Graduations */}
                      <div class="gauge-labels">
                        <span class="gauge-label-0">0</span>
                        <span class="gauge-label-50">50</span>
                        <span class="gauge-label-100">100</span>
                      </div>
                    </div>
                  </div>
                  
                  <div class="text-center">
                    <div class="text-2xl font-bold text-blue-600" id="trsValue">0.0%</div>
                    <div class="text-xs text-gray-500 mt-1">Disponibilité × Performance × Qualité</div>
                    <div class="text-xs text-blue-500 mt-2 flex items-center justify-center gap-1">
                      <i class="fas fa-info-circle"></i>
                      <span>Cliquez pour voir le détail</span>
                    </div>
                  </div>
                </div>

                {/* TRG - Taux de Rendement Global */}
                <div class="bg-gradient-to-br from-emerald-50 to-green-50 p-6 rounded-xl border border-emerald-200 cursor-pointer hover:shadow-lg hover:border-emerald-400 transition-all duration-200" 
                     onclick="window.showTRSCalculationModal && window.showTRSCalculationModal('TRG')" 
                     title="Cliquez pour voir la méthode de calcul TRG">
                  <div class="flex items-center justify-between mb-4">
                    <div>
                      <h4 class="text-lg font-bold text-gray-800">TRG</h4>
                      <p class="text-sm text-gray-600">Taux de Rendement Global</p>
                    </div>
                    <div class="bg-emerald-500 p-2 rounded-lg">
                      <i class="fas fa-globe text-white text-lg"></i>
                    </div>
                  </div>
                  
                  {/* Compteur TRG */}
                  <div class="relative w-32 h-32 mx-auto mb-4">
                    <div class="trg-gauge-container">
                      <svg class="trg-gauge" width="128" height="128" viewBox="0 0 128 128">
                        {/* Fond du compteur */}
                        <circle cx="64" cy="64" r="50" fill="none" stroke="#e5e7eb" stroke-width="8" />
                        {/* Arc de progression */}
                        <circle cx="64" cy="64" r="50" fill="none" stroke="#10b981" stroke-width="8" 
                                stroke-linecap="round" stroke-dasharray="314" stroke-dashoffset="314" 
                                transform="rotate(-90 64 64)" class="trg-progress" />
                        {/* Aiguille */}
                        <line x1="64" y1="64" x2="64" y2="20" stroke="#1f2937" stroke-width="2" 
                              stroke-linecap="round" class="trg-needle" transform-origin="64 64" />
                        {/* Centre */}
                        <circle cx="64" cy="64" r="4" fill="#1f2937" />
                      </svg>
                      {/* Graduations */}
                      <div class="gauge-labels">
                        <span class="gauge-label-0">0</span>
                        <span class="gauge-label-50">50</span>
                        <span class="gauge-label-100">100</span>
                      </div>
                    </div>
                  </div>
                  
                  <div class="text-center">
                    <div class="text-2xl font-bold text-emerald-600" id="trgValue">0.0%</div>
                    <div class="text-xs text-gray-500 mt-1">Performance globale incluant changements</div>
                    <div class="text-xs text-emerald-500 mt-2 flex items-center justify-center gap-1">
                      <i class="fas fa-info-circle"></i>
                      <span>Cliquez pour voir le détail</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Détail des calculs */}
              <div class="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div class="bg-white p-4 rounded-lg shadow-sm border">
                  <div class="flex items-center gap-2 mb-2">
                    <i class="fas fa-clock text-blue-500"></i>
                    <span class="font-semibold text-gray-700">Disponibilité</span>
                  </div>
                  <div class="text-xl font-bold text-blue-600" id="availabilityValue">0.0%</div>
                  <div class="text-xs text-gray-500">Temps utile / Temps ouverture</div>
                </div>
                
                <div class="bg-white p-4 rounded-lg shadow-sm border">
                  <div class="flex items-center gap-2 mb-2">
                    <i class="fas fa-rocket text-orange-500"></i>
                    <span class="font-semibold text-gray-700">Performance</span>
                  </div>
                  <div class="text-xl font-bold text-orange-600" id="performanceValue">0.0%</div>
                  <div class="text-xs text-gray-500">Production réelle / Production théorique</div>
                </div>
                
                <div class="bg-white p-4 rounded-lg shadow-sm border">
                  <div class="flex items-center gap-2 mb-2">
                    <i class="fas fa-shield-alt text-green-500"></i>
                    <span class="font-semibold text-gray-700">Qualité</span>
                  </div>
                  <div class="text-xl font-bold text-green-600" id="qualityValue">0.0%</div>
                  <div class="text-xs text-gray-500">Production conforme / Production totale</div>
                </div>
              </div>
              
              {/* Actions Système - Version compacte */}
              <div class="mt-6 flex flex-wrap gap-3 justify-center">
                {/* 🔔 v2.9.13: Boutons Reset, Test Alerte, Réglages Alerte déplacés vers section ACTIONS PRINCIPALES */}
                <button id="resetColonnesBtn" class="hidden bg-blue-500 hover:bg-blue-600 text-white px-3 py-2 rounded-lg text-sm flex items-center gap-2" title="Réinitialiser la largeur des colonnes">
                  <i class="fas fa-arrows-alt-h"></i>
                  <span>Reset Colonnes</span>
                </button>
                <button id="largeursBtn" class="hidden bg-gray-500 hover:bg-gray-600 text-white px-3 py-2 rounded-lg text-sm flex items-center gap-2" title="Afficher les largeurs des colonnes">
                  <i class="fas fa-ruler-horizontal"></i>
                  <span>Largeurs</span>
                </button>
              </div>
            </div>
          </div>

          {/* INDICATEURS CLÉS MODERNES */}
          <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
            <div class="group bg-gradient-to-br from-blue-500 to-blue-600 text-white p-6 rounded-2xl shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-105">
              <div class="flex items-center justify-between">
                <div>
                  <p class="text-blue-100 text-sm font-medium uppercase tracking-wide">Production Totale</p>
                  <p class="text-3xl font-bold mt-2" id="totalProduction">0</p>
                  <div class="flex items-center mt-2 text-blue-200">
                    <i class="fas fa-trending-up mr-1 text-xs"></i>
                    <span class="text-xs">unités</span>
                  </div>
                </div>
                <div class="bg-white/20 p-4 rounded-xl backdrop-blur-sm">
                  <i class="fas fa-boxes text-2xl"></i>
                </div>
              </div>
            </div>

            <div class="group bg-gradient-to-br from-emerald-500 to-green-600 text-white p-6 rounded-2xl shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-105">
              <div class="flex items-center justify-between">
                <div>
                  <p class="text-green-100 text-sm font-medium uppercase tracking-wide">Conformité</p>
                  <p class="text-3xl font-bold mt-2" id="conformityRate">0.0%</p>
                  <div class="flex items-center mt-2 text-green-200">
                    <i class="fas fa-check-circle mr-1 text-xs"></i>
                    <span class="text-xs">qualité</span>
                  </div>
                </div>
                <div class="bg-white/20 p-4 rounded-xl backdrop-blur-sm">
                  <i class="fas fa-shield-alt text-2xl"></i>
                </div>
              </div>
            </div>

            <div class="group bg-gradient-to-br from-orange-500 to-red-600 text-white p-6 rounded-2xl shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-105">
              <div class="flex items-center justify-between">
                <div>
                  <p class="text-orange-100 text-sm font-medium uppercase tracking-wide">Temps d'Arrêt Total</p>
                  <p class="text-3xl font-bold mt-2" id="totalDowntime">0</p>
                  <div class="flex items-center mt-2 text-orange-200">
                    <i class="fas fa-pause-circle mr-1 text-xs"></i>
                    <span class="text-xs">minutes d'arrêt</span>
                  </div>
                </div>
                <div class="bg-white/20 p-4 rounded-xl backdrop-blur-sm">
                  <i class="fas fa-clock text-2xl"></i>
                </div>
              </div>
            </div>

            <div class="group bg-gradient-to-br from-purple-500 to-violet-600 text-white p-6 rounded-2xl shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-105">
              <div class="flex items-center justify-between">
                <div>
                  <p class="text-purple-100 text-sm font-medium uppercase tracking-wide">Efficacité</p>
                  <p class="text-3xl font-bold mt-2" id="efficiency">0.0%</p>
                  <div class="flex items-center mt-2 text-purple-200">
                    <i class="fas fa-rocket mr-1 text-xs"></i>
                    <span class="text-xs">performance</span>
                  </div>
                </div>
                <div class="bg-white/20 p-4 rounded-xl backdrop-blur-sm">
                  <i class="fas fa-tachometer-alt text-2xl"></i>
                </div>
              </div>
            </div>
            

          </div>





          {/* GRAPHIQUE DE PRODUCTION - PLEINE LARGEUR */}
          <div id="chartSection" class="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 overflow-hidden">
            <div class="bg-gradient-to-r from-emerald-500 to-green-600 p-6 text-white">
              <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div class="flex items-center space-x-4">
                  <div class="bg-white/20 p-3 rounded-xl flex-shrink-0">
                    <i class="fas fa-chart-line text-2xl"></i>
                  </div>
                  <div class="min-w-0">
                    <h3 class="text-xl lg:text-2xl font-bold">Évolution Production + TRS/TRG</h3>
                    <p class="text-green-100 text-sm mt-1">Production, Arrêts, TRS et TRG synchronisés en temps réel</p>
                  </div>
                </div>
<div class="flex items-center gap-3 flex-shrink-0">
                  <div class="flex items-center gap-2 bg-white/10 px-3 py-2 rounded-lg whitespace-nowrap" title="Mise à jour automatique lors des saisies">
                    <div class="w-3 h-3 bg-blue-400 rounded-full flex-shrink-0"></div>
                    <span class="font-medium text-sm">Mise à jour auto</span>
                  </div>
                  <button id="expandChartBtn" class="flex items-center gap-2 bg-white/10 hover:bg-white/20 px-3 py-2 rounded-lg whitespace-nowrap cursor-pointer transition-all">
                    <i class="fas fa-expand-arrows-alt text-sm flex-shrink-0"></i>
                    <span class="text-sm">Plein Écran</span>
                  </button>
                  <button id="detachChartBtn" class="flex items-center gap-2 bg-blue-500/20 hover:bg-blue-500/30 px-3 py-2 rounded-lg whitespace-nowrap cursor-pointer transition-all">
                    <i class="fas fa-external-link-alt text-sm flex-shrink-0"></i>
                    <span class="text-sm">Détacher</span>
                  </button>
                </div>
              </div>
            </div>
            
            {/* CONTRÔLES D'AFFICHAGE DES COURBES */}
            <div class="px-8 py-4 bg-white/5 border-y border-white/10">
              <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                
                {/* LÉGENDE DES COURBES */}
                <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
                  <label class="flex items-center gap-2 cursor-pointer hover:bg-white/10 px-2 py-1 rounded">
                    <input type="checkbox" id="showProduction" class="chart-toggle" data-dataset="0" checked />
                    <div class="w-3 h-0.5 bg-blue-500 rounded"></div>
                    <span class="text-white/90">Production</span>
                  </label>
                  <label class="flex items-center gap-2 cursor-pointer hover:bg-white/10 px-2 py-1 rounded">
                    <input type="checkbox" id="showCompliant" class="chart-toggle" data-dataset="1" checked />
                    <div class="w-3 h-0.5 bg-green-500 rounded"></div>
                    <span class="text-white/90">Conforme</span>
                  </label>
                  <label class="flex items-center gap-2 cursor-pointer hover:bg-white/10 px-2 py-1 rounded">
                    <input type="checkbox" id="showObjective" class="chart-toggle" data-dataset="2" checked />
                    <div class="w-3 h-0.5 bg-gray-400 border-dashed border rounded"></div>
                    <span class="text-white/90">Objectif</span>
                  </label>
                  <label class="flex items-center gap-2 cursor-pointer hover:bg-white/10 px-2 py-1 rounded">
                    <input type="checkbox" id="showDowntime" class="chart-toggle" data-dataset="3" checked />
                    <div class="w-3 h-0.5 bg-orange-500 rounded"></div>
                    <span class="text-white/90">🟠 Arrêts</span>
                  </label>
                  <label class="flex items-center gap-2 cursor-pointer hover:bg-white/10 px-2 py-1 rounded">
                    <input type="checkbox" id="showTRS" class="chart-toggle" data-dataset="4" checked />
                    <div class="w-3 h-0.5 bg-purple-500 rounded"></div>
                    <span class="text-white/90">TRS</span>
                  </label>
                  <label class="flex items-center gap-2 cursor-pointer hover:bg-white/10 px-2 py-1 rounded">
                    <input type="checkbox" id="showTRG" class="chart-toggle" data-dataset="5" />
                    <div class="w-3 h-0.5 bg-pink-500 border-dashed border rounded"></div>
                    <span class="text-white/90">TRG</span>
                  </label>
                </div>
                
                {/* BOUTONS DE CONTRÔLE RAPIDE */}
                <div class="flex items-center gap-2 text-xs">
                  <button id="showAll" class="bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded transition-colors">
                    <i class="fas fa-eye mr-1"></i>
                    Tout Afficher
                  </button>
                  <button id="hideAll" class="bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded transition-colors">
                    <i class="fas fa-eye-slash mr-1"></i>
                    Tout Masquer
                  </button>
                  <button id="productionOnly" class="bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded transition-colors">
                    <i class="fas fa-industry mr-1"></i>
                    Production Seule
                  </button>
                  <button id="trsOnly" class="bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded transition-colors">
                    <i class="fas fa-tachometer-alt mr-1"></i>
                    TRS/TRG Seuls
                  </button>
                  <button id="debugRefresh" class="bg-red-500/20 hover:bg-red-500/40 px-3 py-1.5 rounded transition-colors text-red-200">
                    <i class="fas fa-sync-alt mr-1"></i>
                    🔍 DEBUG
                  </button>
                </div>
                
              </div>
            </div>
            
            <div class="p-8">
              <div id="chartContainer" class="relative h-96 overflow-hidden">
                <canvas id="productionChart" class="absolute inset-0 w-full h-full"></canvas>
                
                {/* INDICATEUR DE DÉBOGAGE */}
                <div id="chartDebugInfo" class="absolute top-2 right-2 bg-black/80 text-white text-xs p-2 rounded hidden">
                  <div>Données: <span id="debugDataCount">0</span> points</div>
                  <div>Dernière MAJ: <span id="debugLastUpdate">-</span></div>
                </div>
              </div>
            </div>
          </div>

          {/* SECTION ANALYSES SECONDAIRES */}
          <div class="grid grid-cols-1 gap-8">
            {/* ALERTES ET ACTIONS */}
            <div class="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 overflow-hidden">
              <div class="bg-gradient-to-r from-blue-500 to-indigo-600 p-4 text-white">
                <div class="flex items-center space-x-3">
                  <div class="bg-white/20 p-2 rounded-lg">
                    <i class="fas fa-bell text-lg"></i>
                  </div>
                  <div>
                    <h3 class="text-lg font-bold">Alertes Prioritaires</h3>
                    <p class="text-blue-100 text-sm">Notifications prioritaires</p>
                  </div>
                </div>
              </div>
              <div class="p-6">
                {/* 🔥 v9.3.32: Conteneur VIDE - rempli par updatePriorityAlerts() */}
                <div id="priorityAlertsContainer" class="space-y-4">
                  <div class="flex items-center space-x-3 p-3 bg-blue-50 rounded-lg border-l-4 border-blue-400">
                    <i class="fas fa-spinner fa-spin text-blue-500"></i>
                    <span class="text-blue-800 font-medium">Chargement des alertes...</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          </div>
        </main>

        {/* Modal de modification */}
        <div id="editModal" class="fixed inset-0 bg-black bg-opacity-50 hidden z-50">
          <div class="flex items-center justify-center min-h-screen p-4">
            <div class="bg-white rounded-lg max-w-md w-full p-6">
              <h3 class="text-lg font-semibold mb-4">Modifier les Données</h3>
              <form id="editForm">
                <div class="mb-4">
                  <label class="block text-sm font-medium mb-2">Quantité Produite</label>
                  <input type="number" id="editQuantityProduced" class="w-full border rounded px-3 py-2" min="0" />
                </div>
                <div class="mb-4">
                  <label class="block text-sm font-medium mb-2">Quantité Conforme</label>
                  <input type="number" id="editQuantityCompliant" class="w-full border rounded px-3 py-2" min="0" />
                </div>
                <div class="mb-4">
                  <label class="block text-sm font-medium mb-2">Commentaire</label>
                  <textarea id="editComment" class="w-full border rounded px-3 py-2" rows={3}></textarea>
                </div>
                <div class="flex gap-2 justify-end">
                  <button type="button" id="cancelEdit" class="px-4 py-2 text-gray-600 border rounded hover:bg-gray-50">
                    Annuler
                  </button>
                  <button type="submit" class="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600">
                    Sauvegarder
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>

{/* ========================================
            MODAL PLEIN ÉCRAN GRAPHIQUE
            ======================================== */}
        
        <div id="chartFullscreenModal" class="fixed inset-0 bg-gray-900 hidden z-[10100]">
          <div class="h-full flex flex-col">
            {/* Header */}
            <div class="bg-gradient-to-r from-blue-600 to-indigo-700 text-white p-4 flex items-center justify-between">
              <div class="flex items-center gap-4">
                <i class="fas fa-chart-line text-2xl"></i>
                <div>
                  <h2 class="text-2xl font-bold">Évolution Production + TRS/TRG</h2>
                  <p class="text-blue-100 text-sm">Vue plein écran - Temps réel</p>
                </div>
              </div>
              <button id="closeFullscreenBtn" class="bg-white/20 hover:bg-white/30 px-4 py-2 rounded-lg transition-all">
                <i class="fas fa-times mr-2"></i>
                Fermer
              </button>
            </div>
            
            {/* Contrôles */}
            <div class="bg-gray-800 px-6 py-3">
              <div class="flex items-center justify-between gap-4">
                <div class="grid grid-cols-6 gap-3 text-xs text-white">
                  <label class="flex items-center gap-2 cursor-pointer hover:bg-white/10 px-2 py-1 rounded">
                    <input type="checkbox" class="chart-toggle-fullscreen" data-dataset="0" checked />
                    <div class="w-3 h-0.5 bg-blue-500 rounded"></div>
                    <span>Production</span>
                  </label>
                  <label class="flex items-center gap-2 cursor-pointer hover:bg-white/10 px-2 py-1 rounded">
                    <input type="checkbox" class="chart-toggle-fullscreen" data-dataset="1" checked />
                    <div class="w-3 h-0.5 bg-green-500 rounded"></div>
                    <span>Conforme</span>
                  </label>
                  <label class="flex items-center gap-2 cursor-pointer hover:bg-white/10 px-2 py-1 rounded">
                    <input type="checkbox" class="chart-toggle-fullscreen" data-dataset="2" checked />
                    <div class="w-3 h-0.5 bg-gray-400 rounded"></div>
                    <span>Objectif</span>
                  </label>
                  <label class="flex items-center gap-2 cursor-pointer hover:bg-white/10 px-2 py-1 rounded">
                    <input type="checkbox" class="chart-toggle-fullscreen" data-dataset="3" checked />
                    <div class="w-3 h-0.5 bg-orange-500 rounded"></div>
                    <span>Arrêts</span>
                  </label>
                  <label class="flex items-center gap-2 cursor-pointer hover:bg-white/10 px-2 py-1 rounded">
                    <input type="checkbox" class="chart-toggle-fullscreen" data-dataset="4" checked />
                    <div class="w-3 h-0.5 bg-purple-500 rounded"></div>
                    <span>TRS</span>
                  </label>
                  <label class="flex items-center gap-2 cursor-pointer hover:bg-white/10 px-2 py-1 rounded">
                    <input type="checkbox" class="chart-toggle-fullscreen" data-dataset="5" />
                    <div class="w-3 h-0.5 bg-pink-500 rounded"></div>
                    <span>TRG</span>
                  </label>
                </div>
                
                <div class="flex items-center gap-2">
                  <div class="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded">
                    <div class="w-2 h-2 bg-green-300 rounded-full animate-pulse"></div>
                    <span class="text-white text-xs">Synchronisé</span>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Canvas */}
            <div class="flex-1 p-6 bg-gray-900 min-h-0">
              <div class="h-full relative min-h-[600px]">
                <canvas id="productionChartFullscreen" class="w-full h-full"></canvas>
              </div>
            </div>
          </div>
        </div>
        
        {/* ========================================
            SYSTÈME DE JUSTIFICATION UNIFIÉ
            ======================================== */}
        
        {/* MODALES JUSTIFICATION ARRÊTS MULTIPLES - SYSTÈME UNIQUE */}
        
        {/* Modal Principale - Liste des Justifications Multiples */}
        <div id="multiDowntimeJustificationModal" class="fixed inset-0 bg-black bg-opacity-50 hidden z-50 flex items-center justify-center p-4">
          <div class="bg-white rounded-lg w-full max-w-3xl max-h-[90vh] flex flex-col">
              <div class="p-6 border-b bg-gradient-to-r from-orange-500 to-red-500 text-white">
                <h3 id="multiDowntimeModalTitle" class="text-xl font-semibold">
                  <i class="fas fa-tools mr-2"></i>
                  Justifications Multiples d'Arrêt
                </h3>
                <p class="text-sm mt-1 opacity-90">Ajoutez plusieurs causes avec durée pour chaque problème</p>
              </div>
              
              {/* Section Résumé des Totaux */}
              <div class="p-6 bg-gradient-to-r from-gray-50 to-gray-100 border-b grid grid-cols-3 gap-4">
                <div class="bg-white p-4 rounded-lg shadow-sm border border-gray-200 text-center">
                  <div class="text-sm text-gray-600 mb-1">Total à justifier</div>
                  <div id="multiDowntimeTotalDuration" class="text-3xl font-bold text-gray-800">0 min</div>
                </div>
                <div class="bg-white p-4 rounded-lg shadow-sm border border-gray-200 text-center">
                  <div class="text-sm text-gray-600 mb-1">Justifié</div>
                  <div id="multiDowntimeJustifiedDuration" class="text-3xl font-bold text-blue-600">0 min</div>
                </div>
                <div class="bg-white p-4 rounded-lg shadow-sm border border-gray-200 text-center">
                  <div class="text-sm text-gray-600 mb-1">Restant</div>
                  <div id="multiDowntimeRemainingDuration" class="text-3xl font-bold text-orange-600">0 min</div>
                </div>
              </div>
              
              {/* Liste des Justifications */}
              <div class="flex-1 overflow-y-auto p-6">
                <div id="justificationsList" class="space-y-3">
                  <div class="text-center text-gray-500 py-8">
                    <i class="fas fa-clipboard-list text-4xl mb-2"></i>
                    <p>Aucune justification ajoutée</p>
                    <p class="text-sm">Cliquez sur "Ajouter une cause" pour commencer</p>
                  </div>
                </div>
              </div>
              
              {/* Actions */}
              <div class="p-6 border-t bg-gray-50 flex gap-3">
                <button id="addDowntimeCauseBtn" class="flex-1 bg-blue-500 hover:bg-blue-600 text-white px-4 py-3 rounded-lg font-medium flex items-center justify-center gap-2 transition-all">
                  <i class="fas fa-plus"></i>
                  Ajouter une cause
                </button>
                <button id="validateMultiDowntimeBtn" type="button" class="flex-1 bg-green-500 hover:bg-green-600 text-white px-4 py-3 rounded-lg font-medium flex items-center justify-center gap-2 transition-all">
                  <i class="fas fa-check"></i>
                  Valider les justifications
                </button>
                <button id="closeMultiDowntimeBtn" class="bg-gray-500 hover:bg-gray-600 text-white px-4 py-3 rounded-lg font-medium transition-all">
                  <i class="fas fa-times"></i>
                </button>
              </div>
            </div>
        </div>

        {/* Modal Ajout Cause - Sélection Catégorie Équipement */}
        <div id="addCauseModal" class="fixed inset-0 bg-black bg-opacity-50 hidden z-[60] flex items-center justify-center p-4 pointer-events-none">
          <div class="pointer-events-none">
            <div class="bg-white rounded-lg w-full max-w-4xl max-h-[85vh] overflow-y-auto pointer-events-auto">
              <div class="p-4 border-b bg-gradient-to-r from-purple-600 to-indigo-600 text-white flex items-center justify-between sticky top-0 z-10">
                <div>
                  <h3 class="text-lg font-semibold">
                    <i class="fas fa-industry mr-2"></i>
                    Sélectionnez la catégorie d'équipement
                  </h3>
                  <p class="text-sm opacity-90 mt-1">🔴 Arrêts Non Planifiés (Impact TRS ✓) | 🟢 Arrêts Planifiés (Impact TRS ✗)</p>
                </div>
                <button id="closeAddCauseModalBtn" class="text-white hover:text-gray-200 text-xl">
                  <i class="fas fa-times"></i>
                </button>
              </div>
              
              <div id="equipmentCategoriesGrid" class="p-6">
                {/* 🎯 v4.0.117 Phase 3: Sera rempli avec 2 sections colorées (NON PLANIFIÉS rouge + PLANIFIÉS vert) */}
              </div>
            </div>
          </div>
        </div>

        {/* Modal Sélection Cause Spécifique */}
        <div id="selectCauseModal" class="fixed inset-0 bg-black bg-opacity-50 hidden z-[70] flex items-center justify-center p-4 pointer-events-none">
          <div class="bg-white rounded-lg w-full max-w-2xl max-h-[85vh] flex flex-col relative pointer-events-auto">
            {/* Header */}
            <div class="p-4 border-b bg-gradient-to-r from-purple-500 to-pink-500 text-white flex items-center justify-between rounded-t-lg shrink-0">
              <div>
                <h3 class="text-lg font-semibold">
                  <i class="fas fa-exclamation-circle mr-2"></i>
                  Causes d'arrêt
                </h3>
                <p class="text-sm opacity-90 mt-1">
                  Équipement : <span id="selectCauseEquipmentName" class="font-semibold"></span>
                </p>
              </div>
              <button id="closeSelectCauseModalBtn" class="text-white hover:text-gray-200 text-2xl focus:outline-none z-50 -mt-1">
                <i class="fas fa-times"></i>
              </button>
            </div>
            
            {/* Liste des causes - zone scrollable */}
            <div class="flex-1 overflow-y-auto p-4 bg-gray-50">
              <div id="causesList" class="space-y-2">
                {/* Sera rempli dynamiquement via JavaScript */}
              </div>
            </div>
            
            {/* Footer avec bouton retour */}
            <div class="p-3 border-t bg-white rounded-b-lg shrink-0">
              <button id="backToEquipmentBtn" 
                      class="w-full bg-gray-500 hover:bg-gray-600 text-white py-2.5 px-4 rounded-lg flex items-center justify-center gap-2 font-medium transition-all text-sm">
                <i class="fas fa-arrow-left"></i>
                Retour à la sélection d'équipement
              </button>
            </div>
          </div>
        </div>

        {/* Modal Saisie Durée */}
        <div id="durationInputModal" class="fixed inset-0 bg-black bg-opacity-50 hidden z-[80] flex items-center justify-center p-4 pointer-events-none">
          <div class="pointer-events-none">
            <div class="bg-white rounded-lg w-full max-w-md pointer-events-auto">
              <div class="p-6 border-b bg-gradient-to-r from-green-500 to-emerald-500 text-white">
                <h3 class="text-lg font-semibold">
                  <i class="fas fa-clock mr-2"></i>
                  Durée de l'arrêt
                </h3>
                <p class="text-sm opacity-90 mt-1">Indiquez la durée en minutes pour cette cause</p>
              </div>
              
              <div class="p-6">
                <div class="mb-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <div class="text-sm text-gray-600 mb-1">Équipement</div>
                  <div id="durationEquipmentName" class="font-semibold text-gray-800"></div>
                  <div class="text-sm text-gray-600 mt-2 mb-1">Cause</div>
                  <div id="durationCauseName" class="font-semibold text-gray-800"></div>
                </div>
                
                <div class="mb-6">
                  <label class="block text-sm font-medium text-gray-700 mb-2">
                    Durée (minutes) <span class="text-red-500">*</span>
                  </label>
                  <input type="number" 
                         id="durationInput" 
                         class="w-full border border-gray-300 rounded-lg px-4 py-3 text-lg font-semibold focus:outline-none focus:ring-2 focus:ring-green-500" 
                         min="1" 
                         step="1"
                         placeholder="Ex: 15, 30, 45, 60..." />
                  <p class="text-xs text-gray-500 mt-1">
                    <i class="fas fa-info-circle mr-1"></i>
                    Durée restante à justifier : <span id="remainingToJustify" class="font-semibold text-orange-600">0 min</span>
                  </p>
                </div>
                
                <div class="flex gap-3">
                  <button id="cancelDurationBtn" 
                          class="flex-1 bg-gray-500 hover:bg-gray-600 text-white px-4 py-3 rounded-lg font-medium transition-all">
                    <i class="fas fa-times mr-2"></i>
                    Annuler
                  </button>
                  <button id="confirmDurationBtn" 
                          class="flex-1 bg-green-500 hover:bg-green-600 text-white px-4 py-3 rounded-lg font-medium transition-all">
                    <i class="fas fa-check mr-2"></i>
                    Confirmer
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* DIAGNOSTIC IA HYBRIDE - RAPIDE + DIALOGUE INTELLIGENT */}
        <div id="smartDiagnosticModal" class="fixed inset-0 bg-black bg-opacity-50 hidden z-50">
          <div class="flex items-center justify-center min-h-screen p-4">
            <div class="bg-white rounded-lg max-w-2xl w-full max-h-[85vh] flex flex-col">
              {/* En-tête dynamique */}
              <div id="diagnosticHeader" class="p-4 border-b bg-gradient-to-r from-blue-500 to-purple-500 text-white">
                <div class="flex items-center justify-between">
                  <h3 class="text-lg font-semibold flex items-center gap-2">
                    <i class="fas fa-robot"></i>
                    <span id="diagnosticTitle">Assistant IA Expert Cosmétique</span>
                  </h3>
                  <button id="closeDiagnosticModal" class="text-white hover:text-gray-200 p-1">
                    <i class="fas fa-times"></i>
                  </button>
                </div>
                <p class="text-sm mt-1 opacity-90" id="diagnosticSubtitle">Production • BPF • Qualité • Formation</p>
              </div>
              
              {/* Zone principale adaptative */}
              <div class="flex-1 overflow-hidden">
                
                {/* MODE 1: Diagnostic Rapide */}
                <div id="quickMode" class="hidden p-6 h-full">
                  <div id="quickDiagnosticContent">
                    {/* Solutions instantanées */}
                  </div>
                  
                  {/* Actions rapides */}
                  <div class="flex gap-3 mt-6">
                    <button id="solutionAppliedBtn" 
                            class="flex-1 bg-green-500 text-white py-3 px-4 rounded-lg hover:bg-green-600 font-semibold">
                      <i class="fas fa-check mr-2"></i>
                      Problème Résolu
                    </button>
                    <button id="needMoreInfoBtn" 
                            class="flex-1 bg-blue-500 text-white py-3 px-4 rounded-lg hover:bg-blue-600 font-semibold">
                      <i class="fas fa-comments mr-2"></i>
                      Expliquer le Problème
                    </button>
                  </div>
                </div>

                {/* MODE 2: Dialogue Intelligent */}
                <div id="chatMode" class="h-full flex flex-col">
                  {/* Zone de conversation */}
                  <div class="flex-1 p-4 overflow-y-auto bg-gray-50" id="chatMessages">
                    <div class="space-y-3" id="chatMessagesList">
                      {/* Messages de dialogue */}
                    </div>
                  </div>
                  
                  {/* Zone de saisie optimisée */}
                  <div class="p-4 border-t bg-white">
                    <div class="flex gap-2">
                      <input type="text" 
                             id="chatInput" 
                             class="flex-1 border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500" 
                             placeholder="Décrivez ce qui se passe exactement..."
                             maxlength={200} />
                      <button id="sendChatMessage" 
                              class="bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600">
                        <i class="fas fa-paper-plane"></i>
                      </button>
                    </div>
                    
                    {/* Boutons de réponse rapide */}
                    <div id="quickAnswers" class="flex gap-2 mt-2 flex-wrap">
                      {/* Boutons générés dynamiquement selon le contexte */}
                    </div>
                    
                    <div class="flex justify-between items-center mt-2">
                      <button id="backToQuickMode" class="text-sm text-blue-600 hover:text-blue-800">
                        ← Retour diagnostic rapide
                      </button>
                      <span class="text-xs text-gray-500">
                        <span id="chatCharCount">0</span>/200
                      </span>
                    </div>
                  </div>
                </div>
                
              </div>
              
              {/* Zone d'aide d'urgence (toujours disponible) */}
              <div id="emergencyHelp" class="hidden p-4 bg-red-50 border-t border-red-200">
                <h4 class="font-semibold text-red-800 mb-2">
                  🚨 Contacts d'Urgence
                </h4>
                <div class="grid grid-cols-3 gap-2">
                  <button class="p-2 bg-white border border-red-300 rounded text-sm hover:bg-red-50">
                    📞 Maintenance<br/>Poste 2345
                  </button>
                  <button class="p-2 bg-white border border-red-300 rounded text-sm hover:bg-red-50">
                    👨‍🔧 Production<br/>Poste 1234
                  </button>
                  <button class="p-2 bg-white border border-red-300 rounded text-sm hover:bg-red-50">
                    🚨 Urgence<br/>Poste 9999
                  </button>
                </div>
              </div>
              
            </div>
          </div>
        </div>



        {/* Modals supprimés - Tableau principal intégré */}

        {/* 🔥 v9.7.2: Modal Méthode de Calcul TRS/TRG */}
        <div id="trsCalculationModal" class="fixed inset-0 bg-black bg-opacity-50 hidden z-50 flex items-center justify-center p-4">
          <div class="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl">
            {/* Header */}
            <div id="trsModalHeader" class="p-6 border-b bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-t-2xl">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-3">
                  <div class="bg-white/20 p-3 rounded-xl">
                    <i class="fas fa-calculator text-2xl"></i>
                  </div>
                  <div>
                    <h3 id="trsModalTitle" class="text-2xl font-bold">Méthode de Calcul TRS</h3>
                    <p class="text-blue-100 text-sm mt-1">Norme AFNOR NF E60-182</p>
                  </div>
                </div>
                <button onclick="document.getElementById('trsCalculationModal').classList.add('hidden')" class="text-white hover:bg-white/20 p-2 rounded-lg transition-colors">
                  <i class="fas fa-times text-xl"></i>
                </button>
              </div>
            </div>
            
            {/* Body */}
            <div class="p-6 space-y-6">
              {/* Formule principale */}
              <div id="trsFormulaSection" class="bg-gradient-to-br from-blue-50 to-indigo-50 p-6 rounded-xl border border-blue-200">
                <h4 class="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                  <i class="fas fa-function text-blue-500"></i>
                  Formule de Calcul
                </h4>
                <div id="trsFormula" class="text-center py-4">
                  <div class="text-2xl font-mono font-bold text-blue-700 bg-white p-4 rounded-lg shadow-inner">
                    TRS = Disponibilité × Performance × Qualité
                  </div>
                </div>
              </div>
              
              {/* Valeurs actuelles */}
              <div class="bg-gray-50 p-6 rounded-xl border">
                <h4 class="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                  <i class="fas fa-chart-bar text-green-500"></i>
                  Valeurs Actuelles
                </h4>
                <div id="trsCurrentValues" class="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Rempli dynamiquement par JavaScript */}
                </div>
                <div id="trsResultCalculation" class="mt-4 p-4 bg-white rounded-lg border-2 border-dashed border-gray-300 text-center">
                  {/* Résultat du calcul */}
                </div>
              </div>
              
              {/* Composants détaillés */}
              <div class="space-y-4">
                <h4 class="text-lg font-bold text-gray-800 flex items-center gap-2">
                  <i class="fas fa-cubes text-purple-500"></i>
                  Détail des Composants
                </h4>
                
                {/* Disponibilité */}
                <div class="bg-white p-4 rounded-lg border-l-4 border-blue-500 shadow-sm">
                  <div class="flex items-center gap-2 mb-2">
                    <i class="fas fa-clock text-blue-500"></i>
                    <span class="font-semibold text-gray-800">Disponibilité</span>
                  </div>
                  <p class="text-sm text-gray-600 mb-2">Mesure le temps de fonctionnement réel par rapport au temps planifié.</p>
                  <div class="bg-gray-50 p-2 rounded font-mono text-sm" id="availabilityFormula">
                    Disponibilité = (Temps Requis - Arrêts) / Temps Requis × 100
                  </div>
                  <div class="mt-2 text-xs text-gray-500" id="availabilityNote">
                    <strong>TRS:</strong> Exclut les arrêts planifiés (Pause, Maintenance, Changement série)
                  </div>
                </div>
                
                {/* Performance */}
                <div class="bg-white p-4 rounded-lg border-l-4 border-yellow-500 shadow-sm">
                  <div class="flex items-center gap-2 mb-2">
                    <i class="fas fa-tachometer-alt text-yellow-500"></i>
                    <span class="font-semibold text-gray-800">Performance</span>
                  </div>
                  <p class="text-sm text-gray-600 mb-2">Mesure la cadence réelle par rapport à la cadence théorique.</p>
                  <div class="bg-gray-50 p-2 rounded font-mono text-sm">
                    Performance = (Quantité Produite / Objectif Théorique) × 100
                  </div>
                  <div class="mt-2 text-xs text-gray-500">
                    L'objectif théorique est calculé sur le temps de fonctionnement réel.
                  </div>
                </div>
                
                {/* Qualité */}
                <div class="bg-white p-4 rounded-lg border-l-4 border-green-500 shadow-sm">
                  <div class="flex items-center gap-2 mb-2">
                    <i class="fas fa-check-circle text-green-500"></i>
                    <span class="font-semibold text-gray-800">Qualité</span>
                  </div>
                  <p class="text-sm text-gray-600 mb-2">Mesure le ratio de produits conformes par rapport au total produit.</p>
                  <div class="bg-gray-50 p-2 rounded font-mono text-sm">
                    Qualité = (Quantité Conforme / Quantité Produite) × 100
                  </div>
                </div>
              </div>
              
              {/* Différence TRS vs TRG */}
              <div id="trsDifferenceSection" class="bg-gradient-to-r from-amber-50 to-orange-50 p-6 rounded-xl border border-amber-200">
                <h4 class="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                  <i class="fas fa-exchange-alt text-amber-500"></i>
                  Différence TRS vs TRG
                </h4>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div class="bg-white p-4 rounded-lg">
                    <div class="flex items-center gap-2 mb-2">
                      <div class="w-3 h-3 bg-blue-500 rounded-full"></div>
                      <span class="font-semibold">TRS</span>
                    </div>
                    <p class="text-sm text-gray-600">
                      <strong>Exclut</strong> les arrêts planifiés :<br/>
                      ✅ Pause opérateur<br/>
                      ✅ Maintenance préventive<br/>
                      ✅ Changement de série/format<br/>
                      ✅ Début/Fin de poste
                    </p>
                  </div>
                  <div class="bg-white p-4 rounded-lg">
                    <div class="flex items-center gap-2 mb-2">
                      <div class="w-3 h-3 bg-emerald-500 rounded-full"></div>
                      <span class="font-semibold">TRG</span>
                    </div>
                    <p class="text-sm text-gray-600">
                      <strong>Inclut TOUS</strong> les arrêts :<br/>
                      ⚠️ Arrêts planifiés<br/>
                      ⚠️ Arrêts non planifiés<br/>
                      ⚠️ Pannes machine<br/>
                      ⚠️ Micro-arrêts
                    </p>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Footer */}
            <div class="p-6 border-t bg-gray-50 rounded-b-2xl flex justify-between items-center">
              <div class="text-sm text-gray-500">
                <i class="fas fa-info-circle mr-1"></i>
                Calculs basés sur la norme AFNOR NF E60-182
              </div>
              <button onclick="document.getElementById('trsCalculationModal').classList.add('hidden')" 
                      class="bg-gray-500 hover:bg-gray-600 text-white px-6 py-2 rounded-lg font-medium transition-colors">
                Fermer
              </button>
            </div>
          </div>
        </div>

        {/* Modal Rapport AIC */}
        <div id="reportModal" class="fixed inset-0 bg-black bg-opacity-50 hidden z-50">
          <div class="flex items-center justify-center min-h-screen p-4">
            <div class="bg-white rounded-lg w-full max-w-4xl max-h-[90vh] overflow-y-auto flex flex-col">
              <div class="p-6 border-b bg-gradient-to-r from-purple-500 to-blue-500 text-white flex items-center justify-between">
                <h3 class="text-xl font-semibold flex items-center gap-2">
                  <i class="fas fa-file-pdf"></i>
                  Rapport AIC - Animation à Intervalle Court
                </h3>
                <button id="closeReportModal" class="text-white hover:text-gray-200 p-1">
                  <i class="fas fa-times"></i>
                </button>
              </div>
              
              <div class="p-6 flex-1">
                <div id="reportContent" class="space-y-6">
                  {/* Le contenu sera généré dynamiquement */}
                </div>
                
                <div class="flex gap-4 mt-6 pt-6 border-t">
                  <button id="downloadReportPDF" class="bg-red-500 hover:bg-red-600 text-white px-6 py-3 rounded-lg flex items-center gap-2 font-medium">
                    <i class="fas fa-download"></i>
                    Télécharger PDF
                  </button>
                  <button id="emailReport" class="bg-blue-500 hover:bg-blue-600 text-white px-6 py-3 rounded-lg flex items-center gap-2 font-medium" style="display: none">
                    <i class="fas fa-envelope"></i>
                    Envoyer par Email
                  </button>
                  <button id="printReport" class="bg-gray-500 hover:bg-gray-600 text-white px-6 py-3 rounded-lg flex items-center gap-2 font-medium" style="display: none">
                    <i class="fas fa-print"></i>
                    Imprimer
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 💡 Modal Amélioration Continue (AIC) */}
        <div id="ameliorationContinueModal" class="fixed inset-0 bg-black bg-opacity-50 hidden z-50">
          <div class="flex items-center justify-center min-h-screen p-4">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col transform transition-all animate-fadeIn">
              <div class="p-6 border-b bg-gradient-to-r from-teal-500 via-cyan-500 to-blue-500 text-white flex items-center justify-between shadow-lg">
                <div>
                  <h3 class="text-2xl font-bold flex items-center gap-3">
                    <i class="fas fa-lightbulb animate-pulse"></i>
                    Amélioration Continue
                  </h3>
                  <p class="text-sm opacity-90 mt-1">💡 Enregistrez et suivez vos propositions d'amélioration</p>
                </div>
                <button id="closeAmeliorationModal" class="text-white hover:text-gray-200 p-1">
                  <i class="fas fa-times text-2xl"></i>
                </button>
              </div>
              
              {/* Onglets */}
              <div class="border-b bg-gradient-to-r from-gray-50 to-gray-100">
                <div class="flex gap-2 px-6">
                  <button id="tabNewImprovement" class="px-6 py-3 font-semibold border-b-2 border-teal-500 text-teal-600 transition-all hover:bg-teal-50 rounded-t-lg">
                    <i class="fas fa-plus-circle mr-2"></i>
                    Nouvelle Amélioration
                  </button>
                  <button id="tabImprovementsList" class="px-6 py-3 font-semibold border-b-2 border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-200 transition-all rounded-t-lg">
                    <i class="fas fa-history mr-2"></i>
                    Consultation
                  </button>
                </div>
              </div>
              
              <div class="p-6 flex-1 overflow-y-auto">
                {/* Tab 1: Formulaire Nouvelle Amélioration */}
                <div id="contentNewImprovement" class="space-y-6">
                  <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label class="block text-sm font-semibold text-gray-700 mb-2">
                        Date <span class="text-red-500">*</span>
                      </label>
                      <input type="date" id="improvementDate" 
                             class="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-teal-500 focus:border-transparent" 
                             required />
                    </div>
                    
                    <div>
                      <label class="block text-sm font-semibold text-gray-700 mb-2">
                        Heure <span class="text-red-500">*</span>
                      </label>
                      <select id="improvementHour" 
                              class="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-teal-500 focus:border-transparent" 
                              required>
                        <option value="">-- Sélectionner --</option>
                      </select>
                    </div>
                    
                    <div>
                      <label class="block text-sm font-semibold text-gray-700 mb-2">
                        Équipe <span class="text-red-500">*</span>
                      </label>
                      <select id="improvementTeam" 
                              class="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-teal-500 focus:border-transparent" 
                              required>
                        <option value="">-- Sélectionner --</option>
                        <option value="1">Équipe 1 (05h-13h)</option>
                        <option value="2">Équipe 2 (13h-21h)</option>
                      </select>
                    </div>
                    
                    <div>
                      <label class="block text-sm font-semibold text-gray-700 mb-2">
                        Catégorie <span class="text-red-500">*</span>
                      </label>
                      <select id="improvementCategory" 
                              class="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-teal-500 focus:border-transparent" 
                              required>
                        <option value="">-- Sélectionner --</option>
                        <option value="quality">🎯 Qualité</option>
                        <option value="productivity">⚡ Productivité</option>
                        <option value="safety">🛡️ Sécurité</option>
                        <option value="cost">💰 Coût</option>
                        <option value="environment">🌱 Environnement</option>
                        <option value="5s">🧹 5S</option>
                      </select>
                    </div>
                  </div>
                  
                  <div>
                    <label class="block text-sm font-semibold text-gray-700 mb-2">
                      Description de l'amélioration <span class="text-red-500">*</span>
                    </label>
                    <textarea id="improvementDescription" 
                              rows={4}
                              class="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-teal-500 focus:border-transparent" 
                              placeholder="Décrivez en détail l'amélioration proposée..."
                              required></textarea>
                  </div>
                  
                  <div>
                    <label class="block text-sm font-semibold text-gray-700 mb-2">
                      👤 Nom de l'agent de conditionnement <span class="text-red-500">*</span>
                    </label>
                    <input type="text" id="improvementImpact" 
                              class="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-teal-500 focus:border-transparent" 
                              placeholder="Entrez le nom complet de l'agent..."
                              required />
                  </div>
                  
                  <div class="flex gap-4 pt-4">
                    <button id="saveImprovementBtn" 
                            class="flex-1 bg-gradient-to-r from-teal-500 to-cyan-600 hover:from-teal-600 hover:to-cyan-700 text-white px-6 py-3 rounded-lg font-semibold flex items-center justify-center gap-2 transition-all transform hover:scale-105 shadow-lg hover:shadow-xl">
                      <i class="fas fa-save"></i>
                      Enregistrer l'amélioration
                    </button>
                    <button id="resetImprovementFormBtn" 
                            class="bg-gradient-to-r from-gray-400 to-gray-500 hover:from-gray-500 hover:to-gray-600 text-white px-6 py-3 rounded-lg font-semibold flex items-center gap-2 transition-all transform hover:scale-105">
                      <i class="fas fa-eraser"></i>
                      Réinitialiser
                    </button>
                  </div>
                </div>
                
                {/* Tab 2: Liste des Améliorations */}
                <div id="contentImprovementsList" class="hidden">
                  {/* Filtres */}
                  <div class="mb-6 p-4 bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl border shadow-sm">
                    <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <div>
                        <label class="block text-xs font-semibold text-gray-600 mb-1">Statut</label>
                        <select id="filterStatus" class="w-full border border-gray-300 rounded px-3 py-2 text-sm">
                          <option value="all">Tous</option>
                          <option value="pending">⏳ En attente</option>
                          <option value="validated">✅ Validées</option>
                          <option value="rejected">❌ Rejetées</option>
                        </select>
                      </div>
                      <div>
                        <label class="block text-xs font-semibold text-gray-600 mb-1">Catégorie</label>
                        <select id="filterCategory" class="w-full border border-gray-300 rounded px-3 py-2 text-sm">
                          <option value="all">Toutes</option>
                          <option value="quality">🎯 Qualité</option>
                          <option value="productivity">⚡ Productivité</option>
                          <option value="safety">🛡️ Sécurité</option>
                          <option value="cost">💰 Coût</option>
                          <option value="environment">🌱 Environnement</option>
                          <option value="5s">🧹 5S</option>
                        </select>
                      </div>
                      <div>
                        <label class="block text-xs font-semibold text-gray-600 mb-1">Équipe</label>
                        <select id="filterTeam" class="w-full border border-gray-300 rounded px-3 py-2 text-sm">
                          <option value="all">Toutes</option>
                          <option value="1">Équipe 1</option>
                          <option value="2">Équipe 2</option>
                        </select>
                      </div>
                      <div>
                        <label class="block text-xs font-semibold text-gray-600 mb-1">Date</label>
                        <input type="date" id="filterDate" class="w-full border border-gray-300 rounded px-3 py-2 text-sm" />
                      </div>
                    </div>
                    <div class="mt-3 flex gap-2">
                      <button id="applyFiltersBtn" class="bg-gradient-to-r from-teal-500 to-cyan-600 hover:from-teal-600 hover:to-cyan-700 text-white px-4 py-2 rounded-lg text-sm font-semibold transition-all transform hover:scale-105 shadow-md">
                        <i class="fas fa-filter mr-1"></i> Appliquer
                      </button>
                      <button id="resetFiltersBtn" class="bg-gradient-to-r from-gray-400 to-gray-500 hover:from-gray-500 hover:to-gray-600 text-white px-4 py-2 rounded-lg text-sm font-semibold transition-all transform hover:scale-105">
                        <i class="fas fa-redo mr-1"></i> Réinitialiser
                      </button>
                    </div>
                  </div>
                  
                  {/* Statistiques rapides */}
                  <div class="grid grid-cols-3 gap-4 mb-6">
                    <div class="bg-gradient-to-br from-yellow-50 to-orange-50 p-5 rounded-xl border border-yellow-200 shadow-md hover:shadow-lg transition-all transform hover:scale-105">
                      <div class="flex items-center justify-between mb-2">
                        <div class="text-3xl font-bold text-orange-600" id="statPending">0</div>
                        <i class="fas fa-clock text-2xl text-orange-400 animate-pulse"></i>
                      </div>
                      <div class="text-sm font-semibold text-gray-700">En attente</div>
                    </div>
                    <div class="bg-gradient-to-br from-green-50 to-emerald-50 p-5 rounded-xl border border-green-200 shadow-md hover:shadow-lg transition-all transform hover:scale-105">
                      <div class="flex items-center justify-between mb-2">
                        <div class="text-3xl font-bold text-green-600" id="statValidated">0</div>
                        <i class="fas fa-check-circle text-2xl text-green-400"></i>
                      </div>
                      <div class="text-sm font-semibold text-gray-700">Validées</div>
                    </div>
                    <div class="bg-gradient-to-br from-blue-50 to-cyan-50 p-5 rounded-xl border border-blue-200 shadow-md hover:shadow-lg transition-all transform hover:scale-105">
                      <div class="flex items-center justify-between mb-2">
                        <div class="text-3xl font-bold text-blue-600" id="statTotal">0</div>
                        <i class="fas fa-chart-bar text-2xl text-blue-400"></i>
                      </div>
                      <div class="text-sm font-semibold text-gray-700">Total</div>
                    </div>
                  </div>
                  
                  {/* Liste des améliorations */}
                  <div id="improvementsList" class="space-y-4">
                    {/* Sera rempli dynamiquement via JavaScript */}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Modal d'édition d'amélioration */}
        <div id="editImprovementModal" class="fixed inset-0 bg-black bg-opacity-50 hidden z-[60]">
          <div class="flex items-center justify-center min-h-screen p-4">
            <div class="bg-white rounded-lg w-full max-w-3xl">
              <div class="p-6 border-b bg-gradient-to-r from-blue-500 to-indigo-500 text-white flex items-center justify-between">
                <h3 class="text-xl font-bold flex items-center gap-2">
                  <i class="fas fa-edit"></i>
                  Modifier l'amélioration
                </h3>
                <button id="closeEditModal" class="text-white hover:text-gray-200">
                  <i class="fas fa-times text-xl"></i>
                </button>
              </div>
              
              <div class="p-6 space-y-4">
                <input type="hidden" id="editImprovementId" />
                
                <div class="grid grid-cols-2 gap-4">
                  <div>
                    <label class="block text-sm font-semibold text-gray-700 mb-2">Date *</label>
                    <input type="date" id="editDate" class="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500" required />
                  </div>
                  <div>
                    <label class="block text-sm font-semibold text-gray-700 mb-2">Heure *</label>
                    <select id="editHour" class="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500" required>
                      <option value="">-- Sélectionner --</option>
                    </select>
                  </div>
                </div>
                
                <div class="grid grid-cols-2 gap-4">
                  <div>
                    <label class="block text-sm font-semibold text-gray-700 mb-2">Équipe *</label>
                    <select id="editTeam" class="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500" required>
                      <option value="">-- Sélectionner --</option>
                      <option value="1">Équipe 1 (05h-13h)</option>
                      <option value="2">Équipe 2 (13h-21h)</option>
                    </select>
                  </div>
                  <div>
                    <label class="block text-sm font-semibold text-gray-700 mb-2">Catégorie *</label>
                    <select id="editCategory" class="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500" required>
                      <option value="">-- Sélectionner --</option>
                      <option value="quality">🎯 Qualité</option>
                      <option value="productivity">⚡ Productivité</option>
                      <option value="safety">🛡️ Sécurité</option>
                      <option value="cost">💰 Coût</option>
                      <option value="environment">🌱 Environnement</option>
                      <option value="5s">🧹 5S</option>
                    </select>
                  </div>
                </div>
                
                <div>
                  <label class="block text-sm font-semibold text-gray-700 mb-2">Description *</label>
                  <textarea id="editDescription" rows={4} class="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500" required></textarea>
                </div>
                
                <div>
                  <label class="block text-sm font-semibold text-gray-700 mb-2">👤 Nom de l'agent de conditionnement *</label>
                  <input type="text" id="editImpact" class="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500" placeholder="Entrez le nom complet de l'agent..." required />
                </div>
                
                <div class="flex gap-3 pt-4">
                  <button id="saveEditBtn" class="flex-1 bg-blue-500 hover:bg-blue-600 text-white px-6 py-3 rounded-lg font-semibold flex items-center justify-center gap-2">
                    <i class="fas fa-save"></i>
                    Enregistrer les modifications
                  </button>
                  <button id="cancelEditBtn" class="bg-gray-400 hover:bg-gray-500 text-white px-6 py-3 rounded-lg font-semibold">
                    Annuler
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Modal de validation manager */}
        <div id="validateImprovementModal" class="fixed inset-0 bg-black bg-opacity-50 hidden z-[60]">
          <div class="flex items-center justify-center min-h-screen p-4">
            <div class="bg-white rounded-lg w-full max-w-2xl">
              <div class="p-6 border-b bg-gradient-to-r from-green-500 to-emerald-500 text-white flex items-center justify-between">
                <h3 class="text-xl font-bold flex items-center gap-2">
                  <i class="fas fa-check-circle"></i>
                  Valider l'amélioration
                </h3>
                <button id="closeValidateModal" class="text-white hover:text-gray-200">
                  <i class="fas fa-times text-xl"></i>
                </button>
              </div>
              
              <div class="p-6 space-y-4">
                <input type="hidden" id="validateImprovementId" />
                
                <div class="bg-blue-50 border-l-4 border-blue-400 p-4 rounded">
                  <p class="text-sm text-gray-700" id="validateImprovementPreview"></p>
                </div>
                
                <div>
                  <label class="block text-sm font-semibold text-gray-700 mb-2">Nom du Manager *</label>
                  <input type="text" id="validateManagerName" placeholder="Entrez votre nom" class="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-green-500" required />
                </div>
                
                <div class="flex gap-3 pt-4">
                  <button id="confirmValidateBtn" class="flex-1 bg-green-500 hover:bg-green-600 text-white px-6 py-3 rounded-lg font-semibold flex items-center justify-center gap-2">
                    <i class="fas fa-check-circle"></i>
                    Valider l'amélioration
                  </button>
                  <button id="rejectImprovementBtn" class="bg-red-500 hover:bg-red-600 text-white px-6 py-3 rounded-lg font-semibold flex items-center gap-2">
                    <i class="fas fa-times-circle"></i>
                    Rejeter
                  </button>
                  <button id="cancelValidateBtn" class="bg-gray-400 hover:bg-gray-500 text-white px-6 py-3 rounded-lg">
                    Annuler
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 📦 v9.5.16: Modal Palettisation - SCROLLABLE */}
        <div id="palettisationModal" class="fixed inset-0 bg-black bg-opacity-50 hidden z-50 overflow-y-auto">
          <div class="flex items-start justify-center min-h-screen p-4 py-8">
            <div class="bg-white rounded-2xl w-full max-w-lg shadow-2xl flex flex-col max-h-[90vh]">
              {/* Header - FIXE */}
              <div class="p-4 border-b bg-gradient-to-r from-purple-500 to-violet-600 text-white rounded-t-2xl flex items-center justify-between flex-shrink-0">
                <h3 class="text-lg font-bold flex items-center gap-2">
                  <i class="fas fa-pallet"></i>
                  Palettisation
                </h3>
                <button id="closePalettisationModal" class="text-white hover:text-gray-200 p-1 hover:bg-white/20 rounded-lg transition-all">
                  <i class="fas fa-times text-xl"></i>
                </button>
              </div>
              
              {/* Content - SCROLLABLE */}
              <div class="p-4 space-y-4 overflow-y-auto flex-1">
                {/* Info progression palettes */}
                <div id="palettisationInfo" class="bg-gradient-to-r from-slate-50 to-gray-50 p-3 rounded-xl border border-slate-200">
                  <div class="text-xs text-gray-500 text-center">Chargement...</div>
                </div>

                {/* CARTONS DÉJÀ SUR PALETTE (Prise de poste) */}
                <div class="bg-gradient-to-r from-amber-50 to-orange-50 p-3 rounded-xl border-2 border-amber-300">
                  <label class="text-xs font-bold text-amber-700 uppercase tracking-wide flex items-center gap-2 mb-2">
                    <i class="fas fa-dolly"></i>
                    Cartons déjà sur palette (prise de poste)
                  </label>
                  <div class="flex items-center gap-3">
                    <button id="palettisationInitialMoins" class="bg-amber-500 hover:bg-amber-600 text-white w-10 h-10 rounded-xl text-xl font-bold transition-all">-</button>
                    <input type="number" id="palettisationInitial" value="0" min="0"
                           class="flex-1 px-3 py-2 text-xl font-bold text-center border-2 border-amber-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500" />
                    <button id="palettisationInitialPlus" class="bg-amber-500 hover:bg-amber-600 text-white w-10 h-10 rounded-xl text-xl font-bold transition-all">+</button>
                  </div>
                  <div class="text-xs text-amber-600 text-center mt-1">Cartons trouvés à la prise de poste</div>
                </div>

                {/* Numéro de palette de DÉPART */}
                <div class="bg-gradient-to-r from-purple-50 to-violet-50 p-3 rounded-xl border-2 border-purple-200">
                  <label class="text-xs font-bold text-purple-700 uppercase tracking-wide flex items-center gap-2 mb-2">
                    <i class="fas fa-hashtag"></i>
                    Numéro Palette de Départ
                  </label>
                  <input type="number" id="palettisationNumero" 
                         value="1" min="1"
                         placeholder="Ex: 1"
                         class="w-full px-3 py-2 text-lg font-bold text-center border-2 border-purple-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500" />
                  <div class="text-xs text-purple-600 text-center mt-1">Le numéro s'incrémente automatiquement</div>
                </div>
                
                {/* Produits par carton */}
                <div class="bg-gradient-to-r from-blue-50 to-cyan-50 p-3 rounded-xl border-2 border-blue-200">
                  <label class="text-xs font-bold text-blue-700 uppercase tracking-wide flex items-center gap-2 mb-2">
                    <i class="fas fa-box"></i>
                    Produits par Carton
                  </label>
                  <div class="flex items-center gap-3">
                    <button id="palettisationProduitsMoins" class="bg-blue-500 hover:bg-blue-600 text-white w-10 h-10 rounded-xl text-xl font-bold transition-all">-</button>
                    <input type="number" id="palettisationProduits" value="24" min="1"
                           class="flex-1 px-3 py-2 text-xl font-bold text-center border-2 border-blue-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    <button id="palettisationProduitsPlus" class="bg-blue-500 hover:bg-blue-600 text-white w-10 h-10 rounded-xl text-xl font-bold transition-all">+</button>
                  </div>
                </div>
                
                {/* Cartons par palette */}
                <div class="bg-gradient-to-r from-green-50 to-emerald-50 p-3 rounded-xl border-2 border-green-200">
                  <label class="text-xs font-bold text-green-700 uppercase tracking-wide flex items-center gap-2 mb-2">
                    <i class="fas fa-boxes"></i>
                    Cartons par Palette
                  </label>
                  <div class="flex items-center gap-3">
                    <button id="palettisationCartonsMoins" class="bg-green-500 hover:bg-green-600 text-white w-10 h-10 rounded-xl text-xl font-bold transition-all">-</button>
                    <input type="number" id="palettisationCartons" value="48" min="1"
                           class="flex-1 px-3 py-2 text-xl font-bold text-center border-2 border-green-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500" />
                    <button id="palettisationCartonsPlus" class="bg-green-500 hover:bg-green-600 text-white w-10 h-10 rounded-xl text-xl font-bold transition-all">+</button>
                  </div>
                </div>
                
                {/* Résumé calcul avec formule - COMPACT */}
                <div class="bg-gradient-to-r from-amber-50 to-orange-50 p-3 rounded-xl border-2 border-amber-300">
                  <div class="text-center">
                    <div class="text-xs text-amber-700 font-bold uppercase tracking-wider mb-2">
                      <i class="fas fa-calculator mr-1"></i>
                      TOTAL PAR PALETTE
                    </div>
                    <div class="flex items-center justify-center gap-2">
                      <span id="palettisationFormula" class="text-sm text-amber-700 font-medium">24 × 48 =</span>
                      <span class="text-3xl font-black text-amber-600" id="palettisationTotal">1 152</span>
                      <span class="text-sm text-amber-600">produits</span>
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Footer - FIXE avec bouton ENREGISTRER bien visible */}
              <div class="p-4 border-t bg-gray-100 rounded-b-2xl flex items-center justify-between gap-4 flex-shrink-0">
                <button id="resetPalettisation" class="px-3 py-2 text-gray-600 hover:text-gray-800 hover:bg-gray-200 rounded-lg transition-all flex items-center gap-2 text-sm">
                  <i class="fas fa-undo"></i>
                  Reset
                </button>
                <button id="savePalettisation" class="px-6 py-3 bg-gradient-to-r from-purple-500 to-violet-600 hover:from-purple-600 hover:to-violet-700 text-white font-bold rounded-xl shadow-lg hover:shadow-xl transition-all flex items-center gap-2 text-lg">
                  <i class="fas fa-save"></i>
                  Enregistrer
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 📦 v9.5.16: Modal SAISIE CARTONS PRODUITS */}
        <div id="cartonsModal" class="fixed inset-0 bg-black bg-opacity-50 hidden z-50">
          <div class="flex items-center justify-center min-h-screen p-4">
            <div class="bg-white rounded-2xl w-full max-w-md shadow-2xl">
              {/* Header */}
              <div class="p-4 border-b bg-gradient-to-r from-orange-500 to-amber-500 text-white rounded-t-2xl flex items-center justify-between">
                <h3 class="text-lg font-bold flex items-center gap-2">
                  <i class="fas fa-boxes"></i>
                  Saisie Cartons Produits
                </h3>
                <button id="closeCartonsModal" class="text-white hover:text-gray-200 p-1 hover:bg-white/20 rounded-lg transition-all">
                  <i class="fas fa-times text-xl"></i>
                </button>
              </div>
              
              {/* Content */}
              <div class="p-5 space-y-4">
                {/* Info palettisation actuelle */}
                <div class="bg-purple-50 p-3 rounded-xl border border-purple-200">
                  <div class="text-xs text-purple-600 font-medium uppercase mb-1">Configuration Palettisation</div>
                  <div class="flex items-center justify-between text-sm">
                    <span class="text-gray-600">Produits/carton:</span>
                    <span class="font-bold text-purple-700" id="cartonsInfoProduits">24</span>
                  </div>
                  <div class="flex items-center justify-between text-sm">
                    <span class="text-gray-600">Cartons/palette:</span>
                    <span class="font-bold text-purple-700" id="cartonsInfoCartons">48</span>
                  </div>
                  <div class="border-t border-purple-200 mt-2 pt-2">
                    <div class="flex items-center justify-between text-sm">
                      <span class="text-gray-600">Palette en cours:</span>
                      <span class="font-bold text-purple-700" id="cartonsInfoPalette">PAL-1</span>
                    </div>
                    <div class="flex items-center justify-between text-sm">
                      <span class="text-gray-600">Cartons sur palette:</span>
                      <span class="font-bold text-purple-700" id="cartonsInfoProgress">0/48</span>
                    </div>
                    <div class="mt-1 bg-gray-200 rounded-full h-2 overflow-hidden">
                      <div id="cartonsProgressBar" class="bg-gradient-to-r from-purple-500 to-violet-600 h-full transition-all duration-300" style="width: 0%"></div>
                    </div>
                  </div>
                </div>

                {/* Saisie nombre de cartons */}
                <div class="bg-gradient-to-r from-orange-50 to-amber-50 p-4 rounded-xl border-2 border-orange-300">
                  <label class="text-sm font-bold text-orange-700 uppercase tracking-wide flex items-center gap-2 mb-3">
                    <i class="fas fa-box"></i>
                    Nombre de Cartons Produits
                  </label>
                  <div class="flex items-center gap-3">
                    <button id="cartonsMoins" class="bg-orange-500 hover:bg-orange-600 text-white w-12 h-12 rounded-xl text-2xl font-bold transition-all">-</button>
                    <input type="number" id="cartonsProduitsInput" value="0" min="0"
                           class="flex-1 px-4 py-3 text-3xl font-bold text-center border-2 border-orange-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500" />
                    <button id="cartonsPlus" class="bg-orange-500 hover:bg-orange-600 text-white w-12 h-12 rounded-xl text-2xl font-bold transition-all">+</button>
                  </div>
                  <div class="text-center text-sm text-orange-600 mt-2">cartons produits cette heure</div>
                </div>

                {/* Calcul automatique */}
                <div class="bg-gradient-to-r from-green-50 to-emerald-50 p-4 rounded-xl border-2 border-green-300">
                  <div class="text-center">
                    <div class="text-xs text-green-700 font-bold uppercase tracking-wider mb-2">
                      <i class="fas fa-calculator mr-1"></i>
                      QUANTITÉ PRODUITE CALCULÉE
                    </div>
                    <div class="flex items-center justify-center gap-2 mb-2">
                      <span id="cartonsFormula" class="text-sm text-green-700">0 cartons × 24 produits =</span>
                    </div>
                    <div class="text-4xl font-black text-green-600" id="qteProduite">0</div>
                    <div class="text-sm text-green-600 font-medium mt-1">unités à reporter</div>
                  </div>
                </div>
              </div>
              
              {/* Footer */}
              <div class="p-4 border-t bg-gray-100 rounded-b-2xl flex items-center justify-between gap-4">
                <button id="closeCartonsModalBtn" class="px-4 py-2 text-gray-600 hover:text-gray-800 hover:bg-gray-200 rounded-lg transition-all flex items-center gap-2">
                  <i class="fas fa-times"></i>
                  Annuler
                </button>
                <button id="applyCartonsBtn" class="px-6 py-3 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white font-bold rounded-xl shadow-lg hover:shadow-xl transition-all flex items-center gap-2">
                  <i class="fas fa-check"></i>
                  Appliquer à l'heure
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 📅 Modal Historique des Jours avec Données */}
        <div id="historyDaysModal" class="fixed inset-0 bg-black bg-opacity-50 hidden z-50">
          <div class="flex items-center justify-center min-h-screen p-4">
            <div class="bg-white rounded-lg w-full max-w-6xl max-h-[90vh] flex flex-col">
              <div class="p-6 border-b bg-gradient-to-r from-purple-500 to-indigo-600 text-white flex items-center justify-between">
                <h3 class="text-2xl font-bold flex items-center gap-3">
                  <i class="fas fa-history"></i>
                  Centre Historique &amp; Navigation
                </h3>
                <button id="closeHistoryDaysModal" class="text-white hover:text-gray-200 p-1">
                  <i class="fas fa-times text-2xl"></i>
                </button>
              </div>
              

              {/* SECTION HISTORIQUE */}
              <div class="p-6 flex-1 overflow-y-auto">
                <div class="mb-4 flex items-center gap-4">
                  <div class="flex-1">
                    <input type="text" id="searchHistoryDays" placeholder="Rechercher par date (ex: 2025-10-28)..." class="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500" />
                  </div>
                  <select id="filterHistoryPeriod" class="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500">
                    <option value="all">Toutes les périodes</option>
                    <option value="7">7 derniers jours</option>
                    <option value="30">30 derniers jours</option>
                    <option value="90">3 derniers mois</option>
                  </select>
                </div>
                
                <div id="historyDaysList" class="space-y-2">
                  {/* Le contenu sera généré dynamiquement */}
                  <div class="text-center py-12 text-gray-500">
                    <i class="fas fa-spinner fa-spin text-4xl mb-4"></i>
                    <p class="text-lg font-medium">Chargement de l'historique...</p>
                  </div>
                </div>
              </div>
              
              <div class="p-4 border-t bg-gray-50">
                <div class="flex items-center justify-between text-sm text-gray-600">
                  <span id="historyDaysCount">0 jours trouvés</span>
                  <button id="refreshHistoryDays" class="bg-purple-500 hover:bg-purple-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 text-sm transition-all">
                    <i class="fas fa-sync"></i>
                    Actualiser
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Scripts JavaScript - Architecture hybride legacy + modules ES6 */}
        {/* Cache buster dynamique: timestamp généré à chaque requête pour forcer le rechargement */}
        
        {/* 🔍 v3.5.1 FIX DÉFINITIF: Logger avec export ES6 */}
        {/* Chargé comme module pour supporter export const logger */}
        {/* Disponible via window.logger (global) ET import ES6 */}
        {/* DOIT être le PREMIER script chargé - tous les autres dépendent de logger */}
        <script type="module" src={`/static/logger.js?${cacheBuster}`}></script>
        
{/* LEGACY SCRIPTS - Maintenu pour compatibilité */}
        {/* Système d'authentification - v1.4.45: Converti en ES6 module pour import logger */}
        <script type="module" src={`/static/auth-check.js?${cacheBuster}`}></script>
        {/* 🚨 v2.3.11: D1 Session Manager - DOIT être chargé AVANT QueueManager */}
        {/* 🚨 v2.3.13: FIX SyntaxError - Ajout type="module" pour export ES6 */}
        <script type="module" src={`/static/utils/d1-session.js?${cacheBuster}`}></script>
        
        {/* 🏗️ v4.0.267: ARCHITECTURE REFACTORISÉE */}
        {/* SUPPRIMÉ: atomic-data-manager.js - remplacé par production-state.js */}
        {/* SUPPRIMÉ: queueManager-merge-patch.js - remplacé par production-sync.js */}
        
        {/* 🔥 v4.0.267: QueueManager SUPPRIMÉ - remplacé par production-sync.js */}
        {/* 🛡️ v4.0.71: Wrapper fetch universel avec retry + timeout */}
        <script src={`/static/utils/fetch-with-retry.js?${cacheBuster}`}></script>
        {/* 🗄️ v4.0.0: Gestionnaire de bases de données avec diagnostic et réactivation */}
        <script src={`/static/utils/DatabaseManager.js?${cacheBuster}`}></script>
        {/* 🔐 v9.5.0: PRODUCTION STATE MANAGER - SINGLETON GLOBAL - LOCAL TRUTH FIRST */}
        <script src={`/static/core/production-state-manager.js?${cacheBuster}`}></script>
        {/* 🛡️ v9.6.52: PROTECTION MANAGER - Gestionnaire centralisé de toutes les protections */}
        <script src={`/static/core/protection-manager.js?${cacheBuster}`}></script>
        {/* 🔀 v9.6.48: MODE MANAGER - Basculement intelligent Production/Historique */}
        <script src={`/static/core/mode-manager.js?${cacheBuster}`}></script>
        {/* 🔥 v9.5.0: Système de sauvegarde avec DEBOUNCE 2s + NO DOM READ */}
        <script type="module" src={`/static/core/production-sync.js?${cacheBuster}`}></script>
        {/* 📝 v10.0.3: COMMENT HANDLER - Gestion séparée des commentaires (table production_comments) */}
        <script type="module" src={`/static/core/comment-handler.js?${cacheBuster}`}></script>
        {/* 📋 v9.6.17: JOURNAL D'AUDIT IMMUABLE - Interface de consultation */}
        <script type="module" src={`/static/core/audit-viewer.js?${cacheBuster}`}></script>
        {/* 🕐 v9.6.26: TIME TRAVEL - Historique et restauration granulaire des cellules */}
        <script src={`/static/core/time-travel.js?${cacheBuster}`}></script>
        {/* 💾 v9.3.38: Système de sauvegarde en 4 COUCHES avec logs détaillés */}
        <script type="module" src={`/static/core/4-layer-save-system.js?${cacheBuster}`}></script>
        {/* 🚨 v9.3.60: ALERTES PRIORITAIRES + POLLING ACTIF D1 (3s) - Rechargement automatique */}
        <script type="module" src={`/static/core/reactive-priority-alerts.js?${cacheBuster}`}></script>
        {/* ✅ v4.0.267: SaveMonitor RESTAURÉ - fonctionnalité utilisateur importante */}
        <script defer src={`/static/utils/SaveMonitor.js?${cacheBuster}`}></script>
        {/* ✅ v4.0.267: SaveStatusIndicator RESTAURÉ - indicateur sauvegarde en temps réel */}
        <script defer src={`/static/components/SaveStatusIndicator.js?${cacheBuster}`}></script>
        {/* 📅 v2.6.38: Gestionnaire de navigation dans l'historique des dates */}
        <script src={`/static/utils/date-navigation.js?${cacheBuster}`}></script>
        {/* 🚀 v4.0.77: Système intelligent de synchronisation temps réel - SUPPRIMÉ v4.0.122 (obsolète) */}
        {/* 🛡️ v4.0.267: data-preservation.js SUPPRIMÉ - logique intégrée dans production-state.js */}
        {/* 🌐 v2.9.18: Système de synchronisation cross-device - SUPPRIMÉ v4.0.122 (obsolète) */}
        {/* 🎨 v2.3.0: Système intelligent de performance (remplace H.SUP agressif) */}
        <script type="module" src={`/static/modules/performance-indicator.js?${cacheBuster}`}></script>
        {/* Performance indicator loader - SUPPRIMÉ v4.0.122 (obsolète) */}
        {/* 🔥 v4.0.69: RETRAIT duplication app.js (déjà chargé ligne ~1815) */}
        <script type="module" src={`/static/modules/production-chart.js?${cacheBuster}`}></script>
        {/* 🧠 v4.0.101: Améliorations intelligentes (cache, debouncing, retry, prefetch, compression) */}
        <script type="module" src={`/static/modules/smart-improvements.js?${cacheBuster}`}></script>
        {/* 📊 v4.0.101: Performance Monitor (réactivé avec protections anti-boucles) */}
        <script type="module" src={`/static/modules/performance-monitor.js?${cacheBuster}`}></script>
        {/* 📊 v4.0.110: AIC Report Module - Système de rapport d'amélioration continue */}
        <script type="module" src={`/static/modules/aic-report.js?${cacheBuster}`}></script>
        {/* 📦 v9.5.15: Module Palettisation */}
        <script src={`/static/modules/palettisation.js?${cacheBuster}`}></script>
        {/* ✅ cosmetic-ai-chat.js converti en module ES6 - Plus chargé ici */}
        {/* ✅ empty-fields-fix.js migré vers modules/empty-fields-patch.js (ES6) */}
        {/* ✅ kpi-fixes.js migré vers modules/kpi-patches.js (ES6) */}
        {/* ✅ force-auto-copie.js converti en module ES6 - Plus chargé ici */}
        {/* ✅ realtime-sync-v2.js converti en module ES6 - Plus chargé ici */}
        
        {/* 🎯 v4.0.117: Configuration catégories arrêts PLANIFIÉS vs NON PLANIFIÉS */}
        {/* DOIT être chargé AVANT app.js pour calculs TRS/TRG */}
        <script src={`/static/config/downtime-categories.js?${cacheBuster}`}></script>
        <script src={`/static/config/equipment-categories-classified.js?${cacheBuster}`}></script>
        
        {/* MODULAR ENTRY POINT - Architecture ES6 */}
        <script type="module" src={`/static/main.js?${cacheBuster}`}></script>
        
        {/* ✅ hourly-reminder.js migré vers modules/hourly-reminder.js (ES6) */}
        {/* ✅ hourly-reminder-settings.js migré vers modules/hourly-reminder-settings.js (ES6) */}
        {/* ✅ custom-downtime-causes.js migré vers modules/custom-downtime-causes.js (ES6) */}
        {/* ✅ double-zero-and-persistence.js migré vers modules/double-zero-persistence.js (ES6) */}
        {/* 💡 v1.0.0: AMÉLIORATION CONTINUE (AIC) - Système de suivi des améliorations */}
        <script src={`/static/amelioration-continue.js?${cacheBuster}`}></script>
        
        {/* 🔥 v4.0.208: Script inline v4.0.206 SUPPRIMÉ - app.js fait déjà le bon merge */}
        <script type="module" src={`/static/app.js?${cacheBuster}`}></script>
        
        {/* 🔥 v4.0.276 ROOT CAUSE: CHARGÉ APRÈS app.js pour avoir accès à window.logger et window.dashboard */}
        <script src={`/static/multi-downtime-justification.js?${cacheBuster}`}></script>
      </body>
    </html>
  )
})

// Route graphique détaché (fenêtre popup)
// API Routes

// 🛡️ v2.3.2: Endpoint d'initialisation automatique D1
// Crée les tables si elles n'existent pas (résout "no such table" errors)
app.post('/api/db-init', async (c) => {
  try {
    const { DB } = c.env
    
    if (!DB) {
      return c.json({ success: false, error: 'DB binding not available' }, 503)
    }
    
    // Créer toutes les tables avec IF NOT EXISTS
    const initSQL = `
      CREATE TABLE IF NOT EXISTS team_config (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        team_number INTEGER NOT NULL,
        start_time TEXT NOT NULL,
        end_time TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      
      CREATE TABLE IF NOT EXISTS break_config (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        break_time TEXT NOT NULL,
        duration_minutes INTEGER NOT NULL DEFAULT 30,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      
      CREATE TABLE IF NOT EXISTS production_data (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        production_date DATE NOT NULL,
        hour TEXT NOT NULL,
        team_number INTEGER NOT NULL,
        quantity_produced INTEGER DEFAULT NULL,
        quantity_compliant INTEGER DEFAULT NULL,
        quantity_rejected INTEGER GENERATED ALWAYS AS (quantity_produced - quantity_compliant) VIRTUAL,
        downtime_minutes REAL DEFAULT NULL,
        fabrication_order TEXT DEFAULT '',
        batch_number TEXT DEFAULT '',
        rework_quantity INTEGER DEFAULT 0,
        operator_comment TEXT,
        hourly_objective INTEGER DEFAULT 2400,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        downtime_justified INTEGER DEFAULT 0,
        impactTRS INTEGER DEFAULT 1,
        impactTRG INTEGER DEFAULT 1,
        UNIQUE(production_date, hour, team_number)
      );
      
      CREATE TABLE IF NOT EXISTS system_config (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        config_key TEXT UNIQUE NOT NULL,
        config_value TEXT NOT NULL,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      
      CREATE TABLE IF NOT EXISTS downtime_justifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        production_date DATE NOT NULL,
        hour TEXT NOT NULL,
        team_number INTEGER NOT NULL,
        category TEXT NOT NULL,
        reason TEXT NOT NULL,
        duration_minutes REAL NOT NULL,
        priority TEXT DEFAULT 'medium',
        status TEXT DEFAULT 'pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      
      CREATE TABLE IF NOT EXISTS downtime_column_state (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        production_date DATE NOT NULL,
        hour TEXT NOT NULL,
        team_number INTEGER NOT NULL,
        downtime_minutes REAL DEFAULT NULL,
        quantity_produced INTEGER,
        hourly_objective INTEGER,
        is_justified INTEGER DEFAULT 0,
        justification_text TEXT,
        justification_category TEXT,
        justification_priority TEXT,
        display_text TEXT,
        background_color TEXT,
        text_color TEXT,
        is_blinking INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(production_date, hour, team_number)
      );
      
      CREATE TABLE IF NOT EXISTS continuous_improvements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        production_date TEXT NOT NULL,
        hour TEXT NOT NULL,
        team INTEGER NOT NULL,
        issue_description TEXT NOT NULL,
        suggested_solution TEXT,
        status TEXT DEFAULT 'pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        validated_at DATETIME,
        validated_by TEXT,
        impact_score INTEGER DEFAULT 0,
        category TEXT DEFAULT 'other',
        UNIQUE(production_date, hour, team, issue_description)
      );
      
      CREATE INDEX IF NOT EXISTS idx_downtime_justifications_date_hour_team ON downtime_justifications(production_date, hour, team_number);
      CREATE INDEX IF NOT EXISTS idx_downtime_column_state_date_hour_team ON downtime_column_state(production_date, hour, team_number);
      CREATE INDEX IF NOT EXISTS idx_continuous_improvements_date ON continuous_improvements(production_date);
      
      CREATE INDEX IF NOT EXISTS idx_production_date_hour ON production_data(production_date, hour);
      CREATE INDEX IF NOT EXISTS idx_production_team ON production_data(team_number);
      CREATE INDEX IF NOT EXISTS idx_downtime_justified ON production_data(downtime_justified);
      CREATE INDEX IF NOT EXISTS idx_production_rework ON production_data(rework_quantity);
    `;
    
    // Exécuter toutes les créations de tables
    const statements = initSQL.split(';').filter(s => s.trim());
    for (const statement of statements) {
      if (statement.trim()) {
        await DB.prepare(statement).run();
      }
    }
    
    // Insérer données initiales si nécessaires
    await DB.batch([
      DB.prepare(`INSERT OR IGNORE INTO team_config (team_number, start_time, end_time) VALUES (1, '06:00', '13:00')`),
      DB.prepare(`INSERT OR IGNORE INTO team_config (team_number, start_time, end_time) VALUES (2, '13:00', '21:00')`),
      DB.prepare(`INSERT OR IGNORE INTO break_config (break_time, duration_minutes) VALUES ('10:00', 30)`),
      DB.prepare(`INSERT OR IGNORE INTO break_config (break_time, duration_minutes) VALUES ('17:30', 30)`),
      DB.prepare(`INSERT OR IGNORE INTO system_config (config_key, config_value) VALUES ('theoretical_rate', '40')`),
      DB.prepare(`INSERT OR IGNORE INTO system_config (config_key, config_value) VALUES ('company_name', 'Production Cosmétique')`),
      DB.prepare(`INSERT OR IGNORE INTO system_config (config_key, config_value) VALUES ('timezone', 'Europe/Paris')`)
    ]);
    
    return c.json({ 
      success: true, 
      message: 'Database initialized successfully',
      tables: ['team_config', 'break_config', 'production_data', 'system_config', 'downtime_justifications']
    })
  } catch (error) {
    console.error('❌ DB Init Error:', error)
    return serverError(c, error, 500);}
})

// 🚨 v2.5.11: Endpoint de migration pour ajouter tables/colonnes manquantes
app.post('/api/db-migrate', async (c) => {
  try {
    const { DB } = c.env
    
    if (!DB) {
      return c.json({ success: false, error: 'DB binding not available' }, 503)
    }
    
    const results = []
    
    // 1. Ajouter colonne rework_quantity si manquante
    try {
      await DB.prepare(`ALTER TABLE production_data ADD COLUMN rework_quantity INTEGER DEFAULT NULL`).run()
      results.push('✅ Colonne rework_quantity ajoutée')
    } catch (e) {
      if (getErrorMessage(e).includes('duplicate column')) {
        results.push('ℹ️ Colonne rework_quantity existe déjà')
      } else {
        results.push(`⚠️ rework_quantity: ${getErrorMessage(e)}`)
      }
    }
    
    // 2. Créer table downtime_column_state si manquante
    try {
      await DB.prepare(`
        CREATE TABLE IF NOT EXISTS downtime_column_state (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          production_date DATE NOT NULL,
          hour TEXT NOT NULL,
          team_number INTEGER NOT NULL,
          downtime_minutes REAL DEFAULT NULL,
          quantity_produced INTEGER,
          hourly_objective INTEGER,
          is_justified INTEGER DEFAULT 0,
          justification_text TEXT,
          justification_category TEXT,
          justification_priority TEXT,
          display_text TEXT,
          background_color TEXT,
          text_color TEXT,
          is_blinking INTEGER DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(production_date, hour, team_number)
        )
      `).run()
      results.push('✅ Table downtime_column_state créée')
    } catch (e) {
      results.push(`⚠️ downtime_column_state: ${getErrorMessage(e)}`)
    }
    
    // 3. Créer index manquants
    try {
      await DB.prepare(`CREATE INDEX IF NOT EXISTS idx_downtime_column_state_date_hour_team ON downtime_column_state(production_date, hour, team_number)`).run()
      await DB.prepare(`CREATE INDEX IF NOT EXISTS idx_production_rework ON production_data(rework_quantity)`).run()
      results.push('✅ Index créés')
    } catch (e) {
      results.push(`⚠️ Index: ${getErrorMessage(e)}`)
    }
    
    return c.json({ 
      success: true, 
      message: 'Migrations appliquées avec succès',
      details: results
    })
  } catch (error) {
    console.error('❌ Migration Error:', error)
    return serverError(c, error, 500);}
})
// MIGRÉ vers routes/production.ts: 
// MIGRÉ vers routes/production.ts: // Créer une entrée de production si elle n'existe pas
// MIGRÉ vers routes/production.ts: app.post('/api/production/ensure', async (c) => {
// MIGRÉ vers routes/production.ts:   try {
// MIGRÉ vers routes/production.ts:     const { DB } = c.env
// MIGRÉ vers routes/production.ts:     
// MIGRÉ vers routes/production.ts:     // 🔒 VÉRIFICATION: DB doit être disponible
// MIGRÉ vers routes/production.ts:     if (!DB) {
// MIGRÉ vers routes/production.ts:       console.error('❌ D1 Database binding not available')
// MIGRÉ vers routes/production.ts:       return c.json({
// MIGRÉ vers routes/production.ts:         success: false,
// MIGRÉ vers routes/production.ts:         error: 'Database Unavailable',
// MIGRÉ vers routes/production.ts:         message: 'Le service de base de données D1 n\'est pas configuré.'
// MIGRÉ vers routes/production.ts:       }, 503)
// MIGRÉ vers routes/production.ts:     }
// MIGRÉ vers routes/production.ts:     
// MIGRÉ vers routes/production.ts:     const { date, hour, team_number } = await c.req.json()
// MIGRÉ vers routes/production.ts:     
// MIGRÉ vers routes/production.ts:     // 🔒 VALIDATION: Paramètres requis
// MIGRÉ vers routes/production.ts:     if (!date || !hour || !team_number) {
// MIGRÉ vers routes/production.ts:       console.warn('⚠️ [/api/production/ensure] Missing required parameters:', { date, hour, team_number })
// MIGRÉ vers routes/production.ts:       return c.json({
// MIGRÉ vers routes/production.ts:         success: false,
// MIGRÉ vers routes/production.ts:         error: 'Invalid Request',
// MIGRÉ vers routes/production.ts:         message: 'Les paramètres date, hour et team_number sont requis.'
// MIGRÉ vers routes/production.ts:       }, 400)
// MIGRÉ vers routes/production.ts:     }
// MIGRÉ vers routes/production.ts:     
// MIGRÉ vers routes/production.ts:     // Vérifier si l'entrée existe
// MIGRÉ vers routes/production.ts:     const existing = await DB.prepare(`
// MIGRÉ vers routes/production.ts:       SELECT id FROM production_data 
// MIGRÉ vers routes/production.ts:       WHERE production_date = ? AND hour = ? AND team_number = ?
// MIGRÉ vers routes/production.ts:     `).bind(date, hour, team_number).first()
// MIGRÉ vers routes/production.ts:     
// MIGRÉ vers routes/production.ts:     let entryId;
// MIGRÉ vers routes/production.ts:     if (!existing) {
// MIGRÉ vers routes/production.ts:       // 🔧 v1.1.9: Créer l'entrée vierge avec valeurs NULL (pas 0)
// MIGRÉ vers routes/production.ts:       const result = await DB.prepare(`
// MIGRÉ vers routes/production.ts:         INSERT INTO production_data 
// MIGRÉ vers routes/production.ts:         (production_date, hour, team_number, quantity_produced, quantity_compliant, operator_comment, fabrication_order, batch_number)
// MIGRÉ vers routes/production.ts:         VALUES (?, ?, ?, NULL, NULL, '', '', '')
// MIGRÉ vers routes/production.ts:       `).bind(date, hour, team_number).run()
// MIGRÉ vers routes/production.ts:       
// MIGRÉ vers routes/production.ts:       entryId = result.meta.last_row_id;
// MIGRÉ vers routes/production.ts:       console.log(`✅ [v4.0.78] Nouvelle entrée créée avec ID: ${entryId}`);
// MIGRÉ vers routes/production.ts:     } else {
// MIGRÉ vers routes/production.ts:       entryId = existing.id;
// MIGRÉ vers routes/production.ts:       console.log(`✅ [v4.0.78] Entrée existante avec ID: ${entryId}`);
// MIGRÉ vers routes/production.ts:     }
// MIGRÉ vers routes/production.ts:     
// MIGRÉ vers routes/production.ts:     return c.json({ success: true, id: entryId })
// MIGRÉ vers routes/production.ts:   } catch (error) {
// MIGRÉ vers routes/production.ts:     console.error('❌ [/api/production/ensure] Database error:', error)
// MIGRÉ vers routes/production.ts:     return c.json({
// MIGRÉ vers routes/production.ts:       success: false,
// MIGRÉ vers routes/production.ts:       error: 'Database Error',
// MIGRÉ vers routes/production.ts:       message: 'Erreur lors de la création de l\'entrée de production.'
// MIGRÉ vers routes/production.ts:     }, 500)
// MIGRÉ vers routes/production.ts:   }
// MIGRÉ vers routes/production.ts: })
// MIGRÉ vers routes/production.ts: 
// 🛡️ v4.0.66: ROUTES AUTO-RÉPARATRICES - Initialisation Base de Données
// Ces routes permettent au serveur de créer/réparer automatiquement les tables

// Route 1: Initialisation complète des tables (CREATE TABLE IF NOT EXISTS)
/* DOUBLON MORT (C2) : seconde définition de POST /api/db-init jamais atteinte — Hono retient la première définition (~L3656, complète). Conservé en commentaire historique, ne pas réactiver.
app.post('/api/db-init', async (c) => {
  try {
    const session = c.get('session')
    if (!session) {
      return c.json({ success: false, error: 'D1 session non disponible' }, 503)
    }

    console.log('🔧 [db-init] Initialisation tables production_data...')

    // Créer table production_data avec TOUS les champs
    await session.prepare(`
      CREATE TABLE IF NOT EXISTS production_data (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        hour TEXT NOT NULL,
        team_number INTEGER NOT NULL,
        quantity_produced TEXT,
        quantity_compliant TEXT,
        downtime_minutes REAL DEFAULT NULL,
        operator_comment TEXT DEFAULT '',
        fabrication_order TEXT DEFAULT '',
        batch_number TEXT DEFAULT '',
        hourly_objective INTEGER DEFAULT 2400,
        downtime_justified INTEGER DEFAULT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(date, hour, team_number)
      )
    `).run()

    console.log('✅ [db-init] Table production_data créée/vérifiée')

    // Créer table downtime_justifications
    await session.prepare(`
      CREATE TABLE IF NOT EXISTS downtime_justifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        hour TEXT NOT NULL,
        team_number INTEGER NOT NULL,
        category TEXT NOT NULL,
        reason TEXT NOT NULL,
        duration_minutes REAL NOT NULL,
        priority TEXT DEFAULT 'medium',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `).run()

    console.log('✅ [db-init] Table downtime_justifications créée/vérifiée')

    // Créer index pour performance
    await session.prepare(`
      CREATE INDEX IF NOT EXISTS idx_production_date ON production_data(date)
    `).run()

    await session.prepare(`
      CREATE INDEX IF NOT EXISTS idx_production_date_team ON production_data(date, team_number)
    `).run()

    await session.prepare(`
      CREATE INDEX IF NOT EXISTS idx_justifications_date ON downtime_justifications(date)
    `).run()

    console.log('✅ [db-init] Index créés')

    return c.json({ 
      success: true, 
      message: 'Base de données initialisée avec succès',
      tables_created: ['production_data', 'downtime_justifications'],
      indexes_created: 3
    })

  } catch (error) {
    console.error('❌ [db-init] Erreur:', error)
    return serverError(c, error, 500);}
})
*/

// Route 2: Migration des colonnes manquantes (ALTER TABLE ADD COLUMN)
/* DOUBLON MORT (C2) : seconde définition de POST /api/db-migrate jamais atteinte — Hono retient la première définition (~L3800). Conservé en commentaire historique, ne pas réactiver.
app.post('/api/db-migrate', async (c) => {
  try {
    const session = c.get('session')
    if (!session) {
      return c.json({ success: false, error: 'D1 session non disponible' }, 503)
    }

    console.log('🔧 [db-migrate] Migration colonnes manquantes...')

    const migrations = []

    // Liste des colonnes à vérifier/ajouter
    const requiredColumns = [
      { name: 'hourly_objective', type: 'INTEGER DEFAULT 2400' },
      { name: 'downtime_justified', type: 'INTEGER DEFAULT NULL' },
      { name: 'fabrication_order', type: 'TEXT DEFAULT \'\'' },
      { name: 'batch_number', type: 'TEXT DEFAULT \'\'' },
      { name: 'updated_at', type: 'DATETIME DEFAULT CURRENT_TIMESTAMP' }
    ]

    // Récupérer colonnes existantes
    const tableInfo = await session.prepare(`
      PRAGMA table_info(production_data)
    `).all()

    const existingColumns = tableInfo.results.map((col: any) => col.name)
    console.log('📋 [db-migrate] Colonnes existantes:', existingColumns)

    // Ajouter colonnes manquantes
    for (const col of requiredColumns) {
      if (!existingColumns.includes(col.name)) {
        try {
          await session.prepare(`
            ALTER TABLE production_data ADD COLUMN ${col.name} ${col.type}
          `).run()
          
          migrations.push(`Ajouté: ${col.name}`)
          console.log(`✅ [db-migrate] Colonne ${col.name} ajoutée`)
        } catch (e) {
          // Colonne existe déjà ou erreur SQL
          console.warn(`⚠️ [db-migrate] Impossible d'ajouter ${col.name}:`, getErrorMessage(e))
        }
      } else {
        console.log(`✓ [db-migrate] Colonne ${col.name} existe déjà`)
      }
    }

    if (migrations.length === 0) {
      return c.json({ 
        success: true, 
        message: 'Aucune migration nécessaire, schéma à jour',
        migrations: []
      })
    }

    return c.json({ 
      success: true, 
      message: `${migrations.length} colonne(s) ajoutée(s)`,
      migrations
    })

  } catch (error) {
    console.error('❌ [db-migrate] Erreur:', error)
    return serverError(c, error, 500);}
})
*/

// 🔥 v4.0.10: Health check endpoint pour DatabaseManager
// 🎁 v4.0.84: Route pour obtenir les liens de backup
app.get('/api/backups', (c) => {
  const baseUrl = new URL(c.req.url).origin
  return c.json({
    version: '4.0.84',
    date: '2025-11-06',
    backups: {
      full: {
        name: 'FULL (COMPLET)',
        size: '103 MB',
        description: 'Application complète avec node_modules + dist - Prêt à déployer',
        url: `${baseUrl}/static/webapp_v4.0.84_FULL_WITH_MODULES.tar.gz`,
        includes: [
          'node_modules/ (toutes les dépendances)',
          'dist/ (build compilé prêt à déployer)',
          'src/ (code source backend TypeScript)',
          'public/static/ (code source frontend JavaScript)',
          'migrations/ (schémas database)',
          'Configuration files (package.json, wrangler.jsonc, etc.)',
          'Git history (.git/)'
        ],
        installation: [
          'tar -xzf webapp_v4.0.84_FULL_WITH_MODULES.tar.gz',
          'cd webapp',
          'npm run dev:d1  # Démarrage immédiat !'
        ],
        recommended: true
      },
      light: {
        name: 'LÉGER (Source uniquement)',
        size: '5.6 MB',
        description: 'Code source uniquement - Requiert npm install',
        url: `${baseUrl}/static/webapp_v4.0.84_COMPLETE.tar.gz`,
        includes: [
          'src/ (code source backend)',
          'public/static/ (code source frontend)',
          'migrations/ (schémas database)',
          'Configuration files',
          'Git history (.git/)'
        ],
        excludes: [
          'node_modules/ (à installer avec npm install)',
          'dist/ (à compiler avec npm run build)'
        ],
        installation: [
          'tar -xzf webapp_v4.0.84_COMPLETE.tar.gz',
          'cd webapp',
          'npm install',
          'npm run build',
          'npm run dev:d1'
        ],
        recommended: false
      }
    },
    fixes: [
      '"00" reset bug - Préservation des doubles zéros',
      '"1500" → "150" bug - Correction parsing valeurs',
      'Empty cells auto-fill bug - Cases vides restent vides',
      'Infinite loop AUTO-FIX - Boutons justification réactifs'
    ],
    improvements: [
      'Backend modularisation (src/routes/production.ts)',
      'BPF/GMP compliance (CHECK constraints + audit trail)',
      'Database triggers automatiques',
      'API routes pour audit trail'
    ],
    download_page: `${baseUrl}/static/download-backup.html`
  })
})

app.get('/api/health', async (c) => {
  try {
    const session = c.get('session')
    if (!session) {
      return c.json({ 
        status: 'error', 
        database: 'offline',
        message: 'D1 session non disponible' 
      }, 503)
    }
    
    // Test simple: vérifier que la table existe
    const result = await session.prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='production_data' LIMIT 1"
    ).first()
    
    if (result) {
      return c.json({ 
        status: 'ok', 
        database: 'online',
        timestamp: new Date().toISOString() 
      })
    } else {
      return c.json({ 
        status: 'error', 
        database: 'offline',
        message: 'Table production_data not found' 
      }, 503)
    }
  } catch (error) {
    return serverError(c, error, 503);}
})

// 🌐 v2.9.18: Cross-Device Sync API
// Vérifie le statut de synchronisation
app.post('/api/production/sync/status', async (c) => {
  try {
    const db = c.get('session') || c.env.DB
    
    // Récupérer la dernière modification
    const result = await db.prepare(`
      SELECT MAX(updated_at) as lastModified
      FROM production_data
    `).first()
    
    return c.json({
      success: true,
      lastModified: result?.lastModified || null,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('[API] Erreur sync/status:', error)
    return serverError(c, error, 500);}
})

// Vérifie s'il y a des changements depuis la dernière sync
app.post('/api/production/sync/check', async (c) => {
  try {
    const { deviceId, lastSyncTime } = await c.req.json()
    const db = c.get('session') || c.env.DB
    
    // Récupérer les changements depuis lastSyncTime
    const changes = await db.prepare(`
      SELECT * FROM production_data
      WHERE updated_at > ?
      ORDER BY updated_at ASC
    `).bind(lastSyncTime ? new Date(lastSyncTime).toISOString() : '1970-01-01').all()
    
    return c.json({
      success: true,
      hasChanges: changes.results.length > 0,
      changes: changes.results || [],
      count: changes.results.length
    })
  } catch (error) {
    console.error('[API] Erreur sync/check:', error)
    return serverError(c, error, 500);}
})

// Envoie les changements locaux au cloud
app.post('/api/production/sync/push', async (c) => {
  try {
    const { deviceId, changes } = await c.req.json()
    const db = c.get('session') || c.env.DB
    
    let syncedCount = 0
    
    // 🔥 v2.9.19: Appliquer chaque changement (avec résolution de conflit)
    for (const change of changes) {
      const { id, data, timestamp } = change
      
      // 🔧 v2.9.19 FIX: Utiliser l'ID de production directement (id est dans data.id)
      const productionId = data.id || id
      
      if (!productionId) {
        console.warn('[API] sync/push: Changement ignoré (pas d\'ID)', change)
        continue
      }
      
      // Vérifier si une version plus récente existe
      const existing = await db.prepare(`
        SELECT updated_at FROM production_data WHERE id = ?
      `).bind(productionId).first()
      
      // Last-Write-Wins: appliquer seulement si plus récent
      if (!existing || new Date(timestamp) > new Date(existing.updated_at as string)) {
        // 🔥 v4.1.5: ROOT CAUSE FIX - NE PAS écraser impactTRS/impactTRG si non fournis
        // PROBLÈME: Frontend ne connaît pas ces colonnes, les laisser inchangées
        // SOLUTION: UPDATE partiel - omettre impactTRS/impactTRG du SET
        // Ils sont gérés UNIQUEMENT par /api/downtime-justifications
        // 🔥 v10.2.1: NE PLUS ÉCRIRE operator_comment dans production_data
        await db.prepare(`
          UPDATE production_data
          SET quantity_produced = ?,
              quantity_compliant = ?,
              fabrication_order = ?,
              batch_number = ?,
              updated_at = ?
          WHERE id = ?
        `).bind(
          data.produced ?? data.quantity_produced ?? null,
          data.compliant ?? data.quantity_compliant ?? null,
          data.fabrication_order ?? '',
          data.batch_number ?? '',
          new Date(timestamp).toISOString(),
          productionId
        ).run()
        
        console.log(`✅ [v4.1.5] sync/push: production_data UPDATE (impactTRS/impactTRG PRÉSERVÉS)`)
        
        syncedCount++
      }
    }
    
    return c.json({
      success: true,
      synced: syncedCount,
      total: changes.length
    })
  } catch (error) {
    console.error('[API] Erreur sync/push:', error)
    return serverError(c, error, 500);}
})

// 🔥 v4.0.49c: Routes alias avec query parameters pour compatibilité
// Route: /api/production/data?date=YYYY-MM-DD
app.get('/api/production/data', async (c) => {
  const date = c.req.query('date')
  if (!date) {
    return c.json({ success: false, error: 'Missing date parameter' }, 400)
  }
  // Rediriger vers la route principale
  return c.redirect(`/api/production/${date}`)
})

// Route: /api/production/entries?date=YYYY-MM-DD
app.get('/api/production/entries', async (c) => {
  const date = c.req.query('date')
  if (!date) {
    return c.json({ success: false, error: 'Missing date parameter' }, 400)
  }
  // Rediriger vers la route principale
  return c.redirect(`/api/production/${date}`)
})

// 🔄 v4.0.119: Route GET /api/production/:date SUPPRIMÉE (dupliquée)
// Cette route est gérée par le module production routes
// Voir: src/routes/production.ts - GET /:date

// Schéma de validation pour les routes de production
const productionUpdateSchema = z.object({
  // 🔧 v1.0.5: quantity_produced peut être STRING ("00") ou NUMBER
  quantity_produced: z.union([z.number().min(0), z.string()]).optional(),
  quantity_compliant: z.union([z.number().min(0), z.string()]).optional(),
  operator_comment: z.string().optional(),
  fabrication_order: z.string().optional(),
  batch_number: z.string().optional(),
  hourlyTarget: z.number().min(0).optional(),
  downtime_minutes: z.number().min(0).optional(),  // 🔧 v1.0.5: Recevoir downtime calculé par frontend
  downtime_justified: z.number().min(0).max(1).optional(),  // 0 = non justifié, 1 = justifié
  production_date: z.string().optional()  // 🔧 v4.0.78: Nécessaire pour résoudre les IDs temporaires
})

// 🔥 v4.0.49g + v4.0.236: Obtenir une ligne de production par ID (pour détection changements)
// IMPORTANT: Cette route doit être AVANT /:date pour éviter les conflits
app.get('/api/production/row/:id', async (c) => {
  try {
    const session = c.get('session')
    if (!session) {
      throw new Error('D1 session non disponible');
    }
    const id = c.req.param('id')
    
    const result = await session.prepare(`
      SELECT 
        id,
        hour,
        team_number,
        -- 🔧 v1.0.7: Nettoyer .0 et virgules lors de la lecture
        CASE 
          WHEN quantity_produced = '00' THEN '00'
          WHEN quantity_produced IS NULL OR quantity_produced = '' THEN NULL
          WHEN quantity_produced LIKE '%.%' OR quantity_produced LIKE '%,%' THEN 
            CAST(CAST(REPLACE(REPLACE(quantity_produced, ',', '.'), ' ', '') AS REAL) AS INTEGER)
          ELSE quantity_produced
        END AS quantity_produced,
        CASE 
          WHEN quantity_compliant = '00' THEN '00'
          WHEN quantity_compliant IS NULL OR quantity_compliant = '' THEN NULL
          WHEN quantity_compliant LIKE '%.%' OR quantity_compliant LIKE '%,%' THEN 
            CAST(CAST(REPLACE(REPLACE(quantity_compliant, ',', '.'), ' ', '') AS REAL) AS INTEGER)
          ELSE quantity_compliant
        END AS quantity_compliant,
        -- quantity_rejected n'existe pas, calculé dynamiquement côté frontend
        downtime_minutes,
        operator_comment,
        fabrication_order,
        batch_number,
        created_at,
        updated_at
      FROM production_data 
      WHERE id = ?
    `).bind(id).first()
    
    if (!result) {
      return c.json({ success: false, error: 'Record not found' }, 404)
    }
    
    return c.json({ success: true, data: result })
  } catch (error) {
    console.error('D1 Error:', error);
    return c.json({
      success: false,
      error: 'Database Unavailable',
      message: 'Le service de base de données D1 est inaccessible.'
    }, 503);
  }
})

// 🔄 v4.0.119: Route PUT /api/production/:id SUPPRIMÉE (dupliquée)
// Cette route est gérée par le module production routes
// Voir: src/routes/production.ts - PUT /:id

// Schéma de validation pour emergency-save
const emergencySaveSchema = z.object({
  id: z.number(),
  quantity_produced: z.number().min(0).nullable().optional(),
  quantity_compliant: z.number().min(0).nullable().optional(),
  operator_comment: z.string().optional(),
  fabrication_order: z.string().optional(),
  batch_number: z.string().optional(),
  hourlyTarget: z.number().min(0).optional(),
  field: z.string().optional(),
  value: z.any().optional(),
  timestamp: z.number().optional(),
  emergency: z.boolean().optional()
})

// ❌ v4.0.177: ENDPOINT SUPPRIMÉ - Migration vers /api/downtime-justifications
// Raison: Colonne downtime_justified supprimée (migration 0016)
// Utiliser: POST /api/downtime-justifications pour nouveau système atomique

// 🚨 v4.0.96: ENDPOINT D'URGENCE - Récupération de données corrompues
// Utilise les données historiques des logs pour restaurer les valeurs correctes
app.post('/api/emergency/recover-data', async (c) => {
  const session = c.get('session') || c.env.DB;
  if (!session) {
    console.error('❌ [POST /api/emergency/recover-data] D1 session non disponible');
    return c.json({ success: false, error: 'Database Unavailable' }, 503);
  }

  try {
    const { date, team, confirm } = await c.req.json();

    // Sécurité: Confirmation obligatoire
    if (!confirm) {
      return c.json({
        success: false,
        error: 'Confirmation required',
        help: 'Set confirm: true to execute recovery'
      }, 400);
    }

    // Validation des paramètres
    if (!date || !team) {
      return c.json({
        success: false,
        error: 'Missing required parameters',
        required: ['date', 'team', 'confirm']
      }, 400);
    }

    console.log(`🚨 [v4.0.96 EMERGENCY RECOVERY] Début récupération pour ${date}, Équipe ${team}`);

    // 📊 DONNÉES HISTORIQUES (7 Novembre 2025, Équipe 1)
    // Source: Logs applicatifs fournis par l'utilisateur
    const logRecoveryData: Record<string, { quantity_produced: number; downtime_minutes: number; quantity_compliant: number }> = {
      '05h-06h': { quantity_produced: 1503, downtime_minutes: 22.425, quantity_compliant: 1503 },
      '06h-07h': { quantity_produced: 149, downtime_minutes: 56.275, quantity_compliant: 149 },
      '07h-08h': { quantity_produced: 1498, downtime_minutes: 22.55, quantity_compliant: 1498 },
      '08h-09h': { quantity_produced: 2, downtime_minutes: 59.95, quantity_compliant: 2 },
      '09h-10h': { quantity_produced: 1499, downtime_minutes: 22.525, quantity_compliant: 1499 },
      '10h-11h': { quantity_produced: 149, downtime_minutes: 56.275, quantity_compliant: 149 },
      '11h-11h45': { quantity_produced: 1587, downtime_minutes: 5.325, quantity_compliant: 1587 }
    };

    const recoveryResults: Array<{ hour: string; status: string; before: any; after: any }> = [];

    // Itérer sur chaque créneau horaire
    for (const [hour, correctData] of Object.entries(logRecoveryData)) {
      console.log(`🔧 [v4.0.96] Traitement ${hour}...`);

      // Trouver l'entrée existante
      // 🔧 v4.0.127: CAST INTEGER pour retirer .0 des quantités
      const currentRow = await session.prepare(`
        SELECT 
          id, hour, team_number, 
          CASE 
            WHEN quantity_produced = '00' THEN '00'
            WHEN quantity_produced IS NULL OR quantity_produced = '' THEN NULL
            WHEN quantity_produced LIKE '%.%' OR quantity_produced LIKE '%,%' THEN 
              CAST(CAST(REPLACE(REPLACE(quantity_produced, ',', '.'), ' ', '') AS REAL) AS INTEGER)
            ELSE quantity_produced
          END AS quantity_produced,
          CASE 
            WHEN quantity_compliant = '00' THEN '00'
            WHEN quantity_compliant IS NULL OR quantity_compliant = '' THEN NULL
            WHEN quantity_compliant LIKE '%.%' OR quantity_compliant LIKE '%,%' THEN 
              CAST(CAST(REPLACE(REPLACE(quantity_compliant, ',', '.'), ' ', '') AS REAL) AS INTEGER)
            ELSE quantity_compliant
          END AS quantity_compliant,
          downtime_minutes, operator_comment
        FROM production_data
        WHERE production_date = ? AND hour = ? AND team_number = ?
      `).bind(date, hour, parseInt(team)).first();

      if (!currentRow) {
        console.warn(`⚠️ [v4.0.96] Aucune entrée trouvée pour ${hour}, création ignorée`);
        recoveryResults.push({
          hour,
          status: 'SKIPPED',
          before: null,
          after: null
        });
        continue;
      }

      // Sauvegarder état avant
      const before = {
        quantity_produced: currentRow.quantity_produced,
        quantity_compliant: currentRow.quantity_compliant,
        downtime_minutes: currentRow.downtime_minutes,
        operator_comment: currentRow.operator_comment
      };

      // Détecter corruption
      const isCorrupted = 
        currentRow.quantity_produced === null ||
        currentRow.downtime_minutes === 0 ||
        (typeof currentRow.operator_comment === 'string' && currentRow.operator_comment.includes('2400'));

      if (!isCorrupted) {
        console.log(`✅ [v4.0.96] ${hour} - Données OK, pas de récupération nécessaire`);
        recoveryResults.push({
          hour,
          status: 'ALREADY_OK',
          before,
          after: before
        });
        continue;
      }

      // Restaurer données correctes
      // 🔥 v10.2.1: NE PLUS ÉCRIRE operator_comment dans production_data
      await session.prepare(`
        UPDATE production_data
        SET 
          quantity_produced = ?,
          quantity_compliant = ?,
          downtime_minutes = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).bind(
        correctData.quantity_produced,
        correctData.quantity_compliant,
        correctData.downtime_minutes,
        currentRow.id
      ).run();

      console.log(`✅ [v4.0.96] ${hour} - RÉCUPÉRÉ: qty=${correctData.quantity_produced}, dt=${correctData.downtime_minutes}min`);

      recoveryResults.push({
        hour,
        status: 'RECOVERED',
        before,
        after: correctData
      });
    }

    // Statistiques
    const stats = {
      total: recoveryResults.length,
      recovered: recoveryResults.filter(r => r.status === 'RECOVERED').length,
      already_ok: recoveryResults.filter(r => r.status === 'ALREADY_OK').length,
      skipped: recoveryResults.filter(r => r.status === 'SKIPPED').length
    };

    console.log(`✅ [v4.0.96 RECOVERY COMPLETE]`, stats);

    return c.json({
      success: true,
      date,
      team,
      stats,
      details: recoveryResults
    });

  } catch (error) {
    const err = error as Error;
    console.error('❌ [POST /api/emergency/recover-data] Erreur:', err.message);
    return serverError(c, error, 500);
  }
});

// 🔄 v4.0.119: Route POST /api/production/emergency-save SUPPRIMÉE (dupliquée)
// Cette route est gérée par le module production routes
// Voir: src/routes/production.ts - POST /emergency-save

// 🔥 v9.6.10: ENDPOINT NETTOYAGE - Convertir "00" → NULL pour lignes non saisies
// CAUSE RACINE: Des valeurs "00" (string double zéro) ont été sauvegardées à tort
// pour des lignes qui n'ont jamais été saisies par l'opérateur
app.post('/api/emergency/cleanup-double-zero', async (c) => {
  const session = c.get('session') || c.env.DB;
  if (!session) {
    console.error('❌ [POST /api/emergency/cleanup-double-zero] D1 session non disponible');
    return c.json({ success: false, error: 'Database Unavailable' }, 503);
  }

  try {
    const { date, confirm } = await c.req.json();

    // Sécurité: Confirmation obligatoire
    if (!confirm) {
      return c.json({
        success: false,
        error: 'Confirmation required',
        help: 'Set confirm: true to execute cleanup'
      }, 400);
    }

    console.log(`🔥 [v9.6.10 CLEANUP] Début nettoyage "00" → NULL pour ${date || 'toutes les dates'}`);

    // 1. Compter les lignes à nettoyer
    // Le filtre de date est toujours lié via un placeholder (jamais concaténé).
    const dateBindings: string[] = [];
    let countQuery = `
      SELECT COUNT(*) as count FROM production_data 
      WHERE quantity_produced = '00' 
        AND NOT EXISTS (
      SELECT 1 FROM comments_store cs
      WHERE cs.production_date = production_data.production_date
        AND cs.hour_slot = production_data.hour
        AND cs.team_number = production_data.team_number
        AND cs.operator_comment IS NOT NULL
        AND cs.operator_comment != ''
    )
    `;
    if (date) {
      countQuery += ` AND production_data.production_date = ?`;
      dateBindings.push(date);
    }
    
    const countResult = await session.prepare(countQuery).bind(...dateBindings).first();
    const beforeCount = (countResult as any)?.count || 0;
    
    console.log(`📊 [v9.6.10] ${beforeCount} lignes à nettoyer`);

    if (beforeCount === 0) {
      return c.json({
        success: true,
        message: 'Aucune ligne à nettoyer',
        cleaned: 0
      });
    }

    // 2. Nettoyer quantity_produced = '00' → NULL
    let updateQuery1 = `
      UPDATE production_data
      SET quantity_produced = NULL
      WHERE quantity_produced = '00'
        AND NOT EXISTS (
      SELECT 1 FROM comments_store cs
      WHERE cs.production_date = production_data.production_date
        AND cs.hour_slot = production_data.hour
        AND cs.team_number = production_data.team_number
        AND cs.operator_comment IS NOT NULL
        AND cs.operator_comment != ''
    )
    `;
    if (date) {
      updateQuery1 += ` AND production_data.production_date = ?`;
    }
    await session.prepare(updateQuery1).bind(...dateBindings).run();
    
    // 3. Nettoyer quantity_compliant = '00' → NULL
    let updateQuery2 = `
      UPDATE production_data
      SET quantity_compliant = NULL
      WHERE quantity_compliant = '00'
        AND NOT EXISTS (
      SELECT 1 FROM comments_store cs
      WHERE cs.production_date = production_data.production_date
        AND cs.hour_slot = production_data.hour
        AND cs.team_number = production_data.team_number
        AND cs.operator_comment IS NOT NULL
        AND cs.operator_comment != ''
    )
    `;
    if (date) {
      updateQuery2 += ` AND production_data.production_date = ?`;
    }
    await session.prepare(updateQuery2).bind(...dateBindings).run();

    // 4. Vérifier le résultat
    const afterResult = await session.prepare(countQuery).bind(...dateBindings).first();
    const afterCount = (afterResult as any)?.count || 0;
    
    const cleaned = beforeCount - afterCount;
    console.log(`✅ [v9.6.10] Nettoyage terminé: ${cleaned} lignes corrigées`);

    return c.json({
      success: true,
      message: `Nettoyage terminé: ${cleaned} lignes corrigées`,
      before: beforeCount,
      after: afterCount,
      cleaned
    });

  } catch (error) {
    const err = error as Error;
    console.error('❌ [POST /api/emergency/cleanup-double-zero] Erreur:', err.message);
    return serverError(c, error, 500);
  }
});

// ==========================================
// 📊 ROUTES JUSTIFICATIONS D'ARRÊTS
// ==========================================

// Sauvegarder les justifications d'arrêts (multiples causes par heure/équipe)
// 💾 v4.0.92: Sauvegarder justifications (Session D1)
app.post('/api/downtime-justifications', async (c) => {
  // ✅ Utiliser la session D1 avec fallback
  const session = c.get('session') || c.env.DB;
  if (!session) {
    console.error('❌ [POST /api/downtime-justifications v4.0.92] D1 session non disponible');
    return c.json({ success: false, error: 'Database Unavailable' }, 503);
  }

  try {
    const data = await c.req.json();
    
    // 🔧 v4.0.92: Validation stricte
    if (!data.date || !data.hour || !data.team) {
      console.error('❌ [POST /api/downtime-justifications v4.0.92] Données invalides: manque date/hour/team', data);
      return c.json({ success: false, error: 'Missing required fields: date, hour, team' }, 400);
    }

    // Si pas de justifications array, accepter mais retourner succès vide
    if (!Array.isArray(data.justifications)) {
      console.warn('⚠️ [POST /api/downtime-justifications v4.0.92] Format ancien détecté (pas de justifications array)', data);
      return c.json({ success: true, inserted: 0, message: 'No justifications provided' }, 200);
    }

    const { date, hour, team } = data;
    const justifications: JustificationInput[] = data.justifications;

    // 🗑️ v4.0.92: SUPPRIMER LES ANCIENNES JUSTIFICATIONS AVANT D'INSÉRER LES NOUVELLES
    console.log(`🗑️ [v4.0.92] Suppression des anciennes justifications pour ${hour}_${team}...`);
    await session.prepare(
      `DELETE FROM downtime_justifications WHERE production_date = ? AND hour = ? AND team_number = ?`
    ).bind(date, hour, team).run();
    console.log(`✅ [v4.0.92] Anciennes justifications supprimées`);

    // 🎯 v4.0.117: Préparer la requête d'insertion AVEC colonnes type/impactTRS/impactTRG
    const stmt = session.prepare(
      `INSERT INTO downtime_justifications (production_date, hour, team_number, category, reason, duration_minutes, priority, status, type, impactTRS, impactTRG)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    // Créer un batch de requêtes
    const batch = justifications.map((j) => {
      console.log(`💾 [API v4.0.117] Préparation sauvegarde pour ${hour}_${team}: ${j.cause || j.reason} (${j.duration}min, type=${j.type || 'legacy'})`);
      return stmt.bind(
        date,
        hour,
        team,
        j.equipment || j.category,
        j.cause || j.reason,
        j.duration,
        j.priority || 'medium',
        j.status || 'pending',
        j.type || 'legacy',                        // 🎯 v4.0.117: Type (planned/unplanned/legacy)
        j.impactTRS !== undefined ? (j.impactTRS ? 1 : 0) : 1,  // 🎯 v4.0.117: Impact TRS (booléen → integer)
        j.impactTRG !== undefined ? (j.impactTRG ? 1 : 0) : 1   // 🎯 v4.0.117: Impact TRG (booléen → integer)
      );
    });

    // Exécuter toutes les insertions en une seule transaction
    if (batch.length > 0) {
      await session.batch(batch);
      console.log(`✅ [API v4.0.92] ${batch.length} justification(s) sauvegardée(s) en DB pour ${hour}_${team}`);
      
      // Vérifier immédiatement que les données ont été sauvegardées
      const { results: verification } = await session.prepare(
        `SELECT * FROM downtime_justifications WHERE production_date = ? AND hour = ? AND team_number = ?`
      ).bind(date, hour, team).all();
      console.log(`🔎 [API v4.0.92] Vérification: ${verification ? verification.length : 0} justifications trouvées après sauvegarde`);
      
      // 🔥 v4.1.4: ROOT CAUSE FIX - Mettre à jour impactTRS/impactTRG dans production_data
      // PROBLÈME: Les justifications étaient sauvegardées dans downtime_justifications
      // mais production_data gardait impactTRS=1, donc le TRS était calculé avec arrêts justifiés
      
      // Calculer les valeurs agrégées de impactTRS/impactTRG depuis les justifications
      // Si TOUTES les justifications ont impactTRS=0, alors production_data.impactTRS=0
      // Les impacts TRS/TRG sont lus dynamiquement depuis downtime_justifications
      // (les colonnes denormalisees n'existent pas dans production_data apres migration 0025).
      await session.prepare(
        `UPDATE production_data
         SET updated_at = CURRENT_TIMESTAMP
         WHERE production_date = ? AND hour = ? AND team_number = ?`
      ).bind(date, hour, team).run();
    }

    return c.json({ success: true, inserted: batch.length });

  } catch (error) {
    const err = error as Error;
    console.error('❌ [POST /api/downtime-justifications v4.0.92] Erreur:', err.message, err.stack);
    return serverError(c, error, 500);
  }
})

// 🔍 v9.4.4 DEBUG: Endpoint pour inspecter les justifications avec détails impactTRS
app.get('/api/debug/justifications/:date', async (c) => {
  const session = c.get('session') || c.env.DB;
  if (!session) {
    return c.json({ success: false, error: 'Database Unavailable' }, 503);
  }

  try {
    const { date } = c.req.param();
    const query = `SELECT 
      production_date, hour, team_number, category, reason, 
      duration_minutes, type, impactTRS, impactTRG, status, priority
      FROM downtime_justifications 
      WHERE production_date = ?
      ORDER BY hour, team_number`;
    
    const { results } = await session.prepare(query).bind(date).all();
    
    console.log(`🔍 [v9.4.4 DEBUG API] ${results?.length || 0} justifications pour ${date}`);
    results?.forEach((j: any) => {
      console.log(`   → ${j.hour} T${j.team_number}: ${j.category} (type=${j.type}, impactTRS=${j.impactTRS}, impactTRG=${j.impactTRG})`);
    });
    
    return c.json({ 
      success: true, 
      date, 
      count: results?.length || 0,
      justifications: results || [] 
    });
  } catch (error: any) {
    console.error('❌ [API DEBUG] Erreur:', error.message);
    return serverError(c, error, 500);
  }
});

// 📖 v4.0.92: Charger les justifications d'arrêts pour une date (Session D1)
app.get('/api/downtime-justifications/:date', async (c) => {
  // ✅ Utiliser la session D1 avec fallback
  const session = c.get('session') || c.env.DB;
  if (!session) {
    console.error('❌ [GET /api/downtime-justifications v4.0.92] D1 session non disponible');
    return c.json({ success: false, error: 'Database Unavailable' }, 503);
  }

  try {
    const { date } = c.req.param();
    const team = c.req.query('team');
    
    console.log(`🔍 [API v4.0.92] Chargement justifications pour date=${date}, team=${team}`);
    
    let query: string;
    let bindings: (string | number)[];
    
    // Si une équipe est spécifiée, filtrer par équipe
    if (team) {
      query = `SELECT * FROM downtime_justifications WHERE production_date = ? AND team_number = ?`;
      bindings = [date, parseInt(team)];
      console.log(`📊 [API v4.0.92] Filtre par équipe appliqué: team ${team}`);
    } else {
      query = `SELECT * FROM downtime_justifications WHERE production_date = ?`;
      bindings = [date];
      console.log(`📊 [API v4.0.92] Aucun filtre d'équipe, chargement de toutes les équipes`);
    }
    
    const { results } = await session.prepare(query).bind(...bindings).all();
    
    console.log(`✅ [API v4.0.92] ${results ? results.length : 0} justifications chargées depuis DB pour date ${date}`);
    
    if (results && results.length > 0) {
      console.log(`📋 [API v4.0.92] Première justification:`, results[0]);
    }
    
    return c.json({ success: true, justifications: results || [] });

  } catch (error) {
    const err = error as Error;
    console.error('❌ [GET /api/downtime-justifications v4.0.92] Erreur:', err.message);
    return serverError(c, error, 500);
  }
})

// 🗑️ v4.0.92: DELETE /api/downtime-justifications/:date/:hour/:team - Supprimer justification (Session D1)
app.delete('/api/downtime-justifications/:date/:hour/:team', async (c) => {
  // ✅ Utiliser la session D1 avec fallback
  const session = c.get('session') || c.env.DB;
  if (!session) {
    console.error('❌ [DELETE /api/downtime-justifications v4.0.92] D1 session non disponible');
    return c.json({ success: false, error: 'Database Unavailable' }, 503);
  }

  try {
    const { date, hour, team } = c.req.param();
    
    console.log(`🗑️ [API v4.0.92] Suppression justification: date=${date}, hour=${hour}, team=${team}`);
    
    const stmt = session.prepare(`
      DELETE FROM downtime_justifications 
      WHERE production_date = ? AND hour = ? AND team_number = ?
    `);
    
    const result = await stmt.bind(date, hour, parseInt(team)).run();
    
    console.log(`✅ [API v4.0.92] Justification supprimée: ${result.meta.changes} ligne(s)`);
    
    return c.json({ 
      success: true, 
      message: 'Justification deleted successfully',
      deletedCount: result.meta.changes 
    });
    
  } catch (err) {
    const error = err as Error;
    console.error('❌ [DELETE /api/downtime-justifications v4.0.92] Erreur:', error.message);
    return serverError(c, error, 500);
  }
})

// ==========================================
// 📊 ROUTES ÉTAT COLONNE D'ARRÊT (ROBUSTE)
// ==========================================

// Sauvegarder l'état complet d'une cellule d'arrêt
app.post('/api/downtime-state', async (c) => {
  const { DB } = c.env;
  if (!DB) {
    console.error('❌ [POST /api/downtime-state] D1 Database binding not available');
    return c.json({ success: false, error: 'Database Unavailable' }, 503);
  }

  try {
    const data = await c.req.json();
    
    console.log(`💾 [API v2.5.0] Sauvegarde état cellule d'arrêt:`, data);
    
    // UPSERT: Insérer ou mettre à jour si existe déjà
    const stmt = DB.prepare(`
      INSERT INTO downtime_column_state (
        production_date, hour, team_number, 
        downtime_minutes, quantity_produced, hourly_objective,
        is_justified, justification_text, justification_category, justification_priority,
        display_text, background_color, text_color, is_blinking
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(production_date, hour, team_number) 
      DO UPDATE SET
        downtime_minutes = excluded.downtime_minutes,
        quantity_produced = excluded.quantity_produced,
        hourly_objective = excluded.hourly_objective,
        is_justified = excluded.is_justified,
        justification_text = excluded.justification_text,
        justification_category = excluded.justification_category,
        justification_priority = excluded.justification_priority,
        display_text = excluded.display_text,
        background_color = excluded.background_color,
        text_color = excluded.text_color,
        is_blinking = excluded.is_blinking,
        updated_at = CURRENT_TIMESTAMP
    `);

    await stmt.bind(
      data.date,
      data.hour,
      data.team,
      data.downtimeMinutes || 0,
      data.quantityProduced || null,
      data.hourlyObjective || null,
      data.isJustified ? 1 : 0,
      data.justificationText || null,
      data.justificationCategory || null,
      data.justificationPriority || null,
      data.displayText || null,
      data.backgroundColor || null,
      data.textColor || null,
      data.isBlinking ? 1 : 0
    ).run();

    console.log(`✅ [API v2.5.0] État cellule sauvegardé: ${data.hour}_${data.team}`);
    return c.json({ success: true });

  } catch (error) {
    const err = error as Error;
    console.error('❌ [POST /api/downtime-state] Erreur:', err.message);
    return serverError(c, error, 500);
  }
})

// Charger l'état complet de toutes les cellules d'arrêt pour une date
app.get('/api/downtime-state/:date', async (c) => {
  const { DB } = c.env;
  if (!DB) {
    console.error('❌ [GET /api/downtime-state] D1 Database binding not available');
    return c.json({ success: false, error: 'Database Unavailable' }, 503);
  }

  try {
    const { date } = c.req.param();
    const team = c.req.query('team');
    
    console.log(`🔍 [API v2.5.0] Chargement état cellules pour date=${date}, team=${team || 'all'}`);
    
    let query: string;
    let bindings: (string | number)[];
    
    if (team && team !== 'all') {
      query = `SELECT * FROM downtime_column_state WHERE production_date = ? AND team_number = ?`;
      bindings = [date, parseInt(team)];
    } else {
      query = `SELECT * FROM downtime_column_state WHERE production_date = ?`;
      bindings = [date];
    }
    
    const { results } = await DB.prepare(query).bind(...bindings).all();
    
    console.log(`✅ [API v2.5.0] ${results ? results.length : 0} états de cellules chargés`);
    
    return c.json({ success: true, states: results || [] });

  } catch (error) {
    const err = error as Error;
    console.error('❌ [GET /api/downtime-state] Erreur:', err.message);
    return serverError(c, error, 500);
  }
})

// Obtenir les 3 arrêts les plus longs
app.get('/api/top-downtimes/:date', async (c) => {
  const { DB } = c.env
  const date = c.req.param('date')
  
  const result = await DB.prepare(`
    SELECT 
      pd.hour,
      pd.team_number,
      pd.downtime_minutes,
      cs.operator_comment as operator_comment
    FROM production_data pd
    LEFT JOIN comments_store cs
      ON cs.production_date = pd.production_date
      AND cs.hour_slot = pd.hour
      AND cs.team_number = pd.team_number
    WHERE pd.production_date = ? AND pd.downtime_minutes > 0
    ORDER BY pd.downtime_minutes DESC
    LIMIT 3
  `).bind(date).all()
  
  return c.json({
    success: true,
    data: result.results
  })
})

// 🔄 v4.0.119: Route RESET déplacée vers src/routes/production.ts
// Cette route est maintenant gérée par le module production routes
// Voir: src/routes/production.ts - POST /api/production/reset/:date
// 
// La route ci-dessous est commentée pour éviter les conflits de routage
// L'implémentation dans production.ts utilise directement c.env.DB pour compatibilité locale
/*
app.post('/api/production/reset/:date', async (c) => {
  try {
    const session = c.get('session') || c.env.DB;
    if (!session) {
      throw new Error('D1 session non disponible');
    }
    
    const date = c.req.param('date');
    console.log(`[API Reset v4.0.92] Début de la réinitialisation pour la date: ${date}`);

    const result = await session.prepare(`
      UPDATE production_data 
      SET 
        quantity_produced = NULL,
        quantity_compliant = NULL,
        downtime_minutes = 0,
        operator_comment = '',
        fabrication_order = '',
        batch_number = '',
        rework_quantity = 0,
        downtime_justified = 0,
        updated_at = CURRENT_TIMESTAMP
      WHERE production_date = ?
    `).bind(date).run();

    const justifResult = await session.prepare(`
      DELETE FROM downtime_justifications WHERE production_date = ?
    `).bind(date).run();

    console.log(`[API Reset v4.0.92] Succès: ${result.meta.changes} lignes de production et ${justifResult.meta.changes} justifications réinitialisées.`);
    
    return c.json({
      success: true,
      message: `${result.meta.changes} enregistrements réinitialisés pour le ${date}`,
      rowsAffected: result.meta.changes,
      justificationsCleared: justifResult.meta.changes
    });

  } catch (error) {
    console.error('❌ [API Reset v4.0.92] Erreur lors de la réinitialisation:', error);
    return serverError(c, error, 500);
  }
})
*/

// 💾 v4.0.92: Sauvegarder quantité reprise (Session D1)
app.post('/api/production/save-rework', async (c) => {
  try {
    // ✅ Utiliser la session D1 avec fallback
    const session = c.get('session') || c.env.DB;
    if (!session) {
      throw new Error('D1 session non disponible');
    }
    
    const { date, hour, team_number, rework_quantity } = await c.req.json();
    
    console.log(`[API Rework v4.0.92] Sauvegarde quantité reprise: ${rework_quantity} pour ${date} ${hour} équipe ${team_number}`);
    
    // Mettre à jour la quantité de reprise
    const result = await session.prepare(`
      UPDATE production_data 
      SET 
        rework_quantity = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE production_date = ? AND hour = ? AND team_number = ?
    `).bind(
      rework_quantity || 0,
      date,
      hour,
      team_number
    ).run();
    
    console.log(`[API Rework v4.0.92] Succès: ${result.meta?.changes || 0} ligne(s) mise(s) à jour`);
    
    return c.json({ 
      success: true,
      message: 'Quantité reprise sauvegardée',
      rowsAffected: result.meta?.changes || 0
    });
  } catch (error) {
    console.error('❌ [API Rework v4.0.92] Erreur D1:', error);
    return c.json({ 
      success: false,
      error: 'Database Unavailable',
      message: 'Le service de base de données D1 est inaccessible.'
    }, 503);
  }
})



// 🔍 v4.0.93: API de Diagnostic des Données (Vérifier formats heures)
app.get('/api/production/repair/check-hour-formats', async (c) => {
  try {
    const session = c.get('session') || c.env.DB;
    if (!session) {
      throw new Error('D1 session non disponible');
    }
    
    console.log('🔍 [API Repair v4.0.93] Diagnostic des formats d\'heures...');

    // Formats legacy à vérifier
    const legacyFormats = [
      '05:00', '06:00', '07:00', '08:00', '09:00', '10:00', '11:00', '12:00',
      '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00',
      '05:00-06:00', '06:00-07:00', '07:00-08:00', '08:00-09:00', '09:00-10:00',
      '10:00-11:00', '11:00-12:00', '12:00-13:00', '13:00-14:00', '14:00-15:00',
      '15:00-16:00', '16:00-17:00', '17:00-18:00', '18:00-19:00', '19:00-20:00',
      '20:00-21:00', '21:00-22:00'
    ];

    const report: Record<string, number> = {};
    let totalLegacy = 0;

    for (const format of legacyFormats) {
      const count = await session.prepare(
        `SELECT COUNT(*) as count FROM production_data WHERE hour = ?`
      ).bind(format).first();
      
      const num = (count as any)?.count || 0;
      if (num > 0) {
        report[format] = num;
        totalLegacy += num;
      }
    }
    
    console.log(`✅ [API Repair v4.0.93] Diagnostic terminé: ${totalLegacy} lignes avec format legacy trouvées`);
    return c.json({
      success: true,
      total_legacy_rows: totalLegacy,
      formats_found: report,
      message: totalLegacy > 0 
        ? `${totalLegacy} ligne(s) avec format legacy détectée(s). Utilisez POST /api/production/repair/normalize-hour-formats pour nettoyer.`
        : 'Aucune ligne avec format legacy. Base de données propre !'
    });

  } catch (error) {
    console.error('❌ [API Repair v4.0.93] Erreur diagnostic:', error);
    return serverError(c, error, 500);
  }
});

// 🔧 v4.0.93: API de Nettoyage des Données (Normalisation format heures)
app.post('/api/production/repair/normalize-hour-formats', async (c) => {
  try {
    const session = c.get('session') || c.env.DB;
    if (!session) {
      throw new Error('D1 session non disponible');
    }
    
    console.log('🔧 [API Repair v4.0.93] Début de la normalisation des formats d\'heures...');

    // Liste de toutes les conversions HH:MM → HHh-HHh
    const hourMappings: Record<string, string> = {
      '05:00': '05h-06h', '06:00': '06h-07h', '07:00': '07h-08h',
      '08:00': '08h-09h', '09:00': '09h-10h', '10:00': '10h-11h',
      '11:00': '11h-12h', '12:00': '12h-13h', '13:00': '13h-14h',
      '14:00': '14h-15h', '15:00': '15h-16h', '16:00': '16h-17h',
      '17:00': '17h-18h', '18:00': '18h-19h', '19:00': '19h-20h',
      '20:00': '20h-21h', '21:00': '21h-22h',
      // Formats HH:MM-HH:MM
      '05:00-06:00': '05h-06h', '06:00-07:00': '06h-07h', '07:00-08:00': '07h-08h',
      '08:00-09:00': '08h-09h', '09:00-10:00': '09h-10h', '10:00-11:00': '10h-11h',
      '11:00-12:00': '11h-12h', '12:00-13:00': '12h-13h', '13:00-14:00': '13h-14h',
      '14:00-15:00': '14h-15h', '15:00-16:00': '15h-16h', '16:00-17:00': '16h-17h',
      '17:00-18:00': '17h-18h', '18:00-19:00': '18h-19h', '19:00-20:00': '19h-20h',
      '20:00-21:00': '20h-21h', '21:00-22:00': '21h-22h'
    };

    let totalDeleted = 0;
    let totalUpdated = 0;

    for (const [oldHour, newHour] of Object.entries(hourMappings)) {
      // 1. Trouver les lignes "legacy" (ex: 05:00 ou 05:00-06:00)
      const legacyRows = await session.prepare(
        `SELECT * FROM production_data WHERE hour = ?`
      ).bind(oldHour).all();

      if (legacyRows.results && legacyRows.results.length > 0) {
        console.log(`🔍 [API Repair v4.0.93] Trouvé ${legacyRows.results.length} ligne(s) avec format legacy "${oldHour}"`);
      }

      for (const legacyRow of (legacyRows.results || [])) {
        // 2. Vérifier si une ligne "moderne" (05h-06h) existe déjà pour ce jour/équipe
        const modernRow = await session.prepare(
          `SELECT id FROM production_data WHERE production_date = ? AND hour = ? AND team_number = ?`
        ).bind(legacyRow.production_date, newHour, legacyRow.team_number).first();

        if (modernRow) {
          // 3. Si doublon : supprimer la ligne legacy (05:00)
          await session.prepare(`DELETE FROM production_data WHERE id = ?`).bind(legacyRow.id).run();
          totalDeleted++;
          console.log(`🗑️ [API Repair v4.0.93] Doublon supprimé: ${oldHour} → ${newHour} (date: ${legacyRow.production_date}, équipe: ${legacyRow.team_number})`);
        } else {
          // 4. Si pas de doublon : mettre à jour la ligne legacy (05:00 → 05h-06h)
          await session.prepare(
            `UPDATE production_data SET hour = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`
          ).bind(newHour, legacyRow.id).run();
          totalUpdated++;
          console.log(`🔄 [API Repair v4.0.93] Ligne mise à jour: ${oldHour} → ${newHour} (date: ${legacyRow.production_date}, équipe: ${legacyRow.team_number})`);
        }
      }
    }
    
    console.log(`✅ [API Repair v4.0.93] Normalisation terminée: ${totalDeleted} doublons supprimés, ${totalUpdated} lignes mises à jour.`);
    return c.json({
      success: true,
      message: `Normalisation terminée avec succès`,
      deleted_count: totalDeleted,
      updated_count: totalUpdated
    });

  } catch (error) {
    console.error('❌ [API Repair v4.0.93] Erreur normalisation:', error);
    return serverError(c, error, 500);
  }
});

// Configuration des équipes
app.get('/api/config/teams', async (c) => {
  const { DB } = c.env
  
  const result = await DB.prepare(`
    SELECT * FROM team_config ORDER BY team_number ASC
  `).all()
  
  return c.json({
    success: true,
    data: result.results
  })
})

app.post('/api/config/teams', async (c) => {
  const { DB } = c.env
  const teams = await c.req.json()
  
  // Supprimer les anciennes configurations
  await DB.prepare('DELETE FROM team_config').run()
  
  // Insérer les nouvelles
  for (const team of teams) {
    await DB.prepare(`
      INSERT INTO team_config (team_number, start_time, end_time)
      VALUES (?, ?, ?)
    `).bind(team.team_number, team.start_time, team.end_time).run()
  }
  
  return c.json({ success: true })
})

// Configuration des pauses
app.get('/api/config/breaks', async (c) => {
  const { DB } = c.env
  
  const result = await DB.prepare(`
    SELECT * FROM break_config ORDER BY break_time ASC
  `).all()
  
  return c.json({
    success: true,
    data: result.results
  })
})

app.post('/api/config/breaks', async (c) => {
  const { DB } = c.env
  const breaks = await c.req.json()
  
  // Supprimer les anciennes configurations
  await DB.prepare('DELETE FROM break_config').run()
  
  // Insérer les nouvelles
  for (const breakItem of breaks) {
    await DB.prepare(`
      INSERT INTO break_config (break_time, duration_minutes)
      VALUES (?, ?)
    `).bind(breakItem.break_time, breakItem.duration_minutes).run()
  }
  
  return c.json({ success: true })
})

// 🆕 v2.6.18: API pour les causes d'arrêt personnalisées
app.post('/api/custom-downtime-causes', async (c) => {
  const { DB } = c.env
  const { causeText, category, createdAt } = await c.req.json()
  
  try {
    // Vérifier si la cause existe déjà
    const existing = await DB.prepare(`
      SELECT id FROM custom_downtime_causes 
      WHERE LOWER(cause_text) = LOWER(?) AND category = ? AND is_active = 1
    `).bind(causeText, category).first()
    
    if (existing) {
      return c.json({ success: false, error: 'Cause déjà existante' }, 400)
    }
    
    // Insérer la nouvelle cause
    const result = await DB.prepare(`
      INSERT INTO custom_downtime_causes (cause_text, category, created_at, created_by)
      VALUES (?, ?, ?, ?)
    `).bind(causeText, category, createdAt, 'operator').run()
    
    return c.json({ 
      success: true, 
      id: result.meta.last_row_id,
      message: 'Cause ajoutée avec succès'
    })
  } catch (error) {
    console.error('❌ Erreur sauvegarde cause personnalisée:', error)
    return serverError(c, error, 500);}
})

app.get('/api/custom-downtime-causes', async (c) => {
  const { DB } = c.env
  const category = c.req.query('category')
  
  try {
    let query = `SELECT * FROM custom_downtime_causes WHERE is_active = 1`
    const params = []
    
    if (category) {
      query += ` AND category = ?`
      params.push(category)
    }
    
    query += ` ORDER BY created_at DESC`
    
    const result = await DB.prepare(query).bind(...params).all()
    
    return c.json({ 
      success: true, 
      causes: result.results 
    })
  } catch (error) {
    console.error('❌ Erreur chargement causes personnalisées:', error)
    return serverError(c, error, 500);}
})

app.delete('/api/custom-downtime-causes/:id', async (c) => {
  const { DB } = c.env
  const id = c.req.param('id')
  
  try {
    // Soft delete
    await DB.prepare(`
      UPDATE custom_downtime_causes 
      SET is_active = 0 
      WHERE id = ?
    `).bind(id).run()
    
    return c.json({ success: true, message: 'Cause supprimée' })
  } catch (error) {
    console.error('❌ Erreur suppression cause:', error)
    return serverError(c, error, 500);}
})



// ==========================================
// 🗑️ ROUTES KV SUPPRIMÉES
// Utilisation de D1 comme seule source de données
// ==========================================

// 🧪 v2.6.15: PAGE DE TEST POUR DIAGNOSTIC DES JAUGES (SANS AUTHENTIFICATION)
app.get('/test-gauges', (c) => {
  // 🔥 v2.8.4: Headers no-cache agressifs
  c.header('Cache-Control', 'no-cache, no-store, must-revalidate, max-age=0')
  c.header('Pragma', 'no-cache')
  c.header('Expires', '0')
  
  return c.html(`
    <!DOCTYPE html>
    <html lang="fr">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>🧪 Test Diagnostic - Jauges TRS/TRG</title>
      <link rel="stylesheet" href="/static/tailwind-output.css">
      <link href="/static/vendor/fontawesome/css/all.min.css" rel="stylesheet">
      <link href="/static/style.css?v=${Date.now()}" rel="stylesheet">
      <style>
        body { 
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          min-height: 100vh;
          padding: 2rem;
        }
        .test-container {
          max-width: 1200px;
          margin: 0 auto;
          background: white;
          border-radius: 1rem;
          padding: 2rem;
          box-shadow: 0 20px 60px rgba(0,0,0,0.3);
        }
        .controls {
          display: flex;
          gap: 1rem;
          margin-bottom: 2rem;
          flex-wrap: wrap;
        }
        .controls button {
          padding: 0.75rem 1.5rem;
          border-radius: 0.5rem;
          font-weight: bold;
          transition: all 0.3s;
          border: none;
          cursor: pointer;
        }
        .controls button:hover {
          transform: scale(1.05);
        }
        .debug-panel {
          background: #1e293b;
          color: #10b981;
          font-family: 'Courier New', monospace;
          padding: 1rem;
          border-radius: 0.5rem;
          margin-top: 2rem;
          max-height: 300px;
          overflow-y: auto;
          font-size: 0.875rem;
        }
        .debug-panel .log-entry {
          margin: 0.25rem 0;
        }
        .debug-panel .log-error { color: #ef4444; }
        .debug-panel .log-success { color: #10b981; }
        .debug-panel .log-info { color: #3b82f6; }
        .debug-panel .log-warning { color: #f59e0b; }
      </style>
    </head>
    <body>
      <div class="test-container">
        <h1 class="text-3xl font-bold mb-2 text-gray-800">
          🧪 Diagnostic des Jauges TRS/TRG
        </h1>
        <p class="text-gray-600 mb-6">Test des animations sans authentification - Version 2.6.15</p>
        
        <!-- Contrôles de test -->
        <div class="controls">
          <button id="testTrs0" data-type="trs" data-value="0" style="background: #3b82f6; color: white;">
            TRS → 0%
          </button>
          <button id="testTrs25" data-type="trs" data-value="25" style="background: #8b5cf6; color: white;">
            TRS → 25%
          </button>
          <button id="testTrs50" data-type="trs" data-value="50" style="background: #ec4899; color: white;">
            TRS → 50%
          </button>
          <button id="testTrs75" data-type="trs" data-value="75" style="background: #f59e0b; color: white;">
            TRS → 75%
          </button>
          <button id="testTrs95" data-type="trs" data-value="95" style="background: #10b981; color: white;">
            TRS → 95%
          </button>
          
          <button id="testTrg0" data-type="trg" data-value="0" style="background: #0ea5e9; color: white;">
            TRG → 0%
          </button>
          <button id="testTrg30" data-type="trg" data-value="30" style="background: #06b6d4; color: white;">
            TRG → 30%
          </button>
          <button id="testTrg60" data-type="trg" data-value="60" style="background: #14b8a6; color: white;">
            TRG → 60%
          </button>
          <button id="testTrg90" data-type="trg" data-value="90" style="background: #22c55e; color: white;">
            TRG → 90%
          </button>
          
          <button id="testRandom" style="background: #dc2626; color: white;">
            🎲 Valeurs Aléatoires
          </button>
          
          <button id="clearLogs" style="background: #6b7280; color: white;">
            🗑️ Vider Console
          </button>
        </div>
        
        <!-- Jauges -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <!-- TRS -->
          <div class="bg-gradient-to-br from-blue-50 to-indigo-50 p-6 rounded-xl border border-blue-200">
            <div class="flex items-center justify-between mb-4">
              <div>
                <h4 class="text-lg font-bold text-gray-800">TRS</h4>
                <p class="text-sm text-gray-600">Taux de Rendement Synthétique</p>
              </div>
              <div class="bg-blue-500 p-2 rounded-lg">
                <i class="fas fa-chart-line text-white text-lg"></i>
              </div>
            </div>
            
            <div class="relative w-32 h-32 mx-auto mb-4">
              <div class="trs-gauge-container">
                <svg class="trs-gauge" width="128" height="128" viewBox="0 0 128 128">
                  <circle cx="64" cy="64" r="50" fill="none" stroke="#e5e7eb" stroke-width="8" />
                  <circle cx="64" cy="64" r="50" fill="none" stroke="#3b82f6" stroke-width="8" 
                          stroke-linecap="round" stroke-dasharray="314" stroke-dashoffset="314" 
                          transform="rotate(-90 64 64)" class="trs-progress" />
                  <line x1="64" y1="64" x2="64" y2="20" stroke="#1f2937" stroke-width="2" 
                        stroke-linecap="round" class="trs-needle" transform-origin="64 64" />
                  <circle cx="64" cy="64" r="4" fill="#1f2937" />
                </svg>
                <div class="gauge-labels">
                  <span class="gauge-label-0">0</span>
                  <span class="gauge-label-50">50</span>
                  <span class="gauge-label-100">100</span>
                </div>
              </div>
            </div>
            
            <div class="text-center">
              <div class="text-2xl font-bold text-blue-600" id="trsValue">0.0%</div>
            </div>
          </div>

          <!-- TRG -->
          <div class="bg-gradient-to-br from-emerald-50 to-green-50 p-6 rounded-xl border border-emerald-200">
            <div class="flex items-center justify-between mb-4">
              <div>
                <h4 class="text-lg font-bold text-gray-800">TRG</h4>
                <p class="text-sm text-gray-600">Taux de Rendement Global</p>
              </div>
              <div class="bg-emerald-500 p-2 rounded-lg">
                <i class="fas fa-globe text-white text-lg"></i>
              </div>
            </div>
            
            <div class="relative w-32 h-32 mx-auto mb-4">
              <div class="trg-gauge-container">
                <svg class="trg-gauge" width="128" height="128" viewBox="0 0 128 128">
                  <circle cx="64" cy="64" r="50" fill="none" stroke="#e5e7eb" stroke-width="8" />
                  <circle cx="64" cy="64" r="50" fill="none" stroke="#10b981" stroke-width="8" 
                          stroke-linecap="round" stroke-dasharray="314" stroke-dashoffset="314" 
                          transform="rotate(-90 64 64)" class="trg-progress" />
                  <line x1="64" y1="64" x2="64" y2="20" stroke="#1f2937" stroke-width="2" 
                        stroke-linecap="round" class="trg-needle" transform-origin="64 64" />
                  <circle cx="64" cy="64" r="4" fill="#1f2937" />
                </svg>
                <div class="gauge-labels">
                  <span class="gauge-label-0">0</span>
                  <span class="gauge-label-50">50</span>
                  <span class="gauge-label-100">100</span>
                </div>
              </div>
            </div>
            
            <div class="text-center">
              <div class="text-2xl font-bold text-emerald-600" id="trgValue">0.0%</div>
            </div>
          </div>
        </div>
        
        <!-- Console de debug -->
        <div class="debug-panel" id="debugPanel">
          <div class="log-entry log-info">🧪 Console de debug initialisée - Prêt pour les tests</div>
        </div>
      </div>
      
      <script>
        // Variables globales
        let logCounter = 0;
        
        // Fonction de logging
        function addLog(message, type = 'info') {
          const panel = document.getElementById('debugPanel');
          const entry = document.createElement('div');
          entry.className = \`log-entry log-\${type}\`;
          entry.textContent = \`[\${new Date().toLocaleTimeString()}] \${message}\`;
          panel.appendChild(entry);
          panel.scrollTop = panel.scrollHeight;
          logCounter++;
          
          // Limiter à 100 logs
          if (logCounter > 100) {
            panel.removeChild(panel.firstChild);
          }
        }
        
        // Fonction principale d'animation (copie de app.js v2.6.13)
        function animateGauge(type, value) {
          addLog(\`🎯 Animation jauge \${type.toUpperCase()}: \${value}%\`, 'info');
          
          const progressCircle = document.querySelector(\`.\${type}-progress\`);
          const needle = document.querySelector(\`.\${type}-needle\`);
          const valueElement = document.getElementById(\`\${type}Value\`);
          
          // Vérification des éléments
          if (!progressCircle) {
            addLog(\`❌ ERREUR: Élément .\${type}-progress non trouvé!\`, 'error');
            return;
          }
          if (!needle) {
            addLog(\`❌ ERREUR: Élément .\${type}-needle non trouvé!\`, 'error');
            return;
          }
          if (!valueElement) {
            addLog(\`⚠️ WARNING: Élément #\${type}Value non trouvé\`, 'warning');
          }
          
          addLog(\`✅ Éléments trouvés: progress=\${!!progressCircle}, needle=\${!!needle}\`, 'success');
          
          // Animation du cercle de progression
          const circumference = 314; // 2 * π * 50
          const offset = circumference - (value / 100 * circumference);
          
          addLog(\`📐 Calcul: circumference=\${circumference}, offset=\${offset.toFixed(1)}\`, 'info');
          
          // 🔥 v2.6.15 FIX: Triple application pour garantir l'animation
          progressCircle.setAttribute('stroke-dasharray', '314');
          progressCircle.setAttribute('stroke-dashoffset', String(offset));
          progressCircle.style.strokeDasharray = '314';
          progressCircle.style.strokeDashoffset = String(offset);
          progressCircle.style.transition = 'stroke-dashoffset 1.5s ease-out';
          
          addLog(\`🎨 Styles appliqués: dasharray=314, dashoffset=\${offset.toFixed(1)}\`, 'success');
          
          // Animation de l'aiguille
          const rotation = -90 + (value / 100 * 180); // De -90° à +90°
          
          needle.style.transform = \`rotate(\${rotation}deg)\`;
          needle.style.transformOrigin = '64px 64px';
          needle.style.transition = 'transform 1.5s ease-out';
          
          addLog(\`🔄 Aiguille: rotation=\${rotation.toFixed(1)}deg\`, 'success');
          
          // Mise à jour de la valeur
          if (valueElement) {
            valueElement.textContent = value.toFixed(1) + '%';
            addLog(\`📊 Valeur mise à jour: \${value.toFixed(1)}%\`, 'success');
          }
          
          addLog(\`✨ Animation \${type.toUpperCase()} TERMINÉE\`, 'success');
        }
        
        // Fonction de test
        function testGauge(type, value) {
          addLog(\`\\n🧪 DÉBUT TEST: \${type.toUpperCase()} → \${value}%\`, 'info');
          animateGauge(type, value);
        }
        
        // Test aléatoire
        function testRandom() {
          const trsValue = Math.floor(Math.random() * 101);
          const trgValue = Math.floor(Math.random() * 101);
          
          addLog(\`\\n🎲 TEST ALÉATOIRE\`, 'info');
          testGauge('trs', trsValue);
          setTimeout(() => testGauge('trg', trgValue), 100);
        }
        
        // Vider les logs
        function clearLogs() {
          const panel = document.getElementById('debugPanel');
          panel.innerHTML = '<div class="log-entry log-info">🗑️ Console vidée</div>';
          logCounter = 0;
        }
        
        // Initialisation au chargement
        document.addEventListener('DOMContentLoaded', () => {
          addLog('✅ DOMContentLoaded - Page chargée', 'success');
          addLog('🔍 Vérification des éléments SVG...', 'info');
          
          const trsProgress = document.querySelector('.trs-progress');
          const trsNeedle = document.querySelector('.trs-needle');
          const trgProgress = document.querySelector('.trg-progress');
          const trgNeedle = document.querySelector('.trg-needle');
          
          addLog(\`TRS Progress: \${!!trsProgress}\`, trsProgress ? 'success' : 'error');
          addLog(\`TRS Needle: \${!!trsNeedle}\`, trsNeedle ? 'success' : 'error');
          addLog(\`TRG Progress: \${!!trgProgress}\`, trgProgress ? 'success' : 'error');
          addLog(\`TRG Needle: \${!!trgNeedle}\`, trgNeedle ? 'success' : 'error');
          
          // 🔧 v2.8.1: Event listeners pour les boutons de test (sans onclick inline)
          addLog('🔧 Initialisation des event listeners pour boutons de test...', 'info');
          
          // Boutons avec data attributes (TRS et TRG)
          document.querySelectorAll('button[data-type][data-value]').forEach(btn => {
            btn.addEventListener('click', () => {
              const type = btn.dataset.type;
              const value = parseInt(btn.dataset.value, 10);
              testGauge(type, value);
            });
          });
          
          // Bouton Random
          const randomBtn = document.getElementById('testRandom');
          if (randomBtn) {
            randomBtn.addEventListener('click', testRandom);
            addLog('✅ Event listener ajouté: testRandom', 'success');
          }
          
          // Bouton Clear
          const clearBtn = document.getElementById('clearLogs');
          if (clearBtn) {
            clearBtn.addEventListener('click', clearLogs);
            addLog('✅ Event listener ajouté: clearLogs', 'success');
          }
          
          addLog(\`✅ \${document.querySelectorAll('button[data-type][data-value]').length} boutons de test configurés\`, 'success');
          
          // Test initial
          setTimeout(() => {
            addLog('🎬 Initialisation des jauges à 0%...', 'info');
            animateGauge('trs', 0);
            animateGauge('trg', 0);
          }, 500);
        });
      </script>
    </body>
    </html>
  `)
})

// 📅 API: Récupérer l'historique COMPLET des jours avec TOUTES les données
// 🔗 v4.0.173: MIGRÉ vers src/routes/history.ts
/*
app.get('/api/production/history/days', async (c) => {
  try {
    // 🔥 v4.0.36: UTILISER SESSION D1 pour cohérence read-after-write
    const session = c.get('session')
    const { env } = c
    
    // 🔧 v4.0.63: UTILISER hourly_objective STOCKÉ EN BASE DE DONNÉES
    // Chaque ligne de production a maintenant son propre objectif horaire
    // Cela permet un calcul précis même si l'objectif change dans le temps
    console.log('📊 [API History] Calcul downtime avec hourly_objective de chaque ligne')
    
    const query = `
      SELECT 
        p.date,
        COUNT(DISTINCT p.id) as lines_count,
        COUNT(DISTINCT p.team_number) as teams_count,
        COALESCE(SUM(CAST(p.quantity_produced AS INTEGER)), 0) as total_produced,
        COALESCE(SUM(CAST(p.quantity_compliant AS INTEGER)), 0) as total_compliant,
        COALESCE(SUM(CASE WHEN CAST(p.quantity_produced AS INTEGER) > 0 THEN CAST(p.quantity_produced AS INTEGER) - CAST(p.quantity_compliant AS INTEGER) ELSE 0 END), 0) as total_non_compliant,
        COALESCE(j.justifications_count, 0) as justifications_count,
        COALESCE(SUM(
          CASE 
            -- 🔧 v4.0.67: Ignorer lignes vides (NULL ou '')
            -- 🔧 v1.0.4: NE PAS ignorer "00" (aucune production saisie)
            WHEN (p.quantity_produced IS NULL OR p.quantity_produced = '') AND (p.quantity_compliant IS NULL OR p.quantity_compliant = '') THEN 0
            WHEN CAST(p.quantity_produced AS INTEGER) = 0 OR p.quantity_produced = '00'
            THEN p.hourly_objective * 60.0 / p.hourly_objective  -- Downtime complet = 60 min
            WHEN p.hourly_objective > CAST(p.quantity_produced AS INTEGER)
            THEN (p.hourly_objective - CAST(p.quantity_produced AS INTEGER)) * 60.0 / p.hourly_objective
            ELSE 0
          END
        ), 0) as total_downtime_minutes,
        GROUP_CONCAT(DISTINCT p.team_number) as teams,
        MAX(p.updated_at) as last_update
      FROM (
        SELECT 
          production_date as date,
          id,
          team_number,
          quantity_produced,
          quantity_compliant,
          hourly_objective,
          updated_at,
          ROW_NUMBER() OVER (
            PARTITION BY 
              production_date,
              -- 🔧 v4.0.79: NORMALISER l'heure pour grouper formats standards ET formats spéciaux vendredi
              -- Formats standards: '05:00' → '05h-06h' 
              -- Formats vendredi: '11h-11h45', '11h45-12h', '18h-18h30' restent inchangés
              CASE hour
                WHEN '05:00' THEN '05h-06h'
                WHEN '06:00' THEN '06h-07h'
                WHEN '07:00' THEN '07h-08h'
                WHEN '08:00' THEN '08h-09h'
                WHEN '09:00' THEN '09h-10h'
                WHEN '10:00' THEN '10h-11h'
                WHEN '11:00' THEN '11h-12h'
                WHEN '12:00' THEN '12h-13h'
                WHEN '13:00' THEN '13h-14h'
                WHEN '14:00' THEN '14h-15h'
                WHEN '15:00' THEN '15h-16h'
                WHEN '16:00' THEN '16h-17h'
                WHEN '17:00' THEN '17h-18h'
                WHEN '18:00' THEN '18h-19h'
                WHEN '19:00' THEN '19h-20h'
                WHEN '20:00' THEN '20h-21h'
                WHEN '21:00' THEN '21h-22h'
                -- 🔧 v4.0.79: Heures fragmentées vendredi - garder telles quelles
                WHEN '11h-11h45' THEN '11h-11h45'
                WHEN '11h45-12h' THEN '11h45-12h'
                WHEN '18h-18h30' THEN '18h-18h30'
                ELSE hour
              END,
              team_number 
            ORDER BY updated_at DESC, id DESC
          ) as rn
        FROM production_data
        WHERE production_date IS NOT NULL
          -- 🔧 v4.0.78: SUPPRESSION DU FILTRE - Inclure TOUTES les heures y compris pauses
          -- Les heures de pause (10h-11h, 17h-18h) doivent être visibles dans l'historique
          -- Commenté: AND hour NOT IN ('10h-11h', '17h-18h')
      ) p
      LEFT JOIN (
        SELECT 
          production_date,
          COUNT(DISTINCT id) as justifications_count
        FROM downtime_justifications
        -- 🔧 v4.0.64: ACCEPTER TOUS FORMATS D'HEURES pour justifications aussi
        GROUP BY production_date
      ) j ON p.date = j.production_date
      WHERE p.rn = 1
      GROUP BY p.date
      ORDER BY p.date DESC
      LIMIT 365
    `
    
    let result
    if (session) {
      console.log('📅 [API] Récupération historique avec SESSION D1 (cohérence garantie)...')
      result = await session.prepare(query).all()
    } else {
      console.log('📅 [API] Récupération historique SANS session (fallback DB direct)...')
      result = await env.DB.prepare(query).all()
    }
    
    // Pour chaque jour, calculer les KPIs (TRG, TRS, etc.)
    const daysWithKPIs = (result.results || []).map(day => {
      const dayData = {
        ...day,
        // Calculer le taux de conformité
        conformity_rate: day.total_produced > 0 
          ? ((day.total_compliant / day.total_produced) * 100).toFixed(2) 
          : 0,
        
        // Calculer le temps de production disponible (en minutes)
        // Estimation: nombre de lignes * 60 minutes
        available_time_minutes: day.lines_count * 60,
        
        // Calculer le temps d'arrêt en %
        downtime_percentage: day.lines_count > 0
          ? ((day.total_downtime_minutes || 0) / (day.lines_count * 60) * 100).toFixed(2)
          : 0,
        
        // Estimation TRG (Taux de Rendement Global)
        // TRG = (Production Conforme / Production Théorique) * 100
        estimated_trg: 0, // Sera calculé avec objectif horaire
        
        // Indicateur de complétude
        has_justifications: (day.justifications_count || 0) > 0,
        data_quality: 'complete' // complete, partial, minimal
      }
      
      // Évaluer la qualité des données
      if (dayData.has_justifications && dayData.total_produced > 0) {
        dayData.data_quality = 'complete'
      } else if (dayData.total_produced > 0) {
        dayData.data_quality = 'partial'
      } else {
        dayData.data_quality = 'minimal'
      }
      
      return dayData
    })
    
    console.log(`✅ [API] ${daysWithKPIs.length} jours avec données complètes trouvés`)
    
    return c.json({
      success: true,
      days: daysWithKPIs,
      count: daysWithKPIs.length,
      summary: {
        total_days: daysWithKPIs.length,
        complete_days: daysWithKPIs.filter(d => d.data_quality === 'complete').length,
        partial_days: daysWithKPIs.filter(d => d.data_quality === 'partial').length,
        total_production: daysWithKPIs.reduce((sum, d) => sum + (d.total_produced || 0), 0),
        total_compliant: daysWithKPIs.reduce((sum, d) => sum + (d.total_compliant || 0), 0)
      }
    })
    
  } catch (error) {
    console.error('❌ [API] Erreur récupération historique jours:', error)
    return serverError(c, error, 500);}
})
*/

// 🔗 v4.0.173: MIGRÉ vers src/routes/history.ts
/*
// 📊 API: Récupérer les détails COMPLETS d'un jour spécifique
app.get('/api/production/history/day/:date', async (c) => {
  try {
    const { env } = c
    const date = c.req.param('date')
    
    console.log(`📊 [API] Récupération détails complets pour ${date}...`)
    
    // 1. Données de production
    // 🔧 v4.0.53: FILTRER les anciennes lignes avec format HH:MM (ne garder que HHh-HHh)
    const productionQuery = `
      SELECT * FROM production_data
      WHERE production_date = ?
        AND hour NOT LIKE '%:%'
      ORDER BY team_number, hour
    `
    const production = await env.DB.prepare(productionQuery).bind(date).all()
    
    // 2. Justifications d'arrêts
    const justificationsQuery = `
      SELECT * FROM downtime_justifications
      WHERE production_date = ?
      ORDER BY team_number, hour
    `
    const justifications = await env.DB.prepare(justificationsQuery).bind(date).all()
    
    // 3. État des colonnes d'arrêt
    const columnStateQuery = `
      SELECT * FROM downtime_column_state
      WHERE production_date = ?
      ORDER BY team_number, hour
    `
    const columnState = await env.DB.prepare(columnStateQuery).bind(date).all()
    
    // 4. Calculer les KPIs du jour
    const stats = {
      total_produced: 0,
      total_compliant: 0,
      total_non_compliant: 0,
      total_downtime_minutes: 0,
      conformity_rate: 0,
      teams: new Set(),
      lines_with_data: 0,
      lines_total: production.results?.length || 0
    }
    
    production.results?.forEach(line => {
      if (line.quantity_produced !== null) {
        stats.total_produced += line.quantity_produced || 0
        stats.total_compliant += line.quantity_compliant || 0
        stats.total_non_compliant += (line.quantity_produced - line.quantity_compliant) || 0
        stats.lines_with_data++
        stats.teams.add(line.team_number)
      }
    })
    
    justifications.results?.forEach(j => {
      stats.total_downtime_minutes += j.duration_minutes || 0
    })
    
    stats.conformity_rate = stats.total_produced > 0
      ? ((stats.total_compliant / stats.total_produced) * 100).toFixed(2)
      : 0
    
    stats.teams = Array.from(stats.teams)
    
    console.log(`✅ [API] Détails chargés: ${stats.lines_with_data} lignes, ${justifications.results?.length || 0} justifications`)
    
    return c.json({
      success: true,
      date: date,
      production: production.results || [],
      justifications: justifications.results || [],
      columnState: columnState.results || [],
      stats: stats,
      tools: {
        rapport_aic: true,
        justifications_arrets: (justifications.results?.length || 0) > 0,
        kpis: {
          trs: stats.conformity_rate,
          trg: 0, // Calculé dynamiquement
          taux_conformite: stats.conformity_rate
        }
      }
    })
    
  } catch (error) {
    console.error('❌ [API] Erreur récupération détails jour:', error)
    return serverError(c, error, 500);}
})
*/

// 🔧 v4.0.64: API DIAGNOSTICS - Vérifier formats d'heures
app.get('/api/production/diagnostics/hour-formats', async (c) => {
  try {
    const { env } = c
    
    const query = `
      SELECT 
        hour,
        CASE 
          WHEN hour LIKE '%:%' THEN 'HH:MM'
          WHEN hour LIKE '%h-%h' THEN 'HHh-HHh'
          ELSE 'OTHER'
        END as format,
        COUNT(*) as count
      FROM production_data
      GROUP BY hour, format
      ORDER BY count DESC
    `
    
    const result = await env.DB.prepare(query).all()
    
    return c.json({
      success: true,
      formats: result.results || []
    })
  } catch (error) {
    console.error('❌ [API Diagnostics] Erreur vérification formats:', error)
    return serverError(c, error, 500);}
})

// 🔧 v4.0.64: API DIAGNOSTICS - Vérifier objectifs manquants
app.get('/api/production/diagnostics/missing-objectives', async (c) => {
  try {
    const { env } = c
    
    const query = `
      SELECT COUNT(*) as missing_count
      FROM production_data
      WHERE hourly_objective IS NULL 
         OR hourly_objective = 0
    `
    
    const result = await env.DB.prepare(query).first()
    
    return c.json({
      success: true,
      missing_count: result?.missing_count || 0
    })
  } catch (error) {
    console.error('❌ [API Diagnostics] Erreur vérification objectifs:', error)
    return serverError(c, error, 500);}
})

// 🛠️ v4.0.66: API REPAIR - Normaliser formats d'heures (suppression contrainte temporaire)
/* DOUBLON MORT (C2) : seconde définition de POST /api/production/repair/normalize-hour-formats jamais atteinte — Hono retient la première définition (~L5204, v4.0.93). Conservé en commentaire historique, ne pas réactiver.
app.post('/api/production/repair/normalize-hour-formats', async (c) => {
  try {
    const { env } = c
    
    console.log('🔧 [API Repair] Normalisation des formats d\'heures (méthode robuste)...')
    
    // ÉTAPE 1: Supprimer la contrainte UNIQUE temporairement
    console.log('📊 [API Repair] Étape 1: Suppression contrainte UNIQUE temporaire...')
    
    // Note: SQLite ne supporte pas DROP CONSTRAINT, on doit recréer la table
    // Mais on peut simplement supprimer les doublons ligne par ligne
    
    // ÉTAPE 2: Supprimer les lignes avec format HH:MM qui ont un équivalent HHh-HHh
    console.log('📊 [API Repair] Étape 2: Suppression des doublons HH:MM...')
    
    const deleteHHMM = `
      DELETE FROM production_data
      WHERE id IN (
        SELECT p1.id
        FROM production_data p1
        INNER JOIN production_data p2 ON
          p1.production_date = p2.production_date
          AND p1.team_number = p2.team_number
          AND p1.hour LIKE '%:%'
          AND p2.hour NOT LIKE '%:%'
          AND (
            -- Formats simples HH:MM
            (p1.hour = '05:00' AND p2.hour = '05h-06h') OR
            (p1.hour = '06:00' AND p2.hour = '06h-07h') OR
            (p1.hour = '07:00' AND p2.hour = '07h-08h') OR
            (p1.hour = '08:00' AND p2.hour = '08h-09h') OR
            (p1.hour = '09:00' AND p2.hour = '09h-10h') OR
            (p1.hour = '10:00' AND p2.hour = '10h-11h') OR
            (p1.hour = '11:00' AND p2.hour = '11h-12h') OR
            (p1.hour = '12:00' AND p2.hour = '12h-13h') OR
            (p1.hour = '13:00' AND p2.hour = '13h-14h') OR
            (p1.hour = '14:00' AND p2.hour = '14h-15h') OR
            (p1.hour = '15:00' AND p2.hour = '15h-16h') OR
            (p1.hour = '16:00' AND p2.hour = '16h-17h') OR
            (p1.hour = '17:00' AND p2.hour = '17h-18h') OR
            (p1.hour = '18:00' AND p2.hour = '18h-19h') OR
            (p1.hour = '19:00' AND p2.hour = '19h-20h') OR
            (p1.hour = '20:00' AND p2.hour = '20h-21h') OR
            (p1.hour = '21:00' AND p2.hour = '21h-22h') OR
            -- 🔧 v4.0.67: Formats range HH:MM-HH:MM
            (p1.hour = '05:00-06:00' AND p2.hour = '05h-06h') OR
            (p1.hour = '06:00-07:00' AND p2.hour = '06h-07h') OR
            (p1.hour = '07:00-08:00' AND p2.hour = '07h-08h') OR
            (p1.hour = '08:00-09:00' AND p2.hour = '08h-09h') OR
            (p1.hour = '09:00-10:00' AND p2.hour = '09h-10h') OR
            (p1.hour = '10:00-11:00' AND p2.hour = '10h-11h') OR
            (p1.hour = '11:00-12:00' AND p2.hour = '11h-12h') OR
            (p1.hour = '12:00-13:00' AND p2.hour = '12h-13h') OR
            (p1.hour = '13:00-14:00' AND p2.hour = '13h-14h') OR
            (p1.hour = '14:00-15:00' AND p2.hour = '14h-15h') OR
            (p1.hour = '15:00-16:00' AND p2.hour = '15h-16h') OR
            (p1.hour = '16:00-17:00' AND p2.hour = '16h-17h') OR
            (p1.hour = '17:00-18:00' AND p2.hour = '17h-18h') OR
            (p1.hour = '18:00-19:00' AND p2.hour = '18h-19h') OR
            (p1.hour = '19:00-20:00' AND p2.hour = '19h-20h') OR
            (p1.hour = '20:00-21:00' AND p2.hour = '20h-21h') OR
            (p1.hour = '21:00-22:00' AND p2.hour = '21h-22h')
          )
      )
    `
    
    const deleteResult = await env.DB.prepare(deleteHHMM).run()
    console.log(`🗑️ [API Repair] ${deleteResult.meta.changes} doublon(s) HH:MM supprimé(s)`)
    
    // ÉTAPE 3: Normaliser les formats restants (ceux qui n'ont pas de doublon)
    console.log('📊 [API Repair] Étape 3: Normalisation des formats restants...')
    
    const updates = `
      UPDATE production_data
      SET hour = CASE hour
        -- 🔧 v4.0.67: Formats simples HH:MM
        WHEN '05:00' THEN '05h-06h'
        WHEN '06:00' THEN '06h-07h'
        WHEN '07:00' THEN '07h-08h'
        WHEN '08:00' THEN '08h-09h'
        WHEN '09:00' THEN '09h-10h'
        WHEN '10:00' THEN '10h-11h'
        WHEN '11:00' THEN '11h-12h'
        WHEN '12:00' THEN '12h-13h'
        WHEN '13:00' THEN '13h-14h'
        WHEN '14:00' THEN '14h-15h'
        WHEN '15:00' THEN '15h-16h'
        WHEN '16:00' THEN '16h-17h'
        WHEN '17:00' THEN '17h-18h'
        WHEN '18:00' THEN '18h-19h'
        WHEN '19:00' THEN '19h-20h'
        WHEN '20:00' THEN '20h-21h'
        WHEN '21:00' THEN '21h-22h'
        -- 🔧 v4.0.67: Formats range HH:MM-HH:MM
        WHEN '05:00-06:00' THEN '05h-06h'
        WHEN '06:00-07:00' THEN '06h-07h'
        WHEN '07:00-08:00' THEN '07h-08h'
        WHEN '08:00-09:00' THEN '08h-09h'
        WHEN '09:00-10:00' THEN '09h-10h'
        WHEN '10:00-11:00' THEN '10h-11h'
        WHEN '11:00-12:00' THEN '11h-12h'
        WHEN '12:00-13:00' THEN '12h-13h'
        WHEN '13:00-14:00' THEN '13h-14h'
        WHEN '14:00-15:00' THEN '14h-15h'
        WHEN '15:00-16:00' THEN '15h-16h'
        WHEN '16:00-17:00' THEN '16h-17h'
        WHEN '17:00-18:00' THEN '17h-18h'
        WHEN '18:00-19:00' THEN '18h-19h'
        WHEN '19:00-20:00' THEN '19h-20h'
        WHEN '20:00-21:00' THEN '20h-21h'
        WHEN '21:00-22:00' THEN '21h-22h'
        ELSE hour
      END
      WHERE hour LIKE '%:%'
    `
    
    const updateResult = await env.DB.prepare(updates).run()
    
    console.log(`✅ [API Repair] ${updateResult.meta.changes} format(s) normalisé(s)`)
    
    return c.json({
      success: true,
      deleted_count: deleteResult.meta.changes,
      updated_count: updateResult.meta.changes,
      message: `✅ Réparation réussie: ${deleteResult.meta.changes} doublon(s) supprimé(s), ${updateResult.meta.changes} format(s) normalisé(s)`
    })
  } catch (error) {
    console.error('❌ [API Repair] Erreur normalisation:', error)
    return serverError(c, error, 500);}
})
*/

// 🛠️ v4.0.64: API REPAIR - Appliquer objectifs par défaut
app.post('/api/production/repair/apply-default-objectives', async (c) => {
  try {
    const { env } = c
    const { default_value = 2400 } = await c.req.json()
    
    console.log(`🔧 [API Repair] Application objectif par défaut ${default_value}...`)
    
    const updates = `
      UPDATE production_data
      SET hourly_objective = ?
      WHERE hourly_objective IS NULL OR hourly_objective = 0
    `
    
    const result = await env.DB.prepare(updates).bind(default_value).run()
    
    console.log(`✅ [API Repair] ${result.meta.changes} objectif(s) appliqué(s)`)
    
    return c.json({
      success: true,
      updated_count: result.meta.changes,
      default_value: default_value,
      message: `${result.meta.changes} objectif(s) défini(s) à ${default_value}`
    })
  } catch (error) {
    console.error('❌ [API Repair] Erreur application objectifs:', error)
    return serverError(c, error, 500);}
})

// 🛡️ Fonction utilitaire: Calcul de hash simple pour intégrité
function calculateSimpleHash(str: string): string {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash // Convert to 32bit integer
  }
  return Math.abs(hash).toString(16)
}

// 🛡️ API: Endpoint de sauvegarde robuste (conservation 1 an garantie)
app.post('/api/data/preservation/backup', async (c) => {
  try {
    const { env } = c
    const { date, force } = await c.req.json()
    
    console.log(`🛡️ [API] Création backup préservation pour ${date || 'toutes les dates'}...`)
    
    // Créer un snapshot complet de TOUTES les données
    const snapshot: PreservationSnapshot = {
      timestamp: Date.now(),
      date: date || new Date().toISOString().split('T')[0],
      version: '1.0.0',
      production: [],
      justifications: [],
      columnState: []
    }
    
    // 1. Production data
    const productionQuery = date 
      ? `SELECT * FROM production_data WHERE production_date = ? ORDER BY hour, team_number`
      : `SELECT * FROM production_data ORDER BY production_date DESC, hour, team_number LIMIT 10000`
    
    const production = date
      ? await env.DB.prepare(productionQuery).bind(date).all()
      : await env.DB.prepare(productionQuery).all()
    
    snapshot.production = production.results || []
    
    // 2. Justifications
    const justificationsQuery = date
      ? `SELECT * FROM downtime_justifications WHERE production_date = ?`
      : `SELECT * FROM downtime_justifications ORDER BY production_date DESC LIMIT 10000`
    
    const justifications = date
      ? await env.DB.prepare(justificationsQuery).bind(date).all()
      : await env.DB.prepare(justificationsQuery).all()
    
    snapshot.justifications = justifications.results || []
    
    // 3. Column state
    const columnQuery = date
      ? `SELECT * FROM downtime_column_state WHERE production_date = ?`
      : `SELECT * FROM downtime_column_state ORDER BY production_date DESC LIMIT 10000`
    
    const columnState = date
      ? await env.DB.prepare(columnQuery).bind(date).all()
      : await env.DB.prepare(columnQuery).all()
    
    snapshot.columnState = columnState.results || []
    
    // 4. Calculer hash d'intégrité
    snapshot.integrity_hash = calculateSimpleHash(JSON.stringify(snapshot))
    
    console.log(`✅ [API] Backup créé: ${snapshot.production.length} prod + ${snapshot.justifications.length} justif`)
    
    return c.json({
      success: true,
      snapshot: snapshot,
      stats: {
        production_lines: snapshot.production.length,
        justifications: snapshot.justifications.length,
        column_states: snapshot.columnState.length,
        total_size_bytes: JSON.stringify(snapshot).length
      }
    })
    
  } catch (error) {
    console.error('❌ [API] Erreur backup préservation:', error)
    return serverError(c, error, 500);}
})

// 📊 API: Statistiques du système de préservation
app.get('/api/data/preservation/stats', async (c) => {
  try {
    const { env } = c
    
    // Compter toutes les données
    const countQuery = `
      SELECT 
        COUNT(DISTINCT production_date) as unique_days,
        COUNT(*) as total_lines,
        MIN(production_date) as oldest_date,
        MAX(production_date) as newest_date,
        SUM(quantity_produced) as total_production
      FROM production_data
    `
    
    const counts = await env.DB.prepare(countQuery).first<PreservationCountsRow>()
    
    const justCountQuery = `SELECT COUNT(*) as total FROM downtime_justifications`
    const justCounts = await env.DB.prepare(justCountQuery).first<{ total: number }>()
    
    // Calculer durée de rétention
    const oldestDate = new Date(counts?.oldest_date ?? 0)
    const newestDate = new Date(counts?.newest_date ?? 0)
    const retentionDays = Math.floor((newestDate.getTime() - oldestDate.getTime()) / (1000 * 60 * 60 * 24))
    
    return c.json({
      success: true,
      preservation_stats: {
        unique_days: counts?.unique_days ?? 0,
        total_production_lines: counts?.total_lines ?? 0,
        total_justifications: justCounts?.total ?? 0,
        oldest_data_date: counts?.oldest_date ?? null,
        newest_data_date: counts?.newest_date ?? null,
        retention_days: retentionDays,
        retention_status: retentionDays <= 365 ? 'within_policy' : 'exceeds_policy',
        total_production: counts?.total_production ?? 0,
        data_health: 'healthy',
        last_check: new Date().toISOString()
      }
    })
    
  } catch (error) {
    console.error('❌ [API] Erreur stats préservation:', error)
    return serverError(c, error, 500);}
})

// ============================================
// 💡 AMÉLIORATION CONTINUE (AIC) - API Routes
// ============================================

// 🔗 v4.0.173: MIGRÉ vers src/routes/aic.ts
/*
/**
 * POST /api/improvements
 * Créer une nouvelle amélioration
 * AUTO-CRÉATION DE TABLE: Crée automatiquement la table si elle n'existe pas
 */
/*
app.post('/api/improvements', async (c) => {
  try {
    const { env } = c
    const body = await c.req.json()
    
    const { date, hour, team, category, description, impact, status = 'pending' } = body
    
    // Validation
    if (!date || hour === undefined || !team || !category || !description) {
      return c.json({
        success: false,
        error: 'Champs obligatoires manquants'
      }, 400)
    }
    
    // AUTO-CRÉATION: Créer la table si elle n'existe pas (première utilisation)
    try {
      await env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS continuous_improvements (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          date TEXT NOT NULL,
          hour INTEGER NOT NULL,
          team TEXT NOT NULL,
          description TEXT NOT NULL,
          category TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'pending',
          validated_by TEXT,
          validated_at TEXT,
          impact TEXT,
          created_at TEXT DEFAULT (datetime('now')),
          updated_at TEXT DEFAULT (datetime('now'))
        )
      `).run()
      
      // Créer les index
      await env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_improvements_date ON continuous_improvements(date)`).run()
      await env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_improvements_status ON continuous_improvements(status)`).run()
      await env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_improvements_team ON continuous_improvements(team)`).run()
    } catch (tableError) {
      console.warn('⚠️ [API] Table déjà existante ou erreur création:', tableError.message)
      // Continue même si erreur (table existe déjà)
    }
    
    // Insertion
    const result = await env.DB.prepare(`
      INSERT INTO continuous_improvements (date, hour, team, category, description, impact, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).bind(date, hour, team, category, description, impact, status).run()
    
    return c.json({
      success: true,
      improvement_id: result.meta.last_row_id,
      message: 'Amélioration enregistrée avec succès'
    })
    
  } catch (error) {
    console.error('❌ [API] Erreur création amélioration:', error)
    return serverError(c, error, 500);}
})
*/

/*
/**
 * GET /api/improvements
 * Récupérer toutes les améliorations
 */
/*
app.get('/api/improvements', async (c) => {
  try {
    const { env } = c
    
    const result = await env.DB.prepare(`
      SELECT * FROM continuous_improvements
      ORDER BY date DESC, hour DESC
    `).all()
    
    return c.json({
      success: true,
      improvements: result.results || []
    })
    
  } catch (error) {
    console.error('❌ [API] Erreur récupération améliorations:', error)
    return serverError(c, error, 500);}
})
*/

/*
/**
 * GET /api/improvements/pending-count
 * Compter les améliorations en attente
 */
/*
app.get('/api/improvements/pending-count', async (c) => {
  try {
    const { env } = c
    
    const result = await env.DB.prepare(`
      SELECT COUNT(*) as count FROM continuous_improvements
      WHERE status = 'pending'
    `).first()
    
    return c.json({
      success: true,
      count: result?.count || 0
    })
    
  } catch (error) {
    console.error('❌ [API] Erreur comptage améliorations en attente:', error)
    return serverError(c, error, 500);}
})
*/

/**
 * 🔥 v1.1.0: GET /api/improvements/stats
 * Récupérer les statistiques pour les badges intelligents
 */
app.get('/api/improvements/stats', async (c) => {
  try {
    const { env } = c
    
    // Compter pending et validated en une seule requête
    const results = await env.DB.prepare(`
      SELECT 
        status,
        COUNT(*) as count
      FROM continuous_improvements
      WHERE status IN ('pending', 'validated')
      GROUP BY status
    `).all()
    
    const stats = {
      pending: 0,
      validated: 0
    }
    
    results.results.forEach(row => {
      if (row.status === 'pending') stats.pending = Number(row.count) || 0
      if (row.status === 'validated') stats.validated = Number(row.count) || 0
    })
    
    return c.json({
      success: true,
      pending: stats.pending,
      validated: stats.validated,
      total: stats.pending + stats.validated
    })
    
  } catch (error) {
    console.error('❌ [API] Erreur récupération stats améliorations:', error)
    return serverError(c, error, 500);}
})

/**
 * GET /api/improvements/:id
 * Récupérer une amélioration spécifique
 */
app.get('/api/improvements/:id', async (c) => {
  try {
    const { env } = c
    const id = c.req.param('id')
    
    const result = await env.DB.prepare(`
      SELECT * FROM continuous_improvements WHERE id = ?
    `).bind(id).first()
    
    if (!result) {
      return c.json({
        success: false,
        error: 'Amélioration non trouvée'
      }, 404)
    }
    
    return c.json({
      success: true,
      improvement: result
    })
    
  } catch (error) {
    console.error('❌ [API] Erreur récupération amélioration:', error)
    return serverError(c, error, 500);}
})

/**
 * PUT /api/improvements/:id
 * Mettre à jour une amélioration complète
 */
app.put('/api/improvements/:id', async (c) => {
  try {
    const { env } = c
    const id = c.req.param('id')
    const body = await c.req.json()
    
    const { date, hour, team, category, description, impact } = body
    
    // Validation
    if (!date || hour === undefined || !team || !category || !description) {
      return c.json({
        success: false,
        error: 'Champs obligatoires manquants'
      }, 400)
    }
    
    const result = await env.DB.prepare(`
      UPDATE continuous_improvements
      SET date = ?, hour = ?, team = ?, category = ?, description = ?, impact = ?, updated_at = datetime('now')
      WHERE id = ?
    `).bind(date, hour, team, category, description, impact, id).run()
    
    if (result.meta.changes === 0) {
      return c.json({
        success: false,
        error: 'Amélioration non trouvée'
      }, 404)
    }
    
    return c.json({
      success: true,
      message: 'Amélioration mise à jour avec succès'
    })
    
  } catch (error) {
    console.error('❌ [API] Erreur mise à jour amélioration:', error)
    return serverError(c, error, 500);}
})

/**
 * PUT /api/improvements/:id/validate
 * Valider ou rejeter une amélioration (manager seulement)
 */
app.put('/api/improvements/:id/validate', async (c) => {
  try {
    const { env } = c
    const id = c.req.param('id')
    const body = await c.req.json()
    
    const { status, validated_by } = body
    
    if (!['validated', 'rejected'].includes(status)) {
      return c.json({
        success: false,
        error: 'Statut invalide (validated ou rejected)'
      }, 400)
    }
    
    if (!validated_by) {
      return c.json({
        success: false,
        error: 'validated_by requis'
      }, 400)
    }
    
    const result = await env.DB.prepare(`
      UPDATE continuous_improvements
      SET status = ?, validated_by = ?, validated_at = datetime('now'), updated_at = datetime('now')
      WHERE id = ?
    `).bind(status, validated_by, id).run()
    
    if (result.meta.changes === 0) {
      return c.json({
        success: false,
        error: 'Amélioration non trouvée'
      }, 404)
    }
    
    return c.json({
      success: true,
      message: `Amélioration ${status === 'validated' ? 'validée' : 'rejetée'} avec succès`
    })
    
  } catch (error) {
    console.error('❌ [API] Erreur validation amélioration:', error)
    return serverError(c, error, 500);}
})

/**
 * DELETE /api/improvements/:id
 * Supprimer une amélioration
 */
app.delete('/api/improvements/:id', async (c) => {
  try {
    const { env } = c
    const id = c.req.param('id')
    
    const result = await env.DB.prepare(`
      DELETE FROM continuous_improvements WHERE id = ?
    `).bind(id).run()
    
    if (result.meta.changes === 0) {
      return c.json({
        success: false,
        error: 'Amélioration non trouvée'
      }, 404)
    }
    
    return c.json({
      success: true,
      message: 'Amélioration supprimée avec succès'
    })
    
  } catch (error) {
    console.error('❌ [API] Erreur suppression amélioration:', error)
    return serverError(c, error, 500);}
})

/**
 * GET /api/improvements/stats/:date
 * Statistiques des améliorations pour une date
 */
app.get('/api/improvements/stats/:date', async (c) => {
  try {
    const { env } = c
    const date = c.req.param('date')
    
    const result = await env.DB.prepare(`
      SELECT 
        category,
        COUNT(*) as count,
        SUM(CASE WHEN status = 'validated' THEN 1 ELSE 0 END) as validated_count,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_count
      FROM continuous_improvements
      WHERE date = ?
      GROUP BY category
    `).bind(date).all()
    
    return c.json({
      success: true,
      stats: result.results || []
    })
    
  } catch (error) {
    console.error('❌ [API] Erreur stats amélioration:', error)
    return serverError(c, error, 500);}
})

// ====================================================================
// 🔥 v9.6.25: CRON TRIGGER - Synchronisation automatique D1 → D2
// Exécution: Tous les jours à 03h00 UTC
// ====================================================================

/**
 * Handler pour les Cron Triggers Cloudflare
 * Synchronise les données de production (D1) vers l'historique (D2)
 * et purge optionnellement les anciennes données de D1
 */
async function scheduledHandler(
  event: ScheduledEvent,
  env: Bindings,
  ctx: ExecutionContext
): Promise<void> {
  const startTime = Date.now()
  console.log('🕐 [CRON] ========================================')
  console.log('🕐 [CRON] Démarrage synchronisation D1 → D2')
  console.log(`🕐 [CRON] Timestamp: ${new Date().toISOString()}`)
  console.log(`🕐 [CRON] Cron: ${event.cron}`)
  console.log('🕐 [CRON] ========================================')
  
  const { DB, D2 } = env
  
  if (!DB || !D2) {
    console.error('❌ [CRON] Bases de données non disponibles')
    return
  }
  
  try {
    // 📅 Calculer la date d'hier (données à synchroniser)
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    const targetDate = yesterday.toISOString().split('T')[0]
    
    // 📅 Calculer la date limite pour purge (données > 7 jours)
    const purgeDate = new Date()
    purgeDate.setDate(purgeDate.getDate() - 7)
    const purgeBefore = purgeDate.toISOString().split('T')[0]
    
    console.log(`📅 [CRON] Date cible sync: ${targetDate}`)
    console.log(`📅 [CRON] Purge données avant: ${purgeBefore}`)
    
    // ============================================================
    // ÉTAPE 1: Synchroniser les données de production D1 → D2
    // ============================================================
    console.log('📦 [CRON] ÉTAPE 1: Synchronisation production_data...')
    
    // Récupérer les données de la veille depuis D1
    const productionData = await DB.prepare(`
      SELECT * FROM production_data 
      WHERE production_date = ?
    `).bind(targetDate).all()
    
    const records = productionData.results || []
    console.log(`📊 [CRON] ${records.length} enregistrements production à synchroniser`)
    
    let syncedProduction = 0
    for (const record of records as any[]) {
      try {
        // 🔥 v9.7.7: INSERT OR IGNORE pour respecter les triggers NUCLEAR D2
        // REPLACE est interdit car équivalent à DELETE + INSERT
        await D2.prepare(`
          INSERT OR IGNORE INTO production_data 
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
        syncedProduction++
      } catch (err) {
        console.error(`⚠️ [CRON] Erreur sync production ${record.hour}:`, err)
      }
    }
    
    console.log(`✅ [CRON] ${syncedProduction}/${records.length} production synchronisés`)
    
    // ============================================================
    // ÉTAPE 2: Synchroniser les justifications D1 → D2
    // ============================================================
    console.log('📦 [CRON] ÉTAPE 2: Synchronisation justifications...')
    
    const justifData = await DB.prepare(`
      SELECT * FROM downtime_justifications 
      WHERE production_date = ?
    `).bind(targetDate).all()
    
    const justifications = justifData.results || []
    console.log(`📊 [CRON] ${justifications.length} justifications à synchroniser`)
    
    let syncedJustif = 0
    for (const j of justifications as any[]) {
      try {
        // 🔥 v9.7.7: INSERT OR IGNORE pour respecter les triggers NUCLEAR D2
        await D2.prepare(`
          INSERT OR IGNORE INTO downtime_justifications
          (production_date, hour, team_number, equipment_id, equipment_name, cause,
           duration_minutes, is_planned, comment, created_at, synced_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        `).bind(
          j.production_date, j.hour, j.team_number, j.equipment_id, j.equipment_name,
          j.cause, j.duration_minutes, j.is_planned, j.comment, j.created_at
        ).run()
        syncedJustif++
      } catch (err) {
        // Ignorer les erreurs de doublon
      }
    }
    
    console.log(`✅ [CRON] ${syncedJustif}/${justifications.length} justifications synchronisées`)
    
    // ============================================================
    // ÉTAPE 3: Mettre à jour les métadonnées de sync dans D2
    // ============================================================
    await D2.prepare(`
      UPDATE sync_metadata 
      SET last_sync_date = ?, last_sync_timestamp = CURRENT_TIMESTAMP, records_synced = ?
      WHERE id = 1
    `).bind(targetDate, syncedProduction).run()
    
    // ============================================================
    // ÉTAPE 4: Purge optionnelle des anciennes données D1 (> 7 jours)
    // ============================================================
    console.log('🗑️ [CRON] ÉTAPE 4: Purge des anciennes données D1...')
    
    // Compter avant purge
    const countBefore = await DB.prepare(`
      SELECT COUNT(*) as count FROM production_data WHERE production_date < ?
    `).bind(purgeBefore).first() as any
    
    const toPurge = countBefore?.count || 0
    
    if (toPurge > 0) {
      // Vérifier que les données sont bien dans D2 avant de purger
      const d2Count = await D2.prepare(`
        SELECT COUNT(*) as count FROM production_data WHERE production_date < ?
      `).bind(purgeBefore).first() as any
      
      if ((d2Count?.count || 0) >= toPurge * 0.9) { // Tolérance 90%
        // Purger production_data
        await DB.prepare(`
          DELETE FROM production_data WHERE production_date < ?
        `).bind(purgeBefore).run()
        
        // Purger justifications
        await DB.prepare(`
          DELETE FROM downtime_justifications WHERE production_date < ?
        `).bind(purgeBefore).run()
        
        console.log(`🗑️ [CRON] ${toPurge} anciens enregistrements purgés de D1`)
      } else {
        console.warn(`⚠️ [CRON] Purge annulée - D2 incomplet (D1: ${toPurge}, D2: ${d2Count?.count || 0})`)
      }
    } else {
      console.log('🗑️ [CRON] Aucune donnée à purger')
    }
    
    // ============================================================
    // ÉTAPE 5: Enregistrer dans le journal d'audit
    // ============================================================
    try {
      const auditEntry = {
        action: 'CRON_SYNC',
        production_date: targetDate,
        hour: '03h-04h',
        team_number: 0,
        field: 'system_sync',
        oldVal: null,
        newVal: JSON.stringify({
          synced_production: syncedProduction,
          synced_justifications: syncedJustif,
          purged_records: toPurge,
          duration_ms: Date.now() - startTime
        })
      }
      
      // Récupérer métadonnées chaîne audit
      const metadata = await D2.prepare(
        `SELECT last_sequence_number, last_entry_hash FROM audit_chain_metadata WHERE id = 1`
      ).first() as any
      
      const newSequence = (metadata?.last_sequence_number || 0) + 1
      const previousHash = metadata?.last_entry_hash || 'GENESIS'
      const timestamp = new Date().toISOString()
      
      // Générer hash
      const entryData = JSON.stringify({
        sequence: newSequence,
        previous: previousHash,
        timestamp: timestamp,
        action: 'CRON_SYNC',
        date: targetDate || null,
        hour: '03h-04h',
        team: 0 || null,
        field: 'system_sync',
        oldVal: null,
        newVal: auditEntry.newVal || null,
        operator: 'SYSTEM_CRON',
        reason: 'Synchronisation automatique nocturne'
      })
      
      const encoder = new TextEncoder()
      const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(entryData))
      const hashArray = Array.from(new Uint8Array(hashBuffer))
      const entryHash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
      
      await D2.batch([
        D2.prepare(`
          INSERT INTO audit_trail 
          (timestamp, action_type, table_name, production_date, hour, team_number,
           field_name, old_value, new_value, operator_id, change_reason,
           previous_hash, entry_hash, sequence_number)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
          timestamp, 'CRON_SYNC', 'system', targetDate, '03h-04h', 0,
          'system_sync', null, auditEntry.newVal,
          'SYSTEM_CRON', 'Synchronisation automatique nocturne',
          previousHash, entryHash, newSequence
        ),
        D2.prepare(`
          UPDATE audit_chain_metadata 
          SET last_sequence_number = ?, last_entry_hash = ?, total_entries = total_entries + 1
          WHERE id = 1
        `).bind(newSequence, entryHash)
      ])
      
      console.log(`📝 [CRON] Audit enregistré: séquence #${newSequence}`)
    } catch (auditErr) {
      console.warn('⚠️ [CRON] Erreur audit (non bloquant):', auditErr)
    }
    
    const duration = Date.now() - startTime
    console.log('🕐 [CRON] ========================================')
    console.log(`✅ [CRON] Synchronisation terminée en ${duration}ms`)
    console.log(`   → Production: ${syncedProduction} lignes`)
    console.log(`   → Justifications: ${syncedJustif} lignes`)
    console.log(`   → Purgé: ${toPurge} anciennes lignes`)
    console.log('🕐 [CRON] ========================================')
    
  } catch (error) {
    console.error('❌ [CRON] Erreur fatale:', error)
    throw error
  }
}

// Export avec support Cron Trigger
export default {
  fetch: app.fetch,
  scheduled: scheduledHandler
}
