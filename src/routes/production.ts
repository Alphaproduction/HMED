import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'

type Bindings = {
  DB: D1Database
  D2?: D1Database  // 🔥 v9.6.47: D2 pour audit_trail (optionnel - peut ne pas exister en local)
}

type Variables = {
  session: D1DatabaseSession
}

/**
 * 🔥 v9.6.12: Normalisation du format d'heure
 * Convertit les différents formats en format standard HHh-HHh
 * @param hour - Format entrant: '05:00', '05:00-06:00', '05h-06h', etc.
 * @returns Format normalisé: '05h-06h'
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
    console.log(`🔄 [v9.6.12] Normalisation heure: '${hour}' → '${normalized}'`)
    return normalized
  }
  
  // Aucune correspondance trouvée, retourner tel quel avec avertissement
  console.warn(`⚠️ [v9.6.12] Format d'heure non reconnu: '${hour}'`)
  return hour
}

/**
 * 🔥 v9.3.61: Agrégation des données par heure
 * Additionne les quantités des 2 équipes pour avoir UNE ligne par heure
 */
function aggregateByHour(data: any[]): any[] {
  const hourMap = new Map<string, any>()
  
  for (const row of data) {
    const hour = row.hour
    
    if (!hourMap.has(hour)) {
      // Première équipe pour cette heure
      hourMap.set(hour, {
        ...row,
        // Garder les valeurs de la première équipe comme base
        teams: [row.team_number]
      })
    } else {
      // Deuxième équipe : additionner les quantités
      const existing = hourMap.get(hour)!
      
      // Additionner quantity_produced et quantity_compliant
      const qtyProduced1 = parseInt(existing.quantity_produced) || 0
      const qtyProduced2 = parseInt(row.quantity_produced) || 0
      const qtyCompliant1 = parseInt(existing.quantity_compliant) || 0
      const qtyCompliant2 = parseInt(row.quantity_compliant) || 0
      
      existing.quantity_produced = String(qtyProduced1 + qtyProduced2)
      existing.quantity_compliant = String(qtyCompliant1 + qtyCompliant2)
      
      // Additionner downtime_minutes
      const downtime1 = parseFloat(existing.downtime_minutes) || 0
      const downtime2 = parseFloat(row.downtime_minutes) || 0
      existing.downtime_minutes = downtime1 + downtime2
      
      // Combiner les équipes
      existing.teams.push(row.team_number)
      
      // Mettre à jour is_justified (justifié si AU MOINS une équipe est justifiée)
      existing.is_justified = existing.is_justified || row.is_justified
      
      // Pour impact_trs/trg, prendre le minimum (plus restrictif)
      existing.impact_trs = Math.min(existing.impact_trs, row.impact_trs)
      existing.impact_trg = Math.min(existing.impact_trg, row.impact_trg)
      
      // 🔥 v9.5.14: Fusionner les justifications des 2 équipes
      if (row.justifications && row.justifications.length > 0) {
        existing.justifications = [...(existing.justifications || []), ...row.justifications]
      }
    }
  }
  
  // Convertir Map en Array
  return Array.from(hourMap.values())
}

export const productionRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>()

// 🔧 Schéma de validation pour PUT /api/production/:id
const updateProductionSchema = z.object({
  quantity_produced: z.union([z.string(), z.number(), z.null()]).optional(),
  quantity_compliant: z.union([z.string(), z.number(), z.null()]).optional(),
  operator_comment: z.string().optional(),
  fabrication_order: z.string().optional(),
  batch_number: z.string().optional(),
  hourlyTarget: z.number().min(0).optional(),
  downtime_minutes: z.number().optional(),
  // 🔧 v4.0.175: downtime_justified supprimé (migration 0016)
  // downtime_justified: z.union([z.number(), z.null()]).optional(),
  production_date: z.string().optional()
})

// 🔧 v9.1.0: Schéma pour sauvegarde multicouches (production-sync.js)
// 🔥 v9.4.6: Ajout supervisor_comment
const multiLayerSaveSchema = z.object({
  production_date: z.string(),
  date: z.string().optional(),  // Alias
  hour: z.string(),
  team_number: z.number(),
  quantity_produced: z.number().min(0).nullable().optional(),
  quantity_compliant: z.number().min(0).nullable().optional(),
  operator_comment: z.string().optional(),
  supervisor_comment: z.string().optional(),  // v9.4.6
  fabrication_order: z.string().optional(),
  batch_number: z.string().optional(),
  justifications: z.array(z.any()).optional()
})

// 🔧 Schéma de validation pour emergency-save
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

// 🔥 v9.1.0: Route POST /api/production (sauvegarde multicouches)
// Utilisée par production-sync.js pour sauvegarder vers D1
// 🔥 v9.3.80: D1 SESSION API - CORRECT - Utiliser session.getBookmark()
productionRoutes.post('/', zValidator('json', multiLayerSaveSchema), async (c) => {
  try {
    const { DB } = c.env
    if (!DB) {
      console.error('❌ [v9.1.0] D1 Database non disponible')
      return c.json({ success: false, error: 'Database unavailable' }, 503)
    }
    
    const payload = c.req.valid('json')
    const date = payload.production_date || payload.date
    // 🔥 v9.6.12: Normaliser le format d'heure pour éviter les doublons HH:00 vs HHh-HHh
    const hour = normalizeHourFormat(payload.hour)
    const { team_number, quantity_produced, quantity_compliant, operator_comment, supervisor_comment } = payload
    
    // 🔥 v9.4.6: Détection sauvegarde immédiate de commentaire
    const isImmediateSave = payload._immediate || c.req.header('X-Immediate-Save') === 'true'
    
    // 🚨 v9.6.13 FIX CRITIQUE: REJETER les requêtes avec produced=null ET compliant=null ET comment=''
    // PROBLÈME: Lors du changement de date, le frontend envoie des lignes vides → écrase les données D1 !
    // SOLUTION: Refuser ces requêtes côté serveur
    const hasNoData = (quantity_produced === null || quantity_produced === undefined) && 
                      (quantity_compliant === null || quantity_compliant === undefined) && 
                      (!operator_comment || operator_comment === '');
    
    if (hasNoData) {
      console.warn(`🛑 [v9.6.13] POST /api/production REJETÉ - tentative de sauvegarder NULL/NULL/''`);
      console.warn(`   → date: ${date}, hour: ${hour}, team: ${team_number}`);
      console.warn(`   → PROTECTION: Les données existantes ne seront PAS écrasées`);
      return c.json({ 
        success: true, 
        message: 'Ignored - empty data',
        protected: true,
        reason: 'v9.6.13: Empty data rejected to prevent overwriting existing values'
      }, 200); // 200 OK pour éviter les erreurs côté frontend
    }
    
    console.log(`💾 [v9.4.6 DEBUG] POST /api/production REÇU ${isImmediateSave ? '(IMMEDIATE)' : ''}`)
    console.log(`   → date: ${date}`)
    console.log(`   → hour: ${hour}`)
    console.log(`   → team_number: ${team_number}`)
    console.log(`   → quantity_produced: ${JSON.stringify(quantity_produced)} (type: ${typeof quantity_produced})`)
    console.log(`   → quantity_compliant: ${JSON.stringify(quantity_compliant)} (type: ${typeof quantity_compliant})`)
    console.log(`   → operator_comment: ${JSON.stringify(operator_comment)}`)
    console.log(`   → supervisor_comment: ${JSON.stringify(supervisor_comment)}`)
    console.log(`   → payload complet:`, JSON.stringify(payload))
    
    // 🔥 v9.3.80: CRÉER UNE SESSION D1 pour capturer le bookmark
    // Note: Si withSession() n'existe pas en local, DB sera utilisé directement
    let session: any = DB;
    let supportsSession = false;
    
    try {
      if (typeof (DB as any).withSession === 'function') {
        session = (DB as any).withSession('first-primary');
        supportsSession = true;
        console.log(`✅ [v9.3.80] Session D1 créée avec withSession('first-primary')`);
      } else {
        console.warn(`⚠️ [v9.3.80] withSession() non supporté (mode local?) - Utilisation de DB directement`);
      }
    } catch (err) {
      console.warn(`⚠️ [v9.3.80] Erreur création session:`, err);
      session = DB;
    }
    
    // 1️⃣ Créer la ligne si elle n'existe pas (INSERT OR IGNORE)
    const insertResult = await session.prepare(`
      INSERT OR IGNORE INTO production_data 
      (production_date, hour, team_number, quantity_produced, quantity_compliant, operator_comment, supervisor_comment)
      VALUES (?, ?, ?, NULL, NULL, '', '')
    `).bind(date, hour, team_number).run()
    
    console.log(`✅ [v9.4.6] INSERT OR IGNORE exécuté`)
    
    // 2️⃣ Mettre à jour avec les valeurs fournies (UPDATE)
    // 🔥 v9.4.6: Ajout supervisor_comment
    const updateSQL = `
      UPDATE production_data 
      SET quantity_produced = ?, 
          quantity_compliant = ?, 
          operator_comment = ?,
          supervisor_comment = ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE production_date = ? AND hour = ? AND team_number = ?
    `;
    
    const bindings = [
      quantity_produced ?? null, 
      quantity_compliant ?? null, 
      operator_comment || '', 
      supervisor_comment || '',
      date, 
      hour, 
      team_number
    ];
    
    console.log(`🔍 [v9.3.80] SQL UPDATE:`, updateSQL)
    console.log(`🔍 [v9.3.80] Bindings:`, bindings.map((b, i) => `[${i}]=${JSON.stringify(b)} (${typeof b})`).join(', '))
    
    const result = await session.prepare(updateSQL).bind(...bindings).run()
    
    // 🔥 v9.3.80: EXTRAIRE LE BOOKMARK avec session.getBookmark() (CORRECT)
    // ❌ v9.3.79 ERREUR: On cherchait dans result.meta['x-d1-bookmark'] → NULL
    // ✅ v9.3.80 CORRECT: Utiliser session.getBookmark() API
    let bookmark = null;
    
    if (supportsSession && typeof (session as any).getBookmark === 'function') {
      bookmark = (session as any).getBookmark();
      console.log(`✅ [v9.3.80] Bookmark extrait via session.getBookmark(): ${bookmark}`);
    } else {
      console.warn(`⚠️ [v9.3.80] getBookmark() non supporté (mode local?) - bookmark restera NULL`);
    }
    
    console.log(`✅ [v9.3.80] UPDATE exécuté`)
    console.log(`   → result.meta.changes: ${result.meta.changes}`)
    console.log(`   → result.meta.duration: ${result.meta.duration}`)
    console.log(`   → result.meta.served_by_region: ${(result.meta as any).served_by_region || 'undefined'}`)
    console.log(`   → result.meta.served_by_primary: ${(result.meta as any).served_by_primary || 'undefined'}`)
    console.log(`   → bookmark (via getBookmark): ${bookmark || 'NULL'}`)
    console.log(`   → result.meta complet:`, JSON.stringify(result.meta))
    
    // 🔥 v9.3.78: Vérification immédiate après sauvegarde
    // 🔥 v9.4.6: Ajout supervisor_comment
    const verification = await session.prepare(`
      SELECT id, production_date, hour, team_number, quantity_produced, quantity_compliant, operator_comment, supervisor_comment
      FROM production_data 
      WHERE production_date = ? AND hour = ? AND team_number = ?
    `).bind(date, hour, team_number).first()
    
    console.log(`🔍 [v9.4.6 VÉRIFICATION] DB après UPDATE:`)
    console.log(`   → id: ${verification?.id}`)
    console.log(`   → quantity_produced: ${JSON.stringify(verification?.quantity_produced)} (type: ${typeof verification?.quantity_produced})`)
    console.log(`   → quantity_compliant: ${JSON.stringify(verification?.quantity_compliant)} (type: ${typeof verification?.quantity_compliant})`)
    console.log(`   → operator_comment: ${JSON.stringify(verification?.operator_comment)}`)
    console.log(`   → supervisor_comment: ${JSON.stringify(verification?.supervisor_comment)}`)
    console.log(`   → verification complète:`, JSON.stringify(verification))
    
    // 🚨 v9.3.78: ALERTE si mismatch entre ce qu'on a envoyé et ce qu'on lit
    const mismatch = 
      verification?.quantity_produced !== (quantity_produced ?? null) ||
      verification?.quantity_compliant !== (quantity_compliant ?? null);
    
    if (mismatch) {
      console.error(`🚨🚨🚨 [v9.3.80 MISMATCH DÉTECTÉ] 🚨🚨🚨`)
      console.error(`   ENVOYÉ: produced=${JSON.stringify(quantity_produced)}, compliant=${JSON.stringify(quantity_compliant)}`)
      console.error(`   LU:     produced=${JSON.stringify(verification?.quantity_produced)}, compliant=${JSON.stringify(verification?.quantity_compliant)}`)
      console.error(`   → D1 N'A PAS PERSISTÉ LES DONNÉES CORRECTEMENT !`)
    } else {
      console.log(`✅ [v9.3.80] Vérification OK: données persistées correctement`)
    }
    
    // 🔥 v9.3.80: RETOURNER LE BOOKMARK DANS LA RÉPONSE
    return c.json({ 
      success: true, 
      message: 'Sauvegarde réussie',
      affected: result.meta.changes,
      verification: verification,
      // 🔥 v9.3.80: Bookmark D1 pour read-after-write consistency
      // Si NULL (mode local), le frontend utilisera le fallback (attente 5s)
      bookmark: bookmark,
      sessionSupported: supportsSession
    }, 200)
    
  } catch (error) {
    console.error('❌ [v9.3.78] Erreur POST /api/production:', error)
    return c.json({ success: false, error: String(error) }, 500)
  }
})

// 🚀 v9.6.3: BATCH SAVE + TRUST API RESPONSE
// Payload: { batch_id, timestamp, changes: [{ id, hour, team, data: {...}, local_truth_timestamp }] }
// Optimisation critique: réduit 16 requêtes en 1 seule + élimine Read-After-Write
// 🔥 v9.6.51: PROTECTION TRIPLE contre perte de données par sessions obsolètes
//   - Protection 1: Bloquer UPDATE 0 si D1 contient déjà valeur > 0
//   - Protection 2: Bloquer UPDATE 0 si ROLLBACK récent (< 5 min) dans D2
//   - Protection 3: Bloquer UPDATE 0 si valeur > 0 écrite récemment (< 10 min) dans D2
productionRoutes.post('/batch', async (c) => {
  const startTime = Date.now()
  
  try {
    const { DB } = c.env
    if (!DB) {
      console.error('❌ [v9.6.1] D1 Database non disponible pour batch')
      return c.json({ success: false, error: 'Database unavailable' }, 503)
    }
    
    const body = await c.req.json()
    
    // 🚀 v9.6.1: Supporter les deux formats de payload
    // Nouveau format: { batch_id, timestamp, changes: [...] }
    // Ancien format: { rows: [...] }
    const batchId = body.batch_id || `legacy_${Date.now()}`
    const changes = body.changes || body.rows || []
    
    if (!Array.isArray(changes) || changes.length === 0) {
      return c.json({ success: false, error: 'No changes to save' }, 400)
    }
    
    console.log(`🚀 [v9.6.47 BATCH] ID: ${batchId.substring(0, 8)}... | ${changes.length} ligne(s)`)
    
    // 🔥 Créer session D1 si supporté
    let session: any = DB
    let supportsSession = false
    
    try {
      if (typeof (DB as any).withSession === 'function') {
        session = (DB as any).withSession('first-primary')
        supportsSession = true
      }
    } catch (err) {
      console.warn(`⚠️ [v9.6.1] Session non supportée`)
      session = DB
    }
    
    // 🚀 v9.6.1: BATCH D1 - Construire les statements
    const statements: any[] = []
    const verifiedData: Record<string, any> = {}
    
    let skippedCount = 0; // v9.6.13: Compteur de lignes vides ignorées
    
    for (const change of changes) {
      // Extraire les données selon le format (nouveau ou legacy)
      let date: string, hour: string, team: number
      let produced: any, compliant: any, comment: string, supervisor: string
      
      if (change.data) {
        // Nouveau format v9.6.1
        date = change.production_date
        // 🔥 v9.6.12: Normaliser le format d'heure
        hour = normalizeHourFormat(change.hour)
        team = change.team
        produced = change.data.quantity_produced
        compliant = change.data.quantity_compliant
        comment = change.data.comment || ''
        supervisor = ''
      } else {
        // Ancien format legacy
        date = change.production_date || change.date
        // 🔥 v9.6.12: Normaliser le format d'heure
        hour = normalizeHourFormat(change.hour)
        team = change.team_number
        produced = change.quantity_produced
        compliant = change.quantity_compliant
        comment = change.operator_comment || ''
        supervisor = change.supervisor_comment || ''
      }
      
      // 🚨 v9.6.13 FIX CRITIQUE: IGNORER les lignes vides pour ne pas écraser les données existantes
      const hasNoData = (produced === null || produced === undefined) && 
                        (compliant === null || compliant === undefined) && 
                        (!comment || comment === '');
      
      if (hasNoData) {
        console.warn(`🛑 [v9.6.13 BATCH] IGNORÉ: ${hour} T${team} - ligne vide (NULL/NULL/'')`);
        skippedCount++;
        continue; // Skip cette entrée, NE PAS créer de statements UPDATE
      }
      
      // 🔥 v9.6.51: PROTECTION SERVEUR TRIPLE contre écrasement données
      // Vérifie 3 conditions AVANT d'accepter un UPDATE vers 0/null
      const isZeroOrEmpty = produced === 0 || produced === '0' || produced === '00' || produced === null || produced === '';
      
      if (isZeroOrEmpty) {
        let shouldBlock = false;
        let blockReason = '';
        
        // 🛡️ PROTECTION 1: Vérifier si une valeur > 0 existe ACTUELLEMENT dans D1
        try {
          const currentValue = await session.prepare(`
            SELECT quantity_produced, updated_at 
            FROM production_data 
            WHERE production_date = ? AND hour = ? AND team_number = ?
          `).bind(date, hour, team).first() as any;
          
          if (currentValue && currentValue.quantity_produced !== null) {
            const existingValue = parseInt(String(currentValue.quantity_produced), 10);
            if (existingValue > 0) {
              // 🔥 v9.6.51: Bloquer si valeur > 0 existe - session obsolète essaie d'écraser
              shouldBlock = true;
              blockReason = `D1 contient ${existingValue} (updated: ${currentValue.updated_at}) - session obsolète bloquée`;
            }
          }
        } catch (d1Error) {
          console.warn(`⚠️ [v9.6.51] Erreur vérification D1:`, d1Error);
        }
        
        // 🛡️ PROTECTION 2: Vérifier si un ROLLBACK récent existe dans D2 audit_trail
        if (!shouldBlock && c.env.D2) {
          try {
            const recentRollback = await c.env.D2.prepare(`
              SELECT id, new_value, timestamp 
              FROM audit_trail 
              WHERE production_date = ? 
                AND hour = ? 
                AND team_number = ? 
                AND field_name = 'quantity_produced' 
                AND action_type = 'ROLLBACK'
                AND datetime(timestamp) > datetime('now', '-5 minutes')
              ORDER BY timestamp DESC 
              LIMIT 1
            `).bind(date, hour, team).first() as any;
            
            if (recentRollback) {
              shouldBlock = true;
              blockReason = `ROLLBACK récent: ${recentRollback.new_value} at ${recentRollback.timestamp}`;
            }
          } catch (auditError) {
            console.warn(`⚠️ [v9.6.51] Erreur vérification audit D2:`, auditError);
          }
        }
        
        // 🛡️ PROTECTION 3: Vérifier si une valeur > 0 a été écrite récemment dans D2 audit_trail
        if (!shouldBlock && c.env.D2) {
          try {
            const recentPositiveValue = await c.env.D2.prepare(`
              SELECT id, new_value, timestamp 
              FROM audit_trail 
              WHERE production_date = ? 
                AND hour = ? 
                AND team_number = ? 
                AND (field_name = 'quantity_produced' OR field_name = 'production_entry')
                AND action_type = 'UPDATE'
                AND datetime(timestamp) > datetime('now', '-10 minutes')
              ORDER BY timestamp DESC 
              LIMIT 1
            `).bind(date, hour, team).first() as any;
            
            if (recentPositiveValue) {
              // Parser la valeur (peut être JSON ou directe)
              let recentValue = 0;
              try {
                const parsed = JSON.parse(recentPositiveValue.new_value);
                recentValue = parseInt(parsed.quantity_produced || '0', 10);
              } catch {
                recentValue = parseInt(String(recentPositiveValue.new_value || '0'), 10);
              }
              
              if (recentValue > 0) {
                shouldBlock = true;
                blockReason = `Valeur ${recentValue} écrite récemment (${recentPositiveValue.timestamp}) - sync obsolète bloquée`;
              }
            }
          } catch (auditError) {
            console.warn(`⚠️ [v9.6.51] Erreur vérification valeur récente D2:`, auditError);
          }
        }
        
        // 🚫 Bloquer si une des protections s'est déclenchée
        if (shouldBlock) {
          console.warn(`🚫 [v9.6.51 PROTECTION] BLOQUÉ: ${hour} T${team} - Tentative d'écraser avec 0/null`);
          console.warn(`   └─ Raison: ${blockReason}`);
          skippedCount++;
          continue; // Skip cette entrée - protéger les données existantes
        }
      }
      
      // INSERT OR IGNORE
      statements.push(
        session.prepare(`
          INSERT OR IGNORE INTO production_data 
          (production_date, hour, team_number, quantity_produced, quantity_compliant, operator_comment, supervisor_comment)
          VALUES (?, ?, ?, NULL, NULL, '', '')
        `).bind(date, hour, team)
      )
      
      // UPDATE
      statements.push(
        session.prepare(`
          UPDATE production_data 
          SET quantity_produced = ?, 
              quantity_compliant = ?, 
              operator_comment = ?,
              supervisor_comment = ?,
              updated_at = CURRENT_TIMESTAMP
          WHERE production_date = ? AND hour = ? AND team_number = ?
        `).bind(
          produced ?? null,
          compliant ?? null,
          comment,
          supervisor,
          date,
          hour,
          team
        )
      )
      
      // Préparer les données vérifiées pour la réponse (TRUST API)
      verifiedData[String(change.id)] = {
        quantity_produced: produced,
        quantity_compliant: compliant
      }
    }
    
    console.log(`📊 [v9.6.47] Exécution batch: ${statements.length} statements`)
    
    // 🔥 v9.6.47: Si tous les statements ont été skippés (protection ROLLBACK),
    // retourner un succès avec message explicatif au lieu d'erreur
    if (statements.length === 0) {
      const duration = Date.now() - startTime
      console.log(`✅ [v9.6.47 ROLLBACK PROTECTION] Toutes les lignes protégées - aucune mise à jour effectuée`)
      return c.json({
        success: true,
        batch_id: batchId,
        message: `Batch protégé: ${skippedCount} ligne(s) protégée(s) par ROLLBACK récent`,
        count: 0,
        total_received: changes.length,
        skipped_count: skippedCount,
        rollback_protected: true,  // v9.6.47: Flag pour indiquer protection active
        duration: duration,
        bookmark: null,
        sessionSupported: false,
        processedIds: [],
        verified_data: {}
      }, 200)
    }
    
    // 🚀 Exécuter toutes les requêtes en une seule transaction batch
    const results = await session.batch(statements)
    
    // Extraire le bookmark
    let bookmark = null
    if (supportsSession && typeof (session as any).getBookmark === 'function') {
      bookmark = (session as any).getBookmark()
    }
    
    const duration = Date.now() - startTime
    const savedCount = changes.length - skippedCount
    console.log(`✅ [v9.6.13 BATCH] ${savedCount}/${changes.length} lignes en ${duration}ms (${skippedCount} vides ignorées)`)
    
    // 🚀 v9.6.3: Réponse enrichie avec TOUT ce dont le client a besoin pour TRUST
    // Le client ne fera AUCUN GET après ce POST - il fait confiance à cette réponse
    // 🚀 v9.6.13: Ajout skipped_count pour transparence
    return c.json({
      success: true,
      batch_id: batchId,
      message: `Batch save: ${savedCount}/${changes.length} lignes (${skippedCount} vides ignorées)`,
      count: savedCount,
      total_received: changes.length,
      skipped_count: skippedCount, // v9.6.13: Nombre de lignes vides ignorées
      duration: duration,
      // 🔖 Bookmark D1 pour cohérence si besoin de lecture future
      bookmark: bookmark,
      sessionSupported: supportsSession,
      // 🚀 v9.6.3: Liste des IDs traités pour déverrouillage côté client
      processedIds: changes.map((row: any) => row.id),
      // 🚀 v9.6.3: Données "officielles" écrites - le client compare et nettoie
      verified_data: verifiedData
    }, 200)
    
  } catch (error) {
    const duration = Date.now() - startTime
    console.error(`❌ [v9.6.0] Erreur BATCH après ${duration}ms:`, error)
    return c.json({ success: false, error: String(error) }, 500)
  }
})

// Route: POST /api/production/ensure
productionRoutes.post('/ensure', async (c) => {
  try {
    const { DB } = c.env
    
    if (!DB) {
      console.error('❌ D1 Database binding not available')
      return c.json({
        success: false,
        error: 'Database Unavailable',
        message: 'Le service de base de données D1 n\'est pas configuré.'
      }, 503)
    }
    
    const requestBody = await c.req.json()
    const date = requestBody.date
    // 🔥 v9.6.12: Normaliser le format d'heure
    const hour = normalizeHourFormat(requestBody.hour)
    const team_number = requestBody.team_number
    
    if (!date || !hour || !team_number) {
      console.warn('⚠️ [/api/production/ensure] Missing required parameters:', { date, hour, team_number })
      return c.json({
        success: false,
        error: 'Invalid Request',
        message: 'Les paramètres date, hour et team_number sont requis.'
      }, 400)
    }
    
    // 🔥 v4.0.193: INSERT sans is_justified (colonne supprimée par migration 0016)
    // Migration 0016 a éliminé la redondance architecturale
    // is_justified est maintenant calculé dynamiquement via EXISTS
    
    // Tente d'insérer, ignore si existe déjà (contrainte UNIQUE)
    await DB.prepare(`
      INSERT OR IGNORE INTO production_data 
      (production_date, hour, team_number, quantity_produced, quantity_compliant, operator_comment, fabrication_order, batch_number)
      VALUES (?, ?, ?, NULL, NULL, '', '', '')
    `).bind(date, hour, team_number).run()
    
    // Récupérer l'ID + calculer is_justified dynamiquement via EXISTS
    const entry = await DB.prepare(`
      SELECT 
        pd.id,
        EXISTS (
          SELECT 1 FROM downtime_justifications dj
          WHERE dj.production_date = pd.production_date 
            AND dj.hour = pd.hour 
            AND dj.team_number = pd.team_number
        ) AS is_justified
      FROM production_data pd
      WHERE pd.production_date = ? AND pd.hour = ? AND pd.team_number = ?
    `).bind(date, hour, team_number).first()
    
    if (!entry) {
      throw new Error('Failed to create or retrieve entry')
    }
    
    console.log(`✅ [v4.0.193] ensure result: ID=${entry.id}, is_justified=${entry.is_justified}`)
    return c.json({ success: true, id: entry.id, is_justified: entry.is_justified })
  } catch (error) {
    console.error('❌ [/api/production/ensure] Database error:', error)
    return c.json({
      success: false,
      error: 'Database Error',
      message: 'Erreur lors de la création de l\'entrée de production.'
    }, 500)
  }
})

// Route: GET /api/production/:date
// 🔥 v9.3.80: D1 SESSION API - CORRECT - Utiliser withSession(bookmark)
productionRoutes.get('/:date', async (c) => {
  try {
    // 🔧 FIX: Support DB direct (local) ET session (production)
    let session = c.get('session') || c.env.DB
    if (!session) {
      throw new Error('D1 Database non disponible');
    }

    const date = c.req.param('date')
    const team = c.req.query('team') || 'all'
    
    // 🔥 v9.3.80: RÉCUPÉRER LE BOOKMARK DEPUIS LE HEADER
    const bookmark = c.req.header('x-d1-bookmark');
    
    console.log(`📊 [API GET /api/production/${date}] Team filter: ${team}`)
    console.log(`🔖 [v9.3.80] x-d1-bookmark reçu: ${bookmark || 'none'}`)
    
    // 🔥 v9.3.80: SI BOOKMARK FOURNI, créer une session D1 avec withSession(bookmark)
    // ❌ v9.3.79 ERREUR: On utilisait withBookmark() → méthode inexistante
    // ✅ v9.3.80 CORRECT: Utiliser withSession(bookmark)
    if (bookmark && c.env.DB) {
      try {
        if (typeof (c.env.DB as any).withSession === 'function') {
          session = (c.env.DB as any).withSession(bookmark);
          console.log(`✅ [v9.3.80] Session D1 créée avec withSession(bookmark) pour read-after-write consistency`);
        } else {
          console.warn(`⚠️ [v9.3.80] withSession() non supporté (mode local?) - Utilisation DB directement`);
        }
      } catch (err) {
        console.warn(`⚠️ [v9.3.80] Erreur création session avec bookmark:`, err);
        // Fallback: utiliser DB direct (eventual consistency)
      }
    }
    
    // 🔧 v4.0.127: CAST INTEGER pour retirer .0 des quantités (1503.0 → 1503)
    // 🔥 v4.0.133: Calculer downtime_minutes DYNAMIQUEMENT basé sur quantity_produced et hourly_objective
    let query = `
      SELECT 
        id, 
        production_date as date,
        hour, 
        team_number, 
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
        CASE
          WHEN quantity_produced = '00' THEN 60.0
          WHEN quantity_produced IS NULL OR quantity_produced = '' THEN 0
          WHEN hourly_objective IS NULL OR hourly_objective <= 0 THEN 0
          ELSE ROUND((1.0 - (
            CAST(
              CASE 
                WHEN quantity_produced LIKE '%.%' OR quantity_produced LIKE '%,%' THEN 
                  REPLACE(REPLACE(quantity_produced, ',', '.'), ' ', '')
                ELSE quantity_produced
              END AS REAL
            ) / CAST(hourly_objective AS REAL)
          )) * 60.0, 2)
        END AS downtime_minutes,
        operator_comment,
        fabrication_order,
        batch_number,
        hourly_objective as hourlyTarget,
        -- 🔧 v4.0.175: Calculer is_justified via EXISTS (migration 0016)
        EXISTS (
          SELECT 1 FROM downtime_justifications dj
          WHERE dj.production_date = production_data.production_date 
            AND dj.hour = production_data.hour 
            AND dj.team_number = production_data.team_number
        ) AS is_justified,
        -- 🐛 v9.3.6: Récupérer impactTRS et impactTRG pour graphique TRS/TRG correct
        COALESCE((
          SELECT impactTRS FROM downtime_justifications dj
          WHERE dj.production_date = production_data.production_date 
            AND dj.hour = production_data.hour 
            AND dj.team_number = production_data.team_number
          LIMIT 1
        ), 1) AS impact_trs,
        COALESCE((
          SELECT impactTRG FROM downtime_justifications dj
          WHERE dj.production_date = production_data.production_date 
            AND dj.hour = production_data.hour 
            AND dj.team_number = production_data.team_number
          LIMIT 1
        ), 1) AS impact_trg,
        -- 🔥 v9.5.14: Récupérer les détails des justifications (category, reason, duration_minutes)
        -- Format JSON: [{"category": "...", "reason": "...", "duration_minutes": ...}, ...]
        (
          SELECT json_group_array(json_object(
            'category', dj.category,
            'reason', dj.reason,
            'duration_minutes', dj.duration_minutes
          ))
          FROM downtime_justifications dj
          WHERE dj.production_date = production_data.production_date 
            AND dj.hour = production_data.hour 
            AND dj.team_number = production_data.team_number
        ) AS justifications_json,
        created_at,
        updated_at
      FROM production_data 
      WHERE production_date = ?
    `
    
    const bindings = [date]
    
    if (team !== 'all') {
      query += ' AND team_number = ?'
      bindings.push(parseInt(team))
    }
    
    query += ' ORDER BY hour, team_number'
    
    const result = await session.prepare(query).bind(...bindings).all()
    
    console.log(`✅ [API GET /api/production/${date}] ${result.results?.length || 0} entrées trouvées`)
    
    // 🔥 v9.5.14: Parser les justifications JSON avant agrégation
    const dataWithJustifications = (result.results || []).map((row: any) => {
      let justifications = [];
      try {
        if (row.justifications_json && row.justifications_json !== '[]') {
          justifications = JSON.parse(row.justifications_json);
        }
      } catch (e) {
        console.warn(`⚠️ [v9.5.14] Erreur parsing JSON justifications:`, e);
      }
      return {
        ...row,
        justifications,
        justifications_json: undefined // Supprimer le champ brut
      };
    });
    
    console.log(`🔍 [v9.5.14] ${dataWithJustifications.filter((r: any) => r.justifications.length > 0).length} lignes avec justifications`);
    
    // 🔥 v9.3.61: FIX DUPLICATION HEURES GRAPHIQUE
    // Problème: Graphique affiche toutes les lignes (Team 1 + Team 2) = heures en double
    // Solution: Grouper par heure (additionner les quantités des 2 équipes)
    const aggregatedData = aggregateByHour(dataWithJustifications)
    console.log(`📊 [v9.3.61] Agrégation: ${dataWithJustifications.length} lignes → ${aggregatedData.length} heures uniques`)
    
    return c.json({ success: true, data: aggregatedData })
  } catch (error) {
    console.error('D1 Error:', error);
    return c.json({
      success: false,
      error: 'Database Unavailable',
      message: 'Le service de base de données D1 est inaccessible.'
    }, 503);
  }
})

// Route: PUT /api/production/:id
productionRoutes.put('/:id', zValidator('json', updateProductionSchema), async (c) => {
  try {
    // 🔧 FIX: Support DB direct (local) ET session (production)
    const session = c.get('session') || c.env.DB
    if (!session) {
      throw new Error('D1 Database non disponible');
    }

    let id = c.req.param('id')
    
    // 🔧 v4.0.79: Gérer les IDs temporaires "temp-[TIMESTAMP]-[START_HOUR]h-[END_HOUR]h-[TEAM]"
    if (id.startsWith('temp-')) {
      const parts = id.split('-')
      
      // Format attendu: temp-1762467029736-14h-15h-2 (5 parties)
      if (parts.length >= 5) {
        const timestamp = parts[1]
        const startHour = parts[2].replace('h', '')
        const endHour = parts[3].replace('h', '')
        const team = parts[4]
        
        // 🔧 v4.0.79b: Format sans espaces pour matcher la DB (13h-14h pas 13h - 14h)
        const formattedHour = `${startHour}h-${endHour}h`
        
        const validatedData = c.req.valid('json');
        const production_date = validatedData.production_date
        
        if (!production_date) {
          console.error(`❌ [v4.0.79] production_date manquant pour temp ID: ${id}`)
          return c.json({ success: false, error: 'production_date required for temp IDs' }, 400)
        }
        
        console.log(`🔧 [v4.0.79] ID temporaire détecté: ${id}`)
        console.log(`🔍 [v4.0.79] Parsing: timestamp=${timestamp}, hour=${formattedHour}, team=${team}`)
        console.log(`🔍 [v4.0.79] Résolution: date=${production_date}, hour=${formattedHour}, team=${team}`)
        
        const existing = await session.prepare(`
          SELECT id FROM production_data 
          WHERE production_date = ? AND hour = ? AND team_number = ?
        `).bind(production_date, formattedHour, parseInt(team)).first()
        
        if (existing) {
          id = String(existing.id)
          console.log(`✅ [v4.0.79] ID résolu: temp → ${id}`)
        } else {
          console.error(`❌ [v4.0.79] Aucune entrée trouvée pour: date=${production_date}, hour=${formattedHour}, team=${team}`)
          return c.json({ success: false, error: 'Entry not found for temp ID' }, 404)
        }
      } else {
        console.error(`❌ [v4.0.79] Format d'ID temporaire invalide: ${id} (attendu: temp-TIMESTAMP-STARTh-ENDh-TEAM)`)
        return c.json({ success: false, error: 'Invalid temporary ID format' }, 400)
      }
    }
    
    const validatedData = c.req.valid('json')
    console.log(`📝 [API PUT /api/production/${id}] Données validées:`, JSON.stringify(validatedData))
    
    const { 
      quantity_produced, 
      quantity_compliant, 
      operator_comment,
      fabrication_order,
      batch_number,
      hourlyTarget,
      downtime_minutes
      // 🔧 v4.0.175: downtime_justified supprimé (migration 0016)
      // downtime_justified
    } = validatedData
  
    // ✅ v4.0.122: SINGLE SOURCE OF TRUTH - Frontend calcule TOUJOURS downtime_minutes
    // Backend utilise UNIQUEMENT la valeur envoyée (pas de fallback)
    const downtime = downtime_minutes !== undefined && downtime_minutes !== null 
      ? downtime_minutes 
      : undefined;  // ✅ Si absent, ne pas calculer (laisser undefined)
    
    if (downtime !== undefined) {
      console.log(`✅ [v4.0.122] Downtime reçu du frontend: ${downtime.toFixed(2)} min`);
    } else {
      console.warn(`⚠️ [v4.0.122] downtime_minutes absent - ligne non mise à jour`);
    }
  
    const normalizeValue = (val: any, fieldName: string = 'unknown'): string | null => {
      const original = val
      if (val === null || val === undefined || val === '') {
        console.log(`🔧 [normalizeValue] ${fieldName}: ${JSON.stringify(original)} → null (empty)`)
        return null
      }
      let str = String(val)
      
      if (str === '00') {
        console.log(`✅ [normalizeValue] ${fieldName}: "${original}" → "00" (preserved)`)
        return '00'
      }
      
      if (str.includes(',')) {
        str = str.replace(/,/g, '.')
        console.log(`🔧 [normalizeValue] ${fieldName}: Virgule détectée "${original}" → "${str}"`)
      }
      
      const num = Number(str)
      if (isNaN(num)) {
        console.log(`⚠️ [normalizeValue] ${fieldName}: "${original}" → null (NaN après nettoyage)`)
        return null
      }
      const result = String(Math.floor(num))
      console.log(`🔧 [normalizeValue] ${fieldName}: "${original}" → "${result}" (cleaned)`)
      return result
    }
  
    const updates = []
    const bindings = []
  
    if (quantity_produced !== undefined) {
      updates.push('quantity_produced = ?')
      bindings.push(normalizeValue(quantity_produced, 'quantity_produced'))
    }
  
    if (quantity_compliant !== undefined) {
      updates.push('quantity_compliant = ?')
      bindings.push(normalizeValue(quantity_compliant, 'quantity_compliant'))
    }
  
    if (downtime !== undefined) {
      updates.push('downtime_minutes = ?')
      bindings.push(downtime)
    }
  
    if (operator_comment !== undefined) {
      updates.push('operator_comment = ?')
      bindings.push(operator_comment)
    }
  
    if (fabrication_order !== undefined) {
      updates.push('fabrication_order = ?')
      bindings.push(fabrication_order || '')
    }
  
    if (batch_number !== undefined) {
      updates.push('batch_number = ?')
      bindings.push(batch_number || '')
    }
  
    if (hourlyTarget !== undefined && hourlyTarget > 0) {
      updates.push('hourly_objective = ?')
      bindings.push(hourlyTarget)
    }
  
    // 🔧 v4.0.175: downtime_justified supprimé (migration 0016)
    // Plus besoin de mettre à jour manuellement, calculé via EXISTS
    // if (downtime_justified !== undefined) {
    //   updates.push('downtime_justified = ?')
    //   bindings.push(downtime_justified)
    // }
  
    updates.push('updated_at = CURRENT_TIMESTAMP')
    bindings.push(id)
  
    if (updates.length === 0) {
      console.warn(`⚠️ [API PUT /api/production/${id}] Aucun champ à mettre à jour`)
      return c.json({ success: false, error: 'No fields to update' }, 400)
    }
  
    const invalidBindings = bindings.filter((b, i) => b === undefined)
    if (invalidBindings.length > 0) {
      console.error(`❌ [API PUT /api/production/${id}] Bindings invalides détectés:`, bindings)
      return c.json({ success: false, error: 'Invalid bindings' }, 400)
    }
  
    console.log(`🔍 [API PUT /api/production/${id}] SQL: UPDATE production_data SET ${updates.join(', ')} WHERE id = ?`)
    console.log(`🔍 [API PUT /api/production/${id}] Bindings (${bindings.length}):`, bindings)
  
    const result = await session.prepare(`
      UPDATE production_data 
      SET ${updates.join(', ')}
      WHERE id = ?
    `).bind(...bindings).run()
  
    if (result.meta && result.meta.changes === 0) {
      console.warn(`⚠️ [API PUT /api/production/${id}] Aucune ligne affectée (ID introuvable)`)
      return c.json({ success: false, error: 'Record not found' }, 404)
    }
  
    console.log(`✅ [API PUT /api/production/${id}] Mise à jour réussie:`, result.meta)
    return c.json({ success: true, meta: result.meta })
  } catch (error) {
    console.error('D1 Error:', error)
    return c.json({
      success: false,
      error: 'Database Unavailable',
      message: 'Le service de base de données D1 est inaccessible.'
    }, 503)
  }
})

// Route: POST /api/production/emergency-save
productionRoutes.post('/emergency-save', zValidator('json', emergencySaveSchema), async (c) => {
  try {
    const session = c.get('session')
    if (!session) {
      throw new Error('D1 session non disponible')
    }
    
    const { id, quantity_produced, quantity_compliant, operator_comment, fabrication_order, batch_number, hourlyTarget } = c.req.valid('json')
    
    // 🔥 v5.1.0 FIX CAUSE RACINE: Valider et nettoyer les valeurs avant sauvegarde
    // PROBLÈME: Le frontend peut envoyer "null" (string) au lieu de null (value)
    // SOLUTION: Convertir "null" string → NULL, conserver 0 comme 0
    const sanitizeValue = (val: any): number | null => {
      // Si "null" string ou null ou undefined → NULL
      if (val === "null" || val === null || val === undefined || val === "") {
        return null;
      }
      // Si nombre → convertir et valider
      const num = Number(val);
      if (isNaN(num)) {
        return null; // Valeur invalide → NULL
      }
      return Math.floor(num); // Retourner nombre entier (0 est valide!)
    };
    
    const safeQuantityProduced = sanitizeValue(quantity_produced);
    const safeQuantityCompliant = sanitizeValue(quantity_compliant);
    
    const safeHourlyTarget = hourlyTarget && hourlyTarget > 0 ? hourlyTarget : 2400
    const theoreticalRate = safeHourlyTarget / 60
    const expectedProduction = safeHourlyTarget
    const actualProduction = safeQuantityProduced !== null ? safeQuantityProduced : 0
    const downtime = safeQuantityProduced === null ? null : Math.max(0, (expectedProduction - actualProduction) / theoreticalRate)
    
    console.log(`🧹 [v5.1.0] Données nettoyées: produced=${quantity_produced}→${safeQuantityProduced}, compliant=${quantity_compliant}→${safeQuantityCompliant}`);
    
    await session.prepare(`
      UPDATE production_data 
      SET quantity_produced = ?, 
          quantity_compliant = ?, 
          downtime_minutes = ?,
          operator_comment = ?,
          fabrication_order = ?,
          batch_number = ?,
          hourly_objective = ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).bind(safeQuantityProduced, safeQuantityCompliant, downtime, operator_comment || '', fabrication_order || '', batch_number || '', safeHourlyTarget, id).run()
    
    return c.json({ success: true })
  } catch (error) {
    console.error('Emergency save error:', error)
    return c.json({ success: false, error: String(error) }, 500)
  }
})

// Route: POST /api/production/reset/:date
// 🔄 v4.0.119: Réinitialiser les données de production pour une date
productionRoutes.post('/reset/:date', async (c) => {
  try {
    // 🔧 v4.0.119: Utiliser DB avec fallback pour mode local
    const { DB } = c.env
    if (!DB) {
      console.error('❌ D1 Database binding not available')
      return c.json({
        success: false,
        error: 'Database Unavailable',
        message: 'Le service de base de données D1 n\'est pas configuré.'
      }, 503)
    }

    const date = c.req.param('date')
    console.log(`🔄 [v4.0.175] Réinitialisation atomique pour ${date}...`)
    
    // 🎯 v4.0.175: TRANSACTION ATOMIQUE avec DB.batch()
    // Op 1: UPDATE production_data (reset toutes colonnes sauf downtime_justified qui n'existe plus)
    // Op 2: DELETE downtime_justifications
    
    const updateStmt = DB.prepare(`
      UPDATE production_data 
      SET 
        quantity_produced = NULL,
        quantity_compliant = NULL,
        downtime_minutes = 0,
        operator_comment = '',
        fabrication_order = '',
        batch_number = '',
        rework_quantity = 0,
        updated_at = CURRENT_TIMESTAMP
      WHERE production_date = ?
    `).bind(date);
    
    const deleteStmt = DB.prepare(`
      DELETE FROM downtime_justifications WHERE production_date = ?
    `).bind(date);
    
    // 🎯 EXÉCUTION ATOMIQUE: [UPDATE, DELETE]
    // Si l'une échoue, toutes sont annulées (rollback automatique)
    const [updateResult, deleteResult] = await DB.batch([updateStmt, deleteStmt]);
    
    const rowsAffected = updateResult.meta?.changes || 0;
    const justificationsCleared = deleteResult.meta?.changes || 0;
    
    console.log(`✅ [v4.0.175] Transaction atomique réussie: ${rowsAffected} lignes réinitialisées, ${justificationsCleared} justifications supprimées`)
    
    return c.json({ 
      success: true, 
      rowsAffected,
      justificationsCleared,
      message: `${rowsAffected} enregistrements réinitialisés pour le ${date} (Transaction atomique)`
    })
  } catch (error) {
    console.error('❌ Reset error:', error)
    return c.json({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Erreur inconnue' 
    }, 500)
  }
})
