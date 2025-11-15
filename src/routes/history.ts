import { Hono } from 'hono'

type Bindings = { DB: D1Database }
type Variables = { session: D1DatabaseSession }

export const historyRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>()

// ==========================================
// 📅 ROUTES HISTORIQUE PRODUCTION
// ==========================================

// GET /api/production/history/days - Liste des jours avec données
historyRoutes.get('/days', async (c) => {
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
    return c.json({
      success: false,
      error: 'Database Error',
      message: error.message
    }, 500)
  }
})

// GET /api/production/history/day/:date - Détails d'un jour spécifique
historyRoutes.get('/day/:date', async (c) => {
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
    
    // 🔧 v4.0.173: SUPPRIMÉ - downtime_column_state n'existe plus (migration 0015)
    // La table était orpheline et jamais utilisée par l'API
    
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
      // 🔧 v4.0.173: columnState supprimé (table inexistante)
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
    return c.json({
      success: false,
      error: 'Database Error',
      message: error.message
    }, 500)
  }
})
