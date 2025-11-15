import { Hono } from 'hono'

type Bindings = { DB: D1Database }
type Variables = { session: D1DatabaseSession }

export const justificationRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>()

// ==========================================
// 📋 ROUTES JUSTIFICATIONS D'ARRÊTS
// ==========================================

// POST /api/downtime-justifications - Créer/Mettre à jour justifications
justificationRoutes.post('/', async (c) => {
  const session = c.get('session') || c.env.DB;
  if (!session) {
    console.error('❌ [POST /api/downtime-justifications] D1 session non disponible');
    return c.json({ success: false, error: 'Database Unavailable' }, 503);
  }

  try {
    const data = await c.req.json();
    
    // Validation stricte
    if (!data.date || !data.hour || !data.team) {
      console.error('❌ [POST /api/downtime-justifications] Données invalides: manque date/hour/team', data);
      return c.json({ success: false, error: 'Missing required fields: date, hour, team' }, 400);
    }

    // Si pas de justifications array, retourner succès vide
    if (!Array.isArray(data.justifications)) {
      console.warn('⚠️ [POST /api/downtime-justifications] Format ancien détecté (pas de justifications array)', data);
      return c.json({ success: true, inserted: 0, message: 'No justifications provided' }, 200);
    }

    const { date, hour, team, justifications } = data;

    // Supprimer les anciennes justifications avant d'insérer les nouvelles
    console.log(`🗑️ [Justifications] Suppression anciennes pour ${hour}_${team}...`);
    await session.prepare(
      `DELETE FROM downtime_justifications WHERE production_date = ? AND hour = ? AND team_number = ?`
    ).bind(date, hour, team).run();
    console.log(`✅ [Justifications] Anciennes supprimées`);

    // Préparer la requête d'insertion avec colonnes type/impactTRS/impactTRG
    const stmt = session.prepare(
      `INSERT INTO downtime_justifications (production_date, hour, team_number, category, reason, duration_minutes, priority, status, type, impactTRS, impactTRG)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    // Créer un batch de requêtes
    const batch = justifications.map(j => {
      console.log(`💾 [Justifications] Préparation: ${j.cause || j.reason} (${j.duration}min, type=${j.type || 'legacy'})`);
      return stmt.bind(
        date,
        hour,
        team,
        j.equipment || j.category,
        j.cause || j.reason,
        j.duration,
        j.priority || 'medium',
        j.status || 'pending',
        j.type || 'legacy',
        j.impactTRS !== undefined ? (j.impactTRS ? 1 : 0) : 1,
        j.impactTRG !== undefined ? (j.impactTRG ? 1 : 0) : 1
      );
    });

    // Exécuter toutes les insertions en une seule transaction
    if (batch.length > 0) {
      await session.batch(batch);
      console.log(`✅ [Justifications] ${batch.length} justification(s) sauvegardée(s) pour ${hour}_${team}`);
      
      // Vérifier que les données ont été sauvegardées
      const { results: verification } = await session.prepare(
        `SELECT * FROM downtime_justifications WHERE production_date = ? AND hour = ? AND team_number = ?`
      ).bind(date, hour, team).all();
      console.log(`🔎 [Justifications] Vérification: ${verification ? verification.length : 0} trouvées`);
      
      // Mettre à jour downtime_justified dans production_data
      console.log(`🔧 [Justifications] Mise à jour downtime_justified=1 pour ${hour}_${team}...`);
      const updateResult = await session.prepare(
        `UPDATE production_data 
         SET downtime_justified = 1, updated_at = CURRENT_TIMESTAMP 
         WHERE production_date = ? AND hour = ? AND team_number = ?`
      ).bind(date, hour, team).run();
      console.log(`✅ [Justifications] downtime_justified mis à jour:`, updateResult.meta);
    }

    return c.json({ success: true, inserted: batch.length });

  } catch (error) {
    const err = error as Error;
    console.error('❌ [POST /api/downtime-justifications] Erreur:', err.message, err.stack);
    return c.json({ success: false, error: 'Database Error', message: err.message }, 500);
  }
})

// GET /api/downtime-justifications/:date - Charger justifications pour une date
justificationRoutes.get('/:date', async (c) => {
  const session = c.get('session') || c.env.DB;
  if (!session) {
    console.error('❌ [GET /api/downtime-justifications] D1 session non disponible');
    return c.json({ success: false, error: 'Database Unavailable' }, 503);
  }

  try {
    const { date } = c.req.param();
    const team = c.req.query('team');
    
    console.log(`🔍 [Justifications] Chargement pour date=${date}, team=${team}`);
    
    let query: string;
    let bindings: (string | number)[];
    
    // Si une équipe est spécifiée, filtrer par équipe
    if (team) {
      query = `SELECT * FROM downtime_justifications WHERE production_date = ? AND team_number = ?`;
      bindings = [date, parseInt(team)];
      console.log(`📊 [Justifications] Filtre par équipe: ${team}`);
    } else {
      query = `SELECT * FROM downtime_justifications WHERE production_date = ?`;
      bindings = [date];
      console.log(`📊 [Justifications] Toutes les équipes`);
    }
    
    const { results } = await session.prepare(query).bind(...bindings).all();
    
    console.log(`✅ [Justifications] ${results ? results.length : 0} chargées pour ${date}`);
    
    if (results && results.length > 0) {
      console.log(`📋 [Justifications] Première:`, results[0]);
    }
    
    return c.json({ success: true, justifications: results || [] });

  } catch (error) {
    const err = error as Error;
    console.error('❌ [GET /api/downtime-justifications] Erreur:', err.message);
    return c.json({ success: false, error: 'Database Error', message: err.message }, 500);
  }
})

// DELETE /api/downtime-justifications/:date/:hour/:team - Supprimer justification
justificationRoutes.delete('/:date/:hour/:team', async (c) => {
  const session = c.get('session') || c.env.DB;
  if (!session) {
    console.error('❌ [DELETE /api/downtime-justifications] D1 session non disponible');
    return c.json({ success: false, error: 'Database Unavailable' }, 503);
  }

  try {
    const { date, hour, team } = c.req.param();
    
    console.log(`🗑️ [Justifications] Suppression: date=${date}, hour=${hour}, team=${team}`);
    
    const stmt = session.prepare(`
      DELETE FROM downtime_justifications 
      WHERE production_date = ? AND hour = ? AND team_number = ?
    `);
    
    const result = await stmt.bind(date, hour, parseInt(team)).run();
    
    console.log(`✅ [Justifications] Supprimée: ${result.meta.changes} ligne(s)`);
    
    return c.json({ 
      success: true, 
      message: 'Justification deleted successfully',
      deletedCount: result.meta.changes 
    });
    
  } catch (err) {
    const error = err as Error;
    console.error('❌ [DELETE /api/downtime-justifications] Erreur:', error.message);
    return c.json({ success: false, error: 'Database Error', message: error.message }, 500);
  }
})
