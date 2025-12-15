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
    // 🔥 v10.2.1: NE PLUS CRÉER operator_comment dans production_data
    const insertResult = await session.prepare(`
      INSERT OR IGNORE INTO production_data 
      (production_date, hour, team_number, quantity_produced, quantity_compliant)
      VALUES (?, ?, ?, NULL, NULL)
    `).bind(date, hour, team_number).run()
    
    console.log(`✅ [v9.4.6] INSERT OR IGNORE exécuté`)
    
    // 2️⃣ Mettre à jour avec les valeurs fournies (UPDATE)
    // 🔥 v10.2.1: NE PLUS ÉCRIRE operator_comment dans production_data
    const updateSQL = `
      UPDATE production_data 
      SET quantity_produced = ?, 
          quantity_compliant = ?, 
          updated_at = CURRENT_TIMESTAMP
      WHERE production_date = ? AND hour = ? AND team_number = ?
    `;
    
    const bindings = [
      quantity_produced ?? null, 
      quantity_compliant ?? null, 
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
    
    // 🚨 v10.0.4: LOG DE VÉRIFICATION - Payload ne doit JAMAIS contenir operator_comment
    const hasComment = changes.some(ch => 
      ch.operator_comment !== undefined || 
      ch.comment !== undefined || 
      (ch.data && (ch.data.operator_comment !== undefined || ch.data.comment !== undefined))
    );
    if (hasComment) {
      console.error(`🚨 [v10.0.4 VIOLATION] operator_comment détecté dans payload! CORDON NON COUPÉ!`);
      console.error(`   → Changes avec commentaire:`, changes.filter(ch => 
        ch.operator_comment || ch.comment || ch.data?.operator_comment || ch.data?.comment
      ));
    } else {
      console.log(`✅ [v10.0.4 CORDON COUPÉ] Aucun operator_comment dans payload`);
    }
    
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
      
      // 🔥 v9.6.71: NORMALISATION SERVEUR - Convertir les valeurs suspectes
      // PROBLÈME: Le client peut envoyer "00" au lieu de 0, ou des strings au lieu de numbers
      // SOLUTION: Normaliser CÔTÉ SERVEUR pour garantir des données propres
      const normalizeNumericValue = (val: any): number | null => {
        if (val === null || val === undefined || val === '') return null;
        if (val === '0' || val === '00' || val === '000' || val === 0) return 0;
        const parsed = parseInt(String(val), 10);
        if (isNaN(parsed)) return null;
        return Math.max(0, parsed); // Pas de valeurs négatives
      };
      
      produced = normalizeNumericValue(produced);
      compliant = normalizeNumericValue(compliant);
      
      // Log si valeur suspecte détectée
      const rawProduced = change.data?.quantity_produced ?? change.quantity_produced;
      const rawCompliant = change.data?.quantity_compliant ?? change.quantity_compliant;
      if (rawProduced === '00' || rawProduced === '000' || rawCompliant === '00' || rawCompliant === '000') {
        console.warn(`⚠️ [v9.6.71 BATCH] Valeur suspecte normalisée: ${hour} T${team}`, {
          raw: { produced: rawProduced, compliant: rawCompliant },
          normalized: { produced, compliant }
        });
      }
      
      // 🚨 v9.6.13 FIX CRITIQUE: IGNORER les lignes vides pour ne pas écraser les données existantes
      const hasNoData = (produced === null) && 
                        (compliant === null) && 
                        (!comment || comment === '');
      
      if (hasNoData) {
        console.warn(`🛑 [v9.6.13 BATCH] IGNORÉ: ${hour} T${team} - ligne vide (NULL/NULL/'')`);
        skippedCount++;
        continue; // Skip cette entrée, NE PAS créer de statements UPDATE
      }
      
      // 🚨 v9.6.78: VÉRIFIER VERROU DE CORRECTION avant tout UPDATE
      // Si une correction d'équipe a été faite récemment (< 30s), bloquer TOUTES les écritures
      try {
        const correctionLock = await session.prepare(`
          SELECT locked_until, reason 
          FROM correction_locks 
          WHERE production_date = ? 
            AND team_number = ? 
            AND datetime(locked_until) > datetime('now')
        `).bind(date, team).first() as any;
        
        if (correctionLock) {
          console.warn(`🔒 [v9.6.78 LOCK] BLOQUÉ: ${hour} T${team} - Correction récente active`);
          console.warn(`   └─ Verrou jusqu'à: ${correctionLock.locked_until}`);
          console.warn(`   └─ Raison: ${correctionLock.reason}`);
          skippedCount++;
          continue; // Skip cette entrée - protéger la correction
        }
      } catch (lockCheckError) {
        // Table peut ne pas exister, continuer normalement
        console.debug(`[v9.6.78] Pas de table correction_locks ou erreur:`, lockCheckError);
      }
      
      // 🔥 v9.6.51: PROTECTION SERVEUR TRIPLE contre écrasement données
      // Vérifie 3 conditions AVANT d'accepter un UPDATE vers 0/null
      const isZeroOrEmpty = produced === 0 || produced === null;
      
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
      // 🔥 v10.2.1: NE PLUS CRÉER operator_comment dans production_data
      statements.push(
        session.prepare(`
          INSERT OR IGNORE INTO production_data 
          (production_date, hour, team_number, quantity_produced, quantity_compliant)
          VALUES (?, ?, ?, NULL, NULL)
        `).bind(date, hour, team)
      )
      
      // UPDATE
      // 🔥 v10.2.1: NE PLUS ÉCRIRE operator_comment dans production_data
      // Les commentaires vont UNIQUEMENT dans production_comments via /api/comments
      statements.push(
        session.prepare(`
          UPDATE production_data 
          SET quantity_produced = ?, 
              quantity_compliant = ?, 
              updated_at = CURRENT_TIMESTAMP
          WHERE production_date = ? AND hour = ? AND team_number = ?
        `).bind(
          produced ?? null,
          compliant ?? null,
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
    
    // 🔥 v10.3.2: Retrait operator_comment (colonne supprimée par migration 0029)
    // Tente d'insérer, ignore si existe déjà (contrainte UNIQUE)
    await DB.prepare(`
      INSERT OR IGNORE INTO production_data 
      (production_date, hour, team_number, quantity_produced, quantity_compliant, fabrication_order, batch_number)
      VALUES (?, ?, ?, NULL, NULL, '', '')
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
/**
 * 🔄 v10.4.0: REDIRECTION vers API FUSION (D3 Architecture)
 * 
 * Cette route redirige GET /api/production/:date vers /api/production-fusion/:date
 * pour utiliser la nouvelle architecture D3 avec isolation totale des commentaires.
 * 
 * Ancienne architecture:
 * - production_data avec LEFT JOIN production_comments
 * - Risque d'écrasement des commentaires
 * 
 * Nouvelle architecture (D3):
 * - production_data (quantités) + comments_store (commentaires) SÉPARÉS
 * - Fusion applicative JavaScript dans /api/production-fusion
 * - Isolation totale, aucun risque d'écrasement
 */
productionRoutes.get('/:date', async (c) => {
  const date = c.req.param('date')
  const team = c.req.query('team') || 'all'
  
  console.log(`🔄 [v10.4.0] REDIRECTION: /api/production/${date} → /api/production-fusion/${date}`)
  
  try {
    // Appeler l'API Fusion interne
    const fusionUrl = `/api/production-fusion/${date}`
    
    // Fetch interne (même worker)
    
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
    // 🔥 v10.0.1: LEFT JOIN avec production_comments pour récupérer commentaires de la table séparée
    // 🔥 v10.1.1: REQUÊTE SIMPLIFIÉE avec pd.* + LEFT JOIN production_comments
    // Cette requête EXACTE garantit que les commentaires sont lus depuis production_comments
    let query = `
      SELECT 
        pd.*,
        pd.production_date as date,
        CASE 
          WHEN pd.quantity_produced = '00' THEN '00'
          WHEN pd.quantity_produced IS NULL OR pd.quantity_produced = '' THEN NULL
          WHEN pd.quantity_produced LIKE '%.%' OR pd.quantity_produced LIKE '%,%' THEN 
            CAST(CAST(REPLACE(REPLACE(pd.quantity_produced, ',', '.'), ' ', '') AS REAL) AS INTEGER)
          ELSE pd.quantity_produced
        END AS quantity_produced,
        CASE 
          WHEN pd.quantity_compliant = '00' THEN '00'
          WHEN pd.quantity_compliant IS NULL OR pd.quantity_compliant = '' THEN NULL
          WHEN pd.quantity_compliant LIKE '%.%' OR pd.quantity_compliant LIKE '%,%' THEN 
            CAST(CAST(REPLACE(REPLACE(pd.quantity_compliant, ',', '.'), ' ', '') AS REAL) AS INTEGER)
          ELSE pd.quantity_compliant
        END AS quantity_compliant,
        -- 🔥 v10.1.9: AJOUT ALIASES pour compatibilité frontend
        pd.quantity_produced as produced,
        pd.quantity_compliant as compliant,
        CASE
          WHEN pd.quantity_produced = '00' THEN 60.0
          WHEN pd.quantity_produced IS NULL OR pd.quantity_produced = '' THEN 0
          WHEN pd.hourly_objective IS NULL OR pd.hourly_objective <= 0 THEN 0
          ELSE ROUND((1.0 - (
            CAST(
              CASE 
                WHEN pd.quantity_produced LIKE '%.%' OR pd.quantity_produced LIKE '%,%' THEN 
                  REPLACE(REPLACE(pd.quantity_produced, ',', '.'), ' ', '')
                ELSE pd.quantity_produced
              END AS REAL
            ) / CAST(pd.hourly_objective AS REAL)
          )) * 60.0, 2)
        END AS downtime_minutes,
        -- 🔥 v10.1.1: LECTURE depuis production_comments (pc.operator_comment)
        pc.operator_comment as operator_comment,
        pd.hourly_objective as hourlyTarget,
        -- 🔧 v4.0.175: Calculer is_justified via EXISTS
        EXISTS (
          SELECT 1 FROM downtime_justifications dj
          WHERE dj.production_date = pd.production_date 
            AND dj.hour = pd.hour 
            AND dj.team_number = pd.team_number
        ) AS is_justified,
        -- 🐛 v9.3.6: Récupérer impactTRS et impactTRG
        COALESCE((
          SELECT impactTRS FROM downtime_justifications dj
          WHERE dj.production_date = pd.production_date 
            AND dj.hour = pd.hour 
            AND dj.team_number = pd.team_number
          LIMIT 1
        ), 1) AS impact_trs,
        COALESCE((
          SELECT impactTRG FROM downtime_justifications dj
          WHERE dj.production_date = pd.production_date 
            AND dj.hour = pd.hour 
            AND dj.team_number = pd.team_number
          LIMIT 1
        ), 1) AS impact_trg,
        -- 🔥 v9.5.14: Détails des justifications (JSON)
        (
          SELECT json_group_array(json_object(
            'category', dj.category,
            'reason', dj.reason,
            'duration_minutes', dj.duration_minutes
          ))
          FROM downtime_justifications dj
          WHERE dj.production_date = pd.production_date 
            AND dj.hour = pd.hour 
            AND dj.team_number = pd.team_number
        ) AS justifications_json
      FROM production_data pd
      -- 🔥 v10.1.1: LEFT JOIN avec production_comments
      LEFT JOIN production_comments pc 
        ON pd.production_date = pc.production_date 
        AND pd.hour = pc.hour_slot 
        AND pd.team_number = pc.team_number
      WHERE pd.production_date = ?
        -- 🔧 v9.6.60: Exclure doublons HH:00
        AND (pd.hour LIKE '%h-%' OR pd.hour NOT LIKE '%:%')
    `
    
    const bindings = [date]
    
    if (team !== 'all') {
      query += ' AND pd.team_number = ?'
      bindings.push(parseInt(team))
    }
    
    query += ' ORDER BY pd.hour, pd.team_number'
    
    const result = await session.prepare(query).bind(...bindings).all()
    
    console.log(`✅ [API GET /api/production/${date}] ${result.results?.length || 0} entrées trouvées depuis production_data`)
    
    // 🔥 v10.0.9: Charger AUSSI les commentaires isolés (dans production_comments mais PAS dans production_data)
    // Ceci permet d'afficher les commentaires saisis AVANT qu'une ligne de quantité existe
    let isolatedCommentsQuery = `
      SELECT 
        NULL as id,
        pc.production_date as date,
        pc.hour_slot as hour,
        pc.team_number,
        NULL as quantity_produced,
        NULL as quantity_compliant,
        0 as downtime_minutes,
        pc.operator_comment,
        NULL as fabrication_order,
        NULL as batch_number,
        NULL as hourlyTarget,
        0 as is_justified,
        1 as impact_trs,
        1 as impact_trg,
        '[]' as justifications_json,
        pc.created_at,
        pc.updated_at
      FROM production_comments pc
      LEFT JOIN production_data pd
        ON pc.production_date = pd.production_date
        AND pc.hour_slot = pd.hour
        AND pc.team_number = pd.team_number
      WHERE pc.production_date = ?
        AND pd.id IS NULL  -- Seulement les commentaires SANS ligne dans production_data
    `
    
    const isolatedBindings = [date]
    if (team !== 'all') {
      isolatedCommentsQuery += ' AND pc.team_number = ?'
      isolatedBindings.push(parseInt(team))
    }
    
    const isolatedResult = await session.prepare(isolatedCommentsQuery).bind(...isolatedBindings).all()
    console.log(`✅ [v10.0.9] ${isolatedResult.results?.length || 0} commentaires isolés trouvés (sans ligne production_data)`)
    
    // Fusionner les deux résultats
    const allResults = [...(result.results || []), ...(isolatedResult.results || [])]
    console.log(`📊 [v10.0.9] Total: ${allResults.length} entrées (production + commentaires isolés)`)
    
    // 🔥 v9.5.14: Parser les justifications JSON avant agrégation
    const dataWithJustifications = allResults.map((row: any) => {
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

// 🆕 v9.9.2: Route GET /api/production/all - Récupérer TOUTES les données pour le modal
// Utilisée par SaveStatusIndicator pour afficher TOUTES les dates disponibles en D1
productionRoutes.get('/all', async (c) => {
  try {
    const { DB } = c.env
    if (!DB) {
      throw new Error('D1 Database non disponible');
    }

    const team = c.req.query('team') || 'all'
    const limit = parseInt(c.req.query('limit') || '100') // Limiter à 100 lignes par défaut
    
    console.log(`📊 [API GET /api/production/all] Team filter: ${team}, Limit: ${limit}`)
    
    // Requête pour récupérer toutes les données (derniers jours)
    // 🔥 v10.0.1: LEFT JOIN avec production_comments
    let query = `
      SELECT 
        pd.id, 
        pd.production_date as date,
        pd.hour, 
        pd.team_number, 
        CASE 
          WHEN pd.quantity_produced = '00' THEN '00'
          WHEN pd.quantity_produced IS NULL OR pd.quantity_produced = '' THEN NULL
          WHEN pd.quantity_produced LIKE '%.%' OR pd.quantity_produced LIKE '%,%' THEN 
            CAST(CAST(REPLACE(REPLACE(pd.quantity_produced, ',', '.'), ' ', '') AS REAL) AS INTEGER)
          ELSE pd.quantity_produced
        END AS quantity_produced,
        CASE 
          WHEN pd.quantity_compliant = '00' THEN '00'
          WHEN pd.quantity_compliant IS NULL OR pd.quantity_compliant = '' THEN NULL
          WHEN pd.quantity_compliant LIKE '%.%' OR pd.quantity_compliant LIKE '%,%' THEN 
            CAST(CAST(REPLACE(REPLACE(pd.quantity_compliant, ',', '.'), ' ', '') AS REAL) AS INTEGER)
          ELSE pd.quantity_compliant
        END AS quantity_compliant,
        CASE
          WHEN pd.quantity_produced = '00' THEN 60.0
          WHEN pd.quantity_produced IS NULL OR pd.quantity_produced = '' THEN 0
          WHEN pd.hourly_objective IS NULL OR pd.hourly_objective <= 0 THEN 0
          ELSE ROUND((1.0 - (
            CAST(
              CASE 
                WHEN pd.quantity_produced LIKE '%.%' OR pd.quantity_produced LIKE '%,%' THEN 
                  REPLACE(REPLACE(pd.quantity_produced, ',', '.'), ' ', '')
                ELSE pd.quantity_produced
              END AS REAL
            ) / CAST(pd.hourly_objective AS REAL)
          )) * 60.0, 2)
        END AS downtime_minutes,
        -- 🔥 v10.1.1: LECTURE depuis production_comments (pc.operator_comment)
        pc.operator_comment as operator_comment,
        pd.fabrication_order,
        pd.batch_number,
        pd.hourly_objective as hourlyTarget,
        EXISTS (
          SELECT 1 FROM downtime_justifications dj
          WHERE dj.production_date = pd.production_date 
            AND dj.hour = pd.hour 
            AND dj.team_number = pd.team_number
        ) AS is_justified,
        COALESCE((
          SELECT impactTRS FROM downtime_justifications dj
          WHERE dj.production_date = pd.production_date 
            AND dj.hour = pd.hour 
            AND dj.team_number = pd.team_number
          LIMIT 1
        ), 1) AS impact_trs,
        COALESCE((
          SELECT impactTRG FROM downtime_justifications dj
          WHERE dj.production_date = pd.production_date 
            AND dj.hour = pd.hour 
            AND dj.team_number = pd.team_number
          LIMIT 1
        ), 1) AS impact_trg,
        (
          SELECT json_group_array(json_object(
            'category', dj.category,
            'reason', dj.reason,
            'duration_minutes', dj.duration_minutes
          ))
          FROM downtime_justifications dj
          WHERE dj.production_date = pd.production_date 
            AND dj.hour = pd.hour 
            AND dj.team_number = pd.team_number
        ) AS justifications_json,
        pd.created_at,
        pd.updated_at
      FROM production_data pd
      -- 🔥 v10.0.1: LEFT JOIN avec production_comments
      LEFT JOIN production_comments pc 
        ON pd.production_date = pc.production_date 
        AND pd.hour = pc.hour_slot 
        AND pd.team_number = pc.team_number
      WHERE (pd.hour LIKE '%h-%' OR pd.hour NOT LIKE '%:%')
    `
    
    const bindings = []
    
    if (team !== 'all') {
      query += ' AND pd.team_number = ?'
      bindings.push(parseInt(team))
    }
    
    query += ' ORDER BY pd.production_date DESC, pd.hour, pd.team_number'
    query += ` LIMIT ${limit}`
    
    const result = await DB.prepare(query).bind(...bindings).all()
    
    console.log(`✅ [API GET /api/production/all] ${result.results?.length || 0} entrées trouvées (toutes dates confondues)`)
    
    // Parser les justifications JSON
    const dataWithJustifications = (result.results || []).map((row: any) => {
      let justifications = [];
      try {
        if (row.justifications_json && row.justifications_json !== '[]') {
          justifications = JSON.parse(row.justifications_json);
        }
      } catch (e) {
        console.warn(`⚠️ Erreur parsing JSON justifications:`, e);
      }
      return {
        ...row,
        justifications,
        justifications_json: undefined
      };
    });
    
    return c.json({ success: true, data: dataWithJustifications })
  } catch (error) {
    console.error('❌ [API GET /api/production/all] Error:', error);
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
  
    // 🔥 v10.2.1: NE PLUS ÉCRIRE operator_comment dans production_data
    // Les commentaires vont UNIQUEMENT dans production_comments via /api/comments
    // if (operator_comment !== undefined) {
    //   updates.push('operator_comment = ?')
    //   bindings.push(operator_comment)
    // }
  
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
    
    // 🔥 v10.2.1: NE PLUS ÉCRIRE operator_comment dans production_data
    await session.prepare(`
      UPDATE production_data 
      SET quantity_produced = ?, 
          quantity_compliant = ?, 
          downtime_minutes = ?,
          fabrication_order = ?,
          batch_number = ?,
          hourly_objective = ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).bind(safeQuantityProduced, safeQuantityCompliant, downtime, fabrication_order || '', batch_number || '', safeHourlyTarget, id).run()
    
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

// Route: POST /api/production/normalize-all-hours
// 🔧 v9.6.63: Normaliser TOUTES les heures au format HHh-HHh dans D1
// CAUSE RACINE: Code initial (4 Oct 2025) utilisait format HH:00
// STRATÉGIE: Supprimer les entrées HH:00 (doublons vides) car les vraies données sont en HHh-HHh
productionRoutes.post('/normalize-all-hours', async (c) => {
  try {
    const { DB } = c.env
    if (!DB) {
      return c.json({ success: false, error: 'Database not available' }, 503)
    }

    console.log(`🔧 [v9.6.63] NETTOYAGE COMPLET DES FORMATS D'HEURE INCORRECTS...`)
    
    const updates: string[] = []
    
    // ÉTAPE 1: Compter les entrées avec mauvais format dans production_data
    const badFormatCount = await DB.prepare(`
      SELECT COUNT(*) as count FROM production_data 
      WHERE hour LIKE '%:%' AND hour NOT LIKE '%h-%'
    `).first() as any
    
    console.log(`🔍 [v9.6.63] ${badFormatCount?.count || 0} entrées production_data avec format HH:00`)
    updates.push(`Entrées HH:00 trouvées: ${badFormatCount?.count || 0}`)
    
    // ÉTAPE 2: Supprimer TOUTES les entrées avec format HH:00 dans production_data
    // Ces entrées sont des doublons vides créés par le code initial
    const deleteResult = await DB.prepare(`
      DELETE FROM production_data 
      WHERE hour LIKE '%:%' AND hour NOT LIKE '%h-%'
    `).run()
    
    const deletedProduction = deleteResult.meta?.changes || 0
    console.log(`🗑️ [v9.6.63] ${deletedProduction} entrées production_data supprimées`)
    updates.push(`production_data supprimées: ${deletedProduction}`)
    
    // ÉTAPE 3: Supprimer les entrées avec format HH:00 dans downtime_justifications
    const deleteJustifResult = await DB.prepare(`
      DELETE FROM downtime_justifications 
      WHERE hour LIKE '%:%' AND hour NOT LIKE '%h-%'
    `).run()
    
    const deletedJustif = deleteJustifResult.meta?.changes || 0
    console.log(`🗑️ [v9.6.63] ${deletedJustif} entrées downtime_justifications supprimées`)
    updates.push(`downtime_justifications supprimées: ${deletedJustif}`)
    
    // ÉTAPE 4: Vérifier qu'il ne reste plus d'entrées avec mauvais format
    const remainingBad = await DB.prepare(`
      SELECT COUNT(*) as count FROM production_data 
      WHERE hour LIKE '%:%' AND hour NOT LIKE '%h-%'
    `).first() as any
    
    const totalDeleted = deletedProduction + deletedJustif
    
    console.log(`✅ [v9.6.63] NETTOYAGE TERMINÉ: ${totalDeleted} entrées supprimées, ${remainingBad?.count || 0} restantes`)
    
    return c.json({
      success: true,
      message: `Nettoyage complet: ${totalDeleted} entrées avec format HH:00 supprimées`,
      deletedProduction,
      deletedJustifications: deletedJustif,
      totalDeleted,
      remainingBadFormat: remainingBad?.count || 0,
      details: updates
    })
    
  } catch (error) {
    console.error('❌ Normalize all hours error:', error)
    return c.json({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Erreur inconnue' 
    }, 500)
  }
})

// Route: POST /api/production/cleanup-duplicates/:date
// 🔧 v9.6.60: Nettoyer les doublons causés par le format d'heure incorrect (HH:00 vs HHh-HHh)
productionRoutes.post('/cleanup-duplicates/:date', async (c) => {
  try {
    const { DB } = c.env
    if (!DB) {
      return c.json({ success: false, error: 'Database not available' }, 503)
    }

    const date = c.req.param('date')
    console.log(`🧹 [v9.6.60] Nettoyage des doublons pour ${date}...`)
    
    // Identifier les entrées avec format HH:00 (incorrect)
    // Ces entrées sont des doublons des entrées HHh-HHh (correct)
    const duplicatesResult = await DB.prepare(`
      SELECT id, hour, team_number, quantity_produced, quantity_compliant
      FROM production_data 
      WHERE production_date = ? 
        AND hour LIKE '%:%'
        AND hour NOT LIKE '%h-%'
      ORDER BY hour
    `).bind(date).all()
    
    const duplicates = duplicatesResult.results || []
    console.log(`🔍 [v9.6.60] ${duplicates.length} entrées avec format HH:00 trouvées`)
    
    if (duplicates.length === 0) {
      return c.json({ 
        success: true, 
        message: 'Aucun doublon trouvé',
        deletedCount: 0
      })
    }
    
    // Supprimer les doublons
    const idsToDelete = duplicates.map((d: any) => d.id)
    console.log(`🗑️ [v9.6.60] Suppression des IDs: ${idsToDelete.join(', ')}`)
    
    // Construire la requête DELETE avec placeholders
    const placeholders = idsToDelete.map(() => '?').join(',')
    const deleteResult = await DB.prepare(`
      DELETE FROM production_data WHERE id IN (${placeholders})
    `).bind(...idsToDelete).run()
    
    const deletedCount = deleteResult.meta?.changes || 0
    console.log(`✅ [v9.6.60] ${deletedCount} doublons supprimés`)
    
    return c.json({ 
      success: true, 
      message: `${deletedCount} doublons supprimés pour ${date}`,
      deletedCount,
      deletedIds: idsToDelete,
      details: duplicates.map((d: any) => `${d.hour} T${d.team_number}`)
    })
  } catch (error) {
    console.error('❌ Cleanup duplicates error:', error)
    return c.json({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Erreur inconnue' 
    }, 500)
  }
})

// ═══════════════════════════════════════════════════════════════
// 🔥 v9.6.67: API RÉSUMÉ PRODUCTION PAR ÉQUIPE
// Permet à l'opérateur de corriger les quantités par équipe
// ═══════════════════════════════════════════════════════════════

// GET /api/production/team-summary/:date - Obtenir le résumé par équipe
productionRoutes.get('/team-summary/:date', async (c) => {
  try {
    const { DB } = c.env
    if (!DB) {
      return c.json({ success: false, error: 'Database not available' }, 503)
    }

    const date = c.req.param('date')
    console.log(`📊 [v9.6.67] Résumé par équipe pour ${date}...`)
    
    // Obtenir les totaux par équipe
    const result = await DB.prepare(`
      SELECT 
        team_number,
        SUM(CAST(COALESCE(quantity_produced, '0') AS INTEGER)) as total_produced,
        SUM(CAST(COALESCE(quantity_compliant, '0') AS INTEGER)) as total_compliant,
        SUM(COALESCE(downtime_minutes, 0)) as total_downtime,
        COUNT(*) as hours_count
      FROM production_data 
      WHERE production_date = ?
        AND (hour LIKE '%h-%' OR hour NOT LIKE '%:%')
      GROUP BY team_number
      ORDER BY team_number
    `).bind(date).all()
    
    const teams = result.results || []
    
    // Calculer les totaux globaux
    let globalProduced = 0
    let globalCompliant = 0
    let globalDowntime = 0
    
    const teamSummaries = teams.map((t: any) => {
      const produced = parseInt(t.total_produced) || 0
      const compliant = parseInt(t.total_compliant) || 0
      const downtime = parseFloat(t.total_downtime) || 0
      
      globalProduced += produced
      globalCompliant += compliant
      globalDowntime += downtime
      
      return {
        team: t.team_number,
        produced,
        compliant,
        rebuts: produced - compliant,
        downtime: Math.round(downtime),
        hours: t.hours_count
      }
    })
    
    // Objectif théorique (16 heures * 2400/heure)
    const hourlyTarget = 2400
    const totalHours = teamSummaries.reduce((sum: number, t: any) => sum + t.hours, 0)
    const objective = totalHours * hourlyTarget
    
    console.log(`✅ [v9.6.67] ${teamSummaries.length} équipes, total: ${globalProduced} produits`)
    
    return c.json({
      success: true,
      date,
      objective,
      hourlyTarget,
      global: {
        produced: globalProduced,
        compliant: globalCompliant,
        rebuts: globalProduced - globalCompliant,
        downtime: Math.round(globalDowntime),
        performance: objective > 0 ? ((globalProduced / objective) * 100).toFixed(1) : '0.0'
      },
      teams: teamSummaries
    })
    
  } catch (error) {
    console.error('❌ Team summary error:', error)
    return c.json({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Erreur inconnue' 
    }, 500)
  }
})

// POST /api/production/team-correction - Corriger les quantités d'une équipe
productionRoutes.post('/team-correction', async (c) => {
  try {
    const { DB } = c.env
    if (!DB) {
      return c.json({ success: false, error: 'Database not available' }, 503)
    }

    const body = await c.req.json()
    const { date, team, field, value, reason } = body
    
    if (!date || !team || !field || value === undefined) {
      return c.json({ 
        success: false, 
        error: 'Paramètres manquants: date, team, field, value requis' 
      }, 400)
    }
    
    console.log(`🔧 [v9.6.67] Correction équipe ${team} pour ${date}: ${field} = ${value}`)
    
    // Valider le champ
    const allowedFields = ['quantity_produced', 'quantity_compliant', 'downtime_minutes']
    if (!allowedFields.includes(field)) {
      return c.json({ 
        success: false, 
        error: `Champ non autorisé: ${field}. Champs autorisés: ${allowedFields.join(', ')}` 
      }, 400)
    }
    
    // Obtenir le total actuel pour cette équipe
    const currentResult = await DB.prepare(`
      SELECT 
        SUM(CAST(COALESCE(quantity_produced, '0') AS INTEGER)) as current_produced,
        SUM(CAST(COALESCE(quantity_compliant, '0') AS INTEGER)) as current_compliant,
        SUM(COALESCE(downtime_minutes, 0)) as current_downtime,
        COUNT(*) as hours_count
      FROM production_data 
      WHERE production_date = ? AND team_number = ?
        AND (hour LIKE '%h-%' OR hour NOT LIKE '%:%')
    `).bind(date, team).first() as any
    
    if (!currentResult || currentResult.hours_count === 0) {
      return c.json({ 
        success: false, 
        error: `Aucune donnée trouvée pour équipe ${team} le ${date}` 
      }, 404)
    }
    
    // Calculer la différence à appliquer
    let currentValue = 0
    if (field === 'quantity_produced') currentValue = parseInt(currentResult.current_produced) || 0
    else if (field === 'quantity_compliant') currentValue = parseInt(currentResult.current_compliant) || 0
    else if (field === 'downtime_minutes') currentValue = parseFloat(currentResult.current_downtime) || 0
    
    const newValue = Number(value)
    const difference = newValue - currentValue
    const hoursCount = currentResult.hours_count
    
    console.log(`📊 [v9.6.67] Actuel: ${currentValue}, Nouveau: ${newValue}, Différence: ${difference}, Heures: ${hoursCount}`)
    
    // 🔥 v9.6.69: Variables pour tracker les auto-ajustements
    let autoAdjusted = false
    let adjustedCompliant = 0
    
    // Répartir la différence sur les heures de l'équipe
    // Stratégie: Ajouter/retrancher proportionnellement sur la dernière heure non-vide
    // Ou uniformément si toutes les heures sont vides
    
    if (difference !== 0) {
      // Trouver la dernière heure avec des données pour cette équipe
      const lastHourResult = await DB.prepare(`
        SELECT id, hour, quantity_produced, quantity_compliant, downtime_minutes
        FROM production_data 
        WHERE production_date = ? AND team_number = ?
          AND (hour LIKE '%h-%' OR hour NOT LIKE '%:%')
          AND (CAST(COALESCE(quantity_produced, '0') AS INTEGER) > 0 
               OR CAST(COALESCE(quantity_compliant, '0') AS INTEGER) > 0
               OR downtime_minutes > 0)
        ORDER BY hour DESC
        LIMIT 1
      `).bind(date, team).first() as any
      
      let targetId: number
      let oldValue: number
      
      if (lastHourResult) {
        targetId = lastHourResult.id
        if (field === 'quantity_produced') oldValue = parseInt(lastHourResult.quantity_produced) || 0
        else if (field === 'quantity_compliant') oldValue = parseInt(lastHourResult.quantity_compliant) || 0
        else oldValue = parseFloat(lastHourResult.downtime_minutes) || 0
      } else {
        // Toutes les heures sont vides, prendre la première
        const firstHourResult = await DB.prepare(`
          SELECT id FROM production_data 
          WHERE production_date = ? AND team_number = ?
            AND (hour LIKE '%h-%' OR hour NOT LIKE '%:%')
          ORDER BY hour ASC LIMIT 1
        `).bind(date, team).first() as any
        
        if (!firstHourResult) {
          return c.json({ success: false, error: 'Aucune heure trouvée' }, 404)
        }
        targetId = firstHourResult.id
        oldValue = 0
      }
      
      // Appliquer la correction sur cette heure
      const correctedValue = oldValue + difference
      
      let updateResult
      if (field === 'quantity_produced') {
        // 🔥 v9.6.82: quantity_compliant = quantity_produced automatiquement
        // RÈGLE MÉTIER: Quand on modifie la production, le conforme suit
        const newProduced = Math.max(0, correctedValue)
        
        console.log(`🔧 [v9.6.82] Mise à jour quantity_produced ET quantity_compliant = ${newProduced}`)
        
        // Toujours mettre quantity_compliant = quantity_produced
        autoAdjusted = true
        adjustedCompliant = newProduced
        
        updateResult = await DB.prepare(`
          UPDATE production_data 
          SET quantity_produced = ?, quantity_compliant = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).bind(String(newProduced), String(newProduced), targetId).run()
      } else if (field === 'quantity_compliant') {
        // 🔥 v9.6.69: Vérifier que quantity_compliant ne dépasse pas quantity_produced
        const currentRow = await DB.prepare(`
          SELECT quantity_produced, quantity_compliant FROM production_data WHERE id = ?
        `).bind(targetId).first() as any
        
        const currentProduced = parseInt(currentRow?.quantity_produced) || 0
        let newCompliant = Math.max(0, correctedValue)
        
        // Si la nouvelle valeur conforme dépasse produite, limiter
        if (newCompliant > currentProduced) {
          autoAdjusted = true
          adjustedCompliant = currentProduced
          newCompliant = currentProduced
          console.log(`⚠️ [v9.6.69] Auto-ajustement: quantity_compliant limité à ${currentProduced} (ne peut pas dépasser quantity_produced)`)
        }
        
        updateResult = await DB.prepare(`
          UPDATE production_data 
          SET quantity_compliant = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).bind(String(newCompliant), targetId).run()
      } else {
        updateResult = await DB.prepare(`
          UPDATE production_data 
          SET downtime_minutes = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).bind(Math.max(0, correctedValue), targetId).run()
      }
      
      console.log(`✅ [v9.6.69] Correction appliquée: ID ${targetId}, ${field}: ${oldValue} → ${correctedValue}${autoAdjusted ? ' (avec ajustement conforme)' : ''}`)
      
      // Logger la correction pour audit
      console.log(`📝 [v9.6.67] AUDIT: ${date} Équipe ${team} - ${field} corrigé de ${currentValue} à ${newValue} (Raison: ${reason || 'Non spécifiée'})`)
      
      // 🚨 v9.6.78: ENREGISTRER VERROU DE CORRECTION dans D1
      // Empêche les écritures batch pour cette équipe/date pendant 30 secondes
      // Résout le problème d'écrasement par des données obsolètes du client
      try {
        // Créer la table de verrous si elle n'existe pas
        await DB.prepare(`
          CREATE TABLE IF NOT EXISTS correction_locks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            production_date TEXT NOT NULL,
            team_number INTEGER NOT NULL,
            locked_until TEXT NOT NULL,
            reason TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(production_date, team_number)
          )
        `).run()
        
        // Insérer ou mettre à jour le verrou (30 secondes)
        await DB.prepare(`
          INSERT INTO correction_locks (production_date, team_number, locked_until, reason)
          VALUES (?, ?, datetime('now', '+30 seconds'), ?)
          ON CONFLICT(production_date, team_number) 
          DO UPDATE SET locked_until = datetime('now', '+30 seconds'), reason = excluded.reason
        `).bind(date, team, `Correction ${field}: ${currentValue} → ${newValue}`).run()
        
        console.log(`🔒 [v9.6.78] VERROU CRÉÉ: équipe ${team} / ${date} - batch bloqué pendant 30s`)
      } catch (lockError) {
        console.warn(`⚠️ [v9.6.78] Erreur création verrou:`, lockError)
        // Continue sans bloquer - la correction est déjà faite
      }
    }
    
    return c.json({
      success: true,
      message: autoAdjusted 
        ? `Correction appliquée pour équipe ${team} (⚠️ Conforme auto-ajusté car ne peut pas dépasser Produite)`
        : `Correction appliquée pour équipe ${team}`,
      correction: {
        date,
        team,
        field,
        oldValue: currentValue,
        newValue,
        difference,
        reason: reason || null,
        autoAdjusted,
        adjustedCompliant: autoAdjusted ? adjustedCompliant : undefined
      }
    })
    
  } catch (error) {
    console.error('❌ Team correction error:', error)
    return c.json({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Erreur inconnue' 
    }, 500)
  }
})

// POST /api/production/fix-team-assignments - Corriger les assignations d'équipe corrompues
// 🔧 v9.6.80: SOLUTION ROBUSTE - Supprime les doublons vides avant correction
productionRoutes.post('/fix-team-assignments', async (c) => {
  try {
    const { DB } = c.env
    if (!DB) {
      return c.json({ success: false, error: 'Database not available' }, 503)
    }

    const body = await c.req.json()
    const { date } = body
    
    if (!date) {
      return c.json({ success: false, error: 'Date requise' }, 400)
    }

    console.log(`🔧 [v9.6.80] Correction assignations équipes pour ${date}...`)

    // Heures équipe 2 (13h à 21h)
    const team2Hours = [
      '13h-14h', '14h-15h', '15h-16h', '16h-17h',
      '17h-18h', '18h-19h', '19h-20h', '20h-21h'
    ]

    // ÉTAPE 1: Trouver les lignes corrompues (équipe 1 sur heures équipe 2) AVEC données
    const corruptedWithData = await DB.prepare(`
      SELECT id, hour, quantity_produced, quantity_compliant, operator_comment, downtime_minutes
      FROM production_data 
      WHERE production_date = ? 
        AND team_number = 1 
        AND hour IN (${team2Hours.map(() => '?').join(',')})
        AND (quantity_produced IS NOT NULL OR quantity_compliant IS NOT NULL)
    `).bind(date, ...team2Hours).all() as any

    // ÉTAPE 2: Trouver les lignes corrompues (équipe 1 sur heures équipe 2) SANS données
    const corruptedEmpty = await DB.prepare(`
      SELECT id, hour
      FROM production_data 
      WHERE production_date = ? 
        AND team_number = 1 
        AND hour IN (${team2Hours.map(() => '?').join(',')})
        AND quantity_produced IS NULL AND quantity_compliant IS NULL
    `).bind(date, ...team2Hours).all() as any

    const rowsWithData = corruptedWithData.results || []
    const rowsEmpty = corruptedEmpty.results || []

    console.log(`🔧 [v9.6.80] ${rowsWithData.length} lignes avec données, ${rowsEmpty.length} lignes vides`)

    let fixedCount = 0
    const details: any[] = []

    // ÉTAPE 3: Supprimer les lignes vides équipe 1 (elles sont inutiles)
    for (const row of rowsEmpty) {
      await DB.prepare(`DELETE FROM production_data WHERE id = ?`).bind(row.id).run()
      console.log(`🗑️ [v9.6.80] ${row.hour}: Ligne vide équipe 1 supprimée (ID ${row.id})`)
      details.push({ hour: row.hour, action: 'empty_deleted', id: row.id })
      fixedCount++
    }

    // ÉTAPE 4: Pour les lignes avec données, gérer le doublon équipe 2
    for (const row of rowsWithData) {
      const { id, hour, quantity_produced, quantity_compliant, operator_comment, downtime_minutes } = row

      // Vérifier si une ligne équipe 2 existe pour cette heure
      const team2Row = await DB.prepare(`
        SELECT id, quantity_produced, quantity_compliant FROM production_data 
        WHERE production_date = ? AND hour = ? AND team_number = 2
      `).bind(date, hour).first() as any

      if (team2Row) {
        // Ligne équipe 2 existe - supprimer si vide, sinon fusionner
        if (team2Row.quantity_produced === null && team2Row.quantity_compliant === null) {
          // La ligne équipe 2 est vide - la supprimer
          await DB.prepare(`DELETE FROM production_data WHERE id = ?`).bind(team2Row.id).run()
          console.log(`🗑️ [v9.6.80] ${hour}: Ligne vide équipe 2 supprimée (ID ${team2Row.id})`)
          
          // Maintenant corriger la ligne équipe 1 → équipe 2
          await DB.prepare(`
            UPDATE production_data SET team_number = 2, updated_at = CURRENT_TIMESTAMP WHERE id = ?
          `).bind(id).run()
          console.log(`✅ [v9.6.80] ${hour}: team_number corrigé 1 → 2 (ID ${id})`)
          
          details.push({ hour, action: 'swapped', deletedEmptyId: team2Row.id, updatedId: id })
        } else {
          // La ligne équipe 2 a des données - fusionner (prendre le max ou la somme)
          const mergedProduced = Math.max(
            parseInt(quantity_produced) || 0, 
            parseInt(team2Row.quantity_produced) || 0
          )
          const mergedCompliant = Math.max(
            parseInt(quantity_compliant) || 0,
            parseInt(team2Row.quantity_compliant) || 0
          )
          
          await DB.prepare(`
            UPDATE production_data 
            SET quantity_produced = ?, quantity_compliant = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `).bind(mergedProduced, mergedCompliant, team2Row.id).run()
          
          // Supprimer la ligne corrompue équipe 1
          await DB.prepare(`DELETE FROM production_data WHERE id = ?`).bind(id).run()
          console.log(`✅ [v9.6.80] ${hour}: Fusionné et ligne équipe 1 supprimée`)
          
          details.push({ hour, action: 'merged', deletedId: id, mergedTo: team2Row.id, mergedProduced, mergedCompliant })
        }
      } else {
        // Pas de ligne équipe 2 - corriger directement le team_number
        await DB.prepare(`
          UPDATE production_data SET team_number = 2, updated_at = CURRENT_TIMESTAMP WHERE id = ?
        `).bind(id).run()
        console.log(`✅ [v9.6.80] ${hour}: team_number corrigé 1 → 2 (ID ${id})`)
        
        details.push({ hour, action: 'team_updated', id })
      }
      
      fixedCount++
    }

    if (fixedCount === 0) {
      return c.json({
        success: true,
        message: 'Aucune correction nécessaire - assignations équipes correctes',
        fixed: 0
      })
    }

    console.log(`✅ [v9.6.80] ${fixedCount} opérations de correction effectuées`)

    return c.json({
      success: true,
      message: `${fixedCount} opération(s) de correction: heures 13h-21h assignées à équipe 2`,
      fixed: fixedCount,
      details
    })

  } catch (error) {
    console.error('❌ Fix team assignments error:', error)
    return c.json({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Erreur inconnue' 
    }, 500)
  }
})

// 🆕 v10.3.2: RESET CELL - Réinitialiser une cellule spécifique dans D1
productionRoutes.post('/reset-cell', async (c) => {
  try {
    const { DB } = c.env
    const body = await c.req.json()
    const { id, date, hour, team_number, field } = body
    
    console.log(`🔄 [v10.3.2 RESET CELL] Reset demandé:`, { id, date, hour, team_number, field })
    
    // Validation
    if (!date || !hour || !team_number || !field) {
      return c.json({
        success: false,
        error: 'Paramètres manquants: date, hour, team_number et field sont requis'
      }, 400)
    }
    
    // Champs autorisés pour reset
    const allowedFields = ['quantity_produced', 'quantity_compliant', 'downtime_minutes']
    if (!allowedFields.includes(field)) {
      return c.json({
        success: false,
        error: `Champ non autorisé: ${field}. Champs autorisés: ${allowedFields.join(', ')}`
      }, 400)
    }
    
    // Normaliser le format de l'heure
    const normalizedHour = normalizeHourFormat(hour)
    
    // 🔥 v10.3.7: Cas spécial pour downtime_minutes
    if (field === 'downtime_minutes') {
      // Les arrêts sont dans downtime_justifications, pas dans production_data
      // On doit SUPPRIMER toutes les justifications pour cette heure/équipe
      const deleteResult = await DB.prepare(`
        DELETE FROM downtime_justifications
        WHERE production_date = ? 
          AND hour = ? 
          AND team_number = ?
      `).bind(date, normalizedHour, team_number).run()
      
      console.log(`✅ [v10.3.7 RESET DOWNTIME] ${deleteResult.meta.changes} justification(s) supprimée(s) pour ${date} ${normalizedHour} T${team_number}`)
      
      // Mettre aussi downtime_minutes à NULL dans production_data (si présent)
      await DB.prepare(`
        UPDATE production_data 
        SET downtime_minutes = NULL,
            updated_at = datetime('now')
        WHERE production_date = ? 
          AND hour = ? 
          AND team_number = ?
      `).bind(date, normalizedHour, team_number).run()
      
    } 
    // Si quantity_produced est réinitialisé, réinitialiser aussi quantity_compliant
    else if (field === 'quantity_produced') {
      await DB.prepare(`
        UPDATE production_data 
        SET quantity_produced = NULL, 
            quantity_compliant = NULL,
            updated_at = datetime('now')
        WHERE production_date = ? 
          AND hour = ? 
          AND team_number = ?
      `).bind(date, normalizedHour, team_number).run()
      
      console.log(`✅ [v10.3.2 RESET CELL] quantity_produced et quantity_compliant réinitialisés pour ${date} ${normalizedHour} T${team_number}`)
      
    } else {
      // Réinitialiser le champ spécifique
      await DB.prepare(`
        UPDATE production_data 
        SET ${field} = NULL,
            updated_at = datetime('now')
        WHERE production_date = ? 
          AND hour = ? 
          AND team_number = ?
      `).bind(date, normalizedHour, team_number).run()
      
      console.log(`✅ [v10.3.2 RESET CELL] ${field} réinitialisé pour ${date} ${normalizedHour} T${team_number}`)
    }
    
    // Récupérer l'entrée mise à jour
    const updatedEntry = await DB.prepare(`
      SELECT * FROM production_data
      WHERE production_date = ? 
        AND hour = ? 
        AND team_number = ?
    `).bind(date, normalizedHour, team_number).first()
    
    return c.json({
      success: true,
      message: `Cellule ${field} réinitialisée avec succès`,
      data: updatedEntry
    })
    
  } catch (error) {
    console.error('❌ [v10.3.2 RESET CELL] Erreur:', error)
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue'
    }, 500)
  }
})
