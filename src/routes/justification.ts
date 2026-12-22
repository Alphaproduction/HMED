import { Hono } from 'hono'
import type { JustificationInput } from '../types/justification'

interface ExistingJustificationRow {
  category?: string
  reason?: string
  duration_minutes?: number
  priority?: string
  status?: string
  type?: string
  impactTRS?: number
  impactTRG?: number
}
import { serverError } from '../middleware/errors'

type Bindings = { DB: D1Database }
type Variables = { session: D1DatabaseSession }

export const justificationRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>()

// ==========================================
// 📋 ROUTES JUSTIFICATIONS D'ARRÊTS
// ==========================================

// GET /api/downtime-justifications/stats - Statistiques de la table
justificationRoutes.get('/stats', async (c) => {
  const session = c.get('session') || c.env.DB;
  if (!session) {
    console.error('❌ [GET /api/downtime-justifications/stats] D1 session non disponible');
    return c.json({ success: false, error: 'Database Unavailable' }, 503);
  }

  try {
    const countResult = await session.prepare(`
      SELECT COUNT(*) as count FROM downtime_justifications
    `).first() as any;

    const count = countResult?.count || 0;
    console.log(`✅ [v10.3.2] ${count} justifications dans downtime_justifications`);

    return c.json({
      success: true,
      count,
      table: 'downtime_justifications',
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
    console.error('❌ [GET /api/downtime-justifications/stats]:', error);
    return serverError(c, error, 500);
  }
})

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

    const { date, hour, team } = data;
    const justifications: JustificationInput[] = data.justifications;

    // 🎯 v9.9.0: MERGE INTELLIGENT - Charger existantes avant sauvegarde
    // PROBLÈME v4.0.175: DELETE systématique pouvait perdre justifications si données partielles
    // SOLUTION: Charger existantes, merger avec nouvelles, sauvegarder ensemble
    console.log(`🔄 [v9.9.0] MERGE intelligent pour ${hour}_${team}: charger + merger + sauvegarder ${justifications.length} justifications...`);

    // 1. Charger les justifications existantes depuis D1
    const { results: existingJustifications } = await session.prepare(
      `SELECT * FROM downtime_justifications WHERE production_date = ? AND hour = ? AND team_number = ?`
    ).bind(date, hour, team).all<ExistingJustificationRow>();
    
    console.log(`📦 [v9.9.0] ${existingJustifications ? existingJustifications.length : 0} justifications existantes trouvées`);
    
    // 2. Créer un Map des nouvelles justifications pour vérifier duplicates
    const newJustificationsMap = new Map<string, JustificationInput>();
    justifications.forEach((j) => {
      const key = `${j.equipment || j.category}_${j.cause || j.reason}_${j.duration}`;
      newJustificationsMap.set(key, j);
    });
    
    // 3. Fusionner: garder existantes non remplacées + ajouter nouvelles
    const mergedJustifications = [...justifications];
    if (existingJustifications && existingJustifications.length > 0) {
      existingJustifications.forEach(existing => {
        const key = `${existing.category}_${existing.reason}_${existing.duration_minutes}`;
        if (!newJustificationsMap.has(key)) {
          // Cette justification existante n'est pas dans les nouvelles → la conserver
          mergedJustifications.push({
            equipment: existing.category,
            cause: existing.reason,
            duration: existing.duration_minutes,
            priority: existing.priority,
            status: existing.status,
            type: existing.type,
            impactTRS: existing.impactTRS === 1,
            impactTRG: existing.impactTRG === 1
          });
          console.log(`🔄 [v9.9.0] Conservation justification existante: ${existing.reason} (${existing.duration_minutes}min)`);
        }
      });
    }
    
    console.log(`✅ [v9.9.0] Total après merge: ${mergedJustifications.length} justifications (${justifications.length} nouvelles + ${mergedJustifications.length - justifications.length} conservées)`);
    
    // 4. DELETE toutes les anciennes (maintenant on va insérer le merge complet)
    const deleteStmt = session.prepare(
      `DELETE FROM downtime_justifications WHERE production_date = ? AND hour = ? AND team_number = ?`
    ).bind(date, hour, team);

    // 5. Préparer les INSERT des justifications mergées (nouvelles + conservées)
    const insertStmt = session.prepare(
      `INSERT INTO downtime_justifications (production_date, hour, team_number, category, reason, duration_minutes, priority, status, type, impactTRS, impactTRG)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const insertBatch = mergedJustifications.map(j => {
      console.log(`💾 [v9.9.0 MERGE] Préparation: ${j.cause || j.reason} (${j.duration}min, type=${j.type || 'legacy'})`);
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

    // 6. EXÉCUTION ATOMIQUE: [DELETE, ...INSERTS mergés]
    // Si l'une échoue, toutes sont annulées (rollback automatique)
    if (insertBatch.length > 0) {
      const atomicBatch = [deleteStmt, ...insertBatch];
      await session.batch(atomicBatch);
      console.log(`✅ [v9.9.0] Transaction MERGE réussie: 1 DELETE + ${insertBatch.length} INSERT(s) (${justifications.length} nouvelles + ${insertBatch.length - justifications.length} conservées)`);
      
      // Vérification post-transaction
      const { results: verification } = await session.prepare(
        `SELECT * FROM downtime_justifications WHERE production_date = ? AND hour = ? AND team_number = ?`
      ).bind(date, hour, team).all();
      console.log(`🔎 [v9.9.0] Vérification finale: ${verification ? verification.length : 0} justifications en D1`);
      
      // 🔧 v4.0.175: PLUS DE UPDATE production_data.downtime_justified
      // La colonne n'existe plus (migration 0016)
      // L'état justified sera calculé via EXISTS dans les requêtes de lecture
    } else {
      // Si aucune justification mergée, supprimer quand même les anciennes
      await deleteStmt.run();
      console.log(`✅ [v9.9.0] Anciennes justifications supprimées (aucune nouvelle après merge)`);
    }

    return c.json({ success: true, inserted: insertBatch.length });

  } catch (error) {
    const err = error as Error;
    console.error('❌ [POST /api/downtime-justifications] Erreur:', err.message, err.stack);
    return serverError(c, error, 500);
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
    
    const count = results ? results.length : 0;
    console.log(`✅ [Justifications] ${count} chargées pour ${date}`);
    
    if (results && results.length > 0) {
      console.log(`📋 [Justifications] Première:`, results[0]);
    }
    
    return c.json({ 
      success: true, 
      justifications: results || [],
      count: count,
      date: date
    });

  } catch (error) {
    const err = error as Error;
    console.error('❌ [GET /api/downtime-justifications] Erreur:', err.message);
    return serverError(c, error, 500);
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
    return serverError(c, error, 500);
  }
})
