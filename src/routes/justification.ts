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

    // 🎯 v4.0.175: TRANSACTION ATOMIQUE avec DB.batch()
    // Opérations: DELETE anciennes + INSERT nouvelles (plus de UPDATE downtime_justified)
    console.log(`🔄 [v4.0.175] Transaction atomique pour ${hour}_${team}: DELETE + ${justifications.length} INSERT...`);

    // 1. Préparer le DELETE des anciennes justifications
    const deleteStmt = session.prepare(
      `DELETE FROM downtime_justifications WHERE production_date = ? AND hour = ? AND team_number = ?`
    ).bind(date, hour, team);

    // 2. Préparer les INSERT des nouvelles justifications
    const insertStmt = session.prepare(
      `INSERT INTO downtime_justifications (production_date, hour, team_number, category, reason, duration_minutes, priority, status, type, impactTRS, impactTRG)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const insertBatch = justifications.map(j => {
      console.log(`💾 [Justifications] Préparation: ${j.cause || j.reason} (${j.duration}min, type=${j.type || 'legacy'})`);
      return insertStmt.bind(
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

    // 🎯 EXÉCUTION ATOMIQUE: [DELETE, ...INSERTS]
    // Si l'une échoue, toutes sont annulées (rollback automatique)
    if (insertBatch.length > 0) {
      const atomicBatch = [deleteStmt, ...insertBatch];
      await session.batch(atomicBatch);
      console.log(`✅ [v4.0.175] Transaction atomique réussie: 1 DELETE + ${insertBatch.length} INSERT(s)`);
      
      // Vérification post-transaction
      const { results: verification } = await session.prepare(
        `SELECT * FROM downtime_justifications WHERE production_date = ? AND hour = ? AND team_number = ?`
      ).bind(date, hour, team).all();
      console.log(`🔎 [Justifications] Vérification: ${verification ? verification.length : 0} trouvées`);
      
      // 🔧 v4.0.175: PLUS DE UPDATE production_data.downtime_justified
      // La colonne n'existe plus (migration 0016)
      // L'état justified sera calculé via EXISTS dans les requêtes de lecture
    } else {
      // Si aucune justification à insérer, supprimer quand même les anciennes
      await deleteStmt.run();
      console.log(`✅ [v4.0.175] Anciennes justifications supprimées (aucune nouvelle)`);
    }

    return c.json({ success: true, inserted: insertBatch.length });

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
// 🔧 v4.0.175: Plus besoin de UPDATE production_data.downtime_justified (colonne supprimée)
justificationRoutes.delete('/:date/:hour/:team', async (c) => {
  const session = c.get('session') || c.env.DB;
  if (!session) {
    console.error('❌ [DELETE /api/downtime-justifications] D1 session non disponible');
    return c.json({ success: false, error: 'Database Unavailable' }, 503);
  }

  try {
    const { date, hour, team } = c.req.param();
    
    console.log(`🗑️ [v4.0.175] Suppression justifications: date=${date}, hour=${hour}, team=${team}`);
    
    // 🎯 Simple DELETE - Pas besoin de batch (1 seule opération)
    const stmt = session.prepare(`
      DELETE FROM downtime_justifications 
      WHERE production_date = ? AND hour = ? AND team_number = ?
    `);
    
    const result = await stmt.bind(date, hour, parseInt(team)).run();
    
    console.log(`✅ [v4.0.175] Supprimée: ${result.meta.changes} ligne(s)`);
    // Note: production_data.downtime_justified n'existe plus (migration 0016)
    // L'état justified sera recalculé automatiquement via EXISTS dans les lectures
    
    return c.json({ 
      success: true, 
      message: 'Justification deleted successfully (atomic operation)',
      deletedCount: result.meta.changes 
    });
    
  } catch (err) {
    const error = err as Error;
    console.error('❌ [DELETE /api/downtime-justifications] Erreur:', error.message);
    return c.json({ success: false, error: 'Database Error', message: error.message }, 500);
  }
})
