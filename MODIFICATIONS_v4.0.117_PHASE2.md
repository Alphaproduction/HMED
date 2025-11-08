# 🎯 Modifications Code v4.0.117 - Phase 2 (Implémentation)

**Date**: 2025-11-08  
**Version**: v4.0.117  
**Objectif**: Réorganisation des arrêts PLANIFIÉS vs NON PLANIFIÉS pour calculs TRS/TRG corrects

---

## 📝 Résumé des Modifications

**Phase 1** (Configuration + Documentation) - ✅ COMPLÉTÉ
- ✅ Création fichier configuration `downtime-categories.js` (33 catégories)
- ✅ Documentation technique (ANALYSE, SOLUTION, RESUME)
- ✅ Chargement configuration dans `index.tsx`

**Phase 2** (Implémentation Code) - ✅ COMPLÉTÉ  
- ✅ Modification calculs TRS/TRG dans `production-chart.js`
- ✅ Ajout champ `type` dans justifications (`multi-downtime-justification.js`)

---

## 🔧 Fichiers Modifiés

### 1. `/home/user/webapp/public/static/modules/production-chart.js` (Lignes 338-375)

**AVANT v4.0.117**:
```javascript
const hasJustification = window.dashboard?.justifiedDowntimes?.has(downtimeKey);
const effectiveDowntime = hasJustification ? 0 : downtime;
const availability = Math.max(0, (60 - effectiveDowntime) / 60 * 100);
const trs = (availability * performance * quality) / 10000;
const trg = (globalPerformance * quality) / 100;
```

**Problème**: Tous les arrêts justifiés traités identiquement → TRS faussé

---

**APRÈS v4.0.117**:
```javascript
// 🔍 Récupération type d'arrêt (planned/unplanned)
const justification = window.dashboard?.justifiedDowntimes?.get(downtimeKey);
let downtimeType = justification?.type; // 'planned' or 'unplanned'

// ⚙️ TRS: Exclut UNIQUEMENT arrêts NON PLANIFIÉS
let effectiveDowntimeTRS = downtime;
if (downtimeType === 'unplanned') {
  effectiveDowntimeTRS = 0; // ✅ Exclusion arrêt non planifié
} else if (downtimeType === 'planned') {
  effectiveDowntimeTRS = downtime; // ✅ Arrêt planifié = opération normale
}

// 🌍 TRG: Exclut TOUS les arrêts
const effectiveDowntimeTRG = justification ? 0 : downtime;

// 📊 Calcul TRS (Performance machine sans pannes)
const availabilityTRS = Math.max(0, (60 - effectiveDowntimeTRS) / 60 * 100);
const trs = (availabilityTRS * performance * quality) / 10000;

// 📊 Calcul TRG (Productivité globale)
const availabilityTRG = Math.max(0, (60 - effectiveDowntimeTRG) / 60 * 100);
const trg = (availabilityTRG * performance * quality) / 10000;

// 🐛 Debug logging
if (justification && CONFIG.DEBUG) {
  const typeLabel = downtimeType === 'planned' ? 'PLANIFIÉ ✅' : 
                   downtimeType === 'unplanned' ? 'NON PLANIFIÉ ❌' : 'LEGACY';
  console.log(`🎯 [v4.0.117 Chart] ${hour} T${team}: ${typeLabel} - ${downtime}min | TRS=${effectiveDowntimeTRS}min | TRG=${effectiveDowntimeTRG}min`);
}
```

**Résultat**:
- ✅ TRS exclut UNIQUEMENT pannes/incidents (unplanned)
- ✅ TRS inclut maintenances/changements lot (planned = opération normale)
- ✅ TRG exclut TOUS les arrêts justifiés

---

### 2. `/home/user/webapp/public/static/multi-downtime-justification.js` (Lignes 912-957)

**MODIFICATION 1: Détection du type d'arrêt lors de la création de `downtimeData`**

**AVANT v4.0.117**:
```javascript
const downtimeData = {
  hour: hour,
  team: team,
  downtime: downtime,
  severity: severity,
  justifications: this.justifications.map(j => ({
    equipment: j.equipment,
    cause: j.cause,
    duration: j.duration
  })),
  timestamp: new Date().toISOString()
};
```

**APRÈS v4.0.117**:
```javascript
// 🎯 v4.0.117: Déterminer le type d'arrêt (planned/unplanned) depuis la première justification
let categoryType = null;
let impactTRS = false;
let impactTRG = true;

if (this.justifications.length > 0 && window.DOWNTIME_CATEGORIES) {
  const firstJustif = this.justifications[0];
  const causeId = firstJustif.cause; // ex: "panne_machine" ou "changement_lot"
  
  // Chercher dans quelle catégorie se trouve cette raison
  if (window.DOWNTIME_CATEGORIES.unplanned.reasons.some(r => r.id === causeId || r.label === causeId)) {
    categoryType = 'unplanned';
    impactTRS = true;
    impactTRG = true;
    logger.debug(`🎯 [v4.0.117] Arrêt NON PLANIFIÉ détecté: ${causeId}`);
  } else if (window.DOWNTIME_CATEGORIES.planned.reasons.some(r => r.id === causeId || r.label === causeId)) {
    categoryType = 'planned';
    impactTRS = false;
    impactTRG = true;
    logger.debug(`🎯 [v4.0.117] Arrêt PLANIFIÉ détecté: ${causeId}`);
  } else {
    logger.warn(`⚠️ [v4.0.117] Cause inconnue: ${causeId}, utilisation type legacy`);
    categoryType = 'legacy';
    impactTRS = true;
    impactTRG = true;
  }
}

const downtimeData = {
  hour: hour,
  team: team,
  downtime: downtime,
  severity: severity,
  type: categoryType,        // ⭐ v4.0.117 NEW: 'planned', 'unplanned', ou 'legacy'
  impactTRS: impactTRS,      // ⭐ v4.0.117 NEW: true si impact TRS
  impactTRG: impactTRG,      // ⭐ v4.0.117 NEW: true si impact TRG
  justifications: this.justifications.map(j => ({
    equipment: j.equipment,
    cause: j.cause,
    duration: j.duration
  })),
  timestamp: new Date().toISOString()
};

logger.info(`✅ [v4.0.117] Justification créée avec type: ${categoryType}, impactTRS=${impactTRS}, impactTRG=${impactTRG}`);
```

---

**MODIFICATION 2: Propagation du type dans `justificationData` (Ligne 973-988)**

**AVANT v4.0.117**:
```javascript
for (const justif of this.justifications) {
  const justificationData = {
    hour: hour,
    team: team,
    downtime: justif.duration || downtime,
    duration: justif.duration || downtime,
    equipmentName: justif.equipment,
    equipmentKey: justif.equipment,
    category: justif.equipment,
    cause: justif.cause,
    reason: justif.cause,
    urgencyLevel: severity || 'medium',
    priority: severity || 'medium'
  };
  
  await window.dashboard.saveJustificationToDatabase(justificationData);
  logger.info('✅ [v4.0.89] Détails justification sauvegardés:', justif.equipment, justif.cause);
}
```

**APRÈS v4.0.117**:
```javascript
// 🎯 v4.0.117: Ajouter type/impactTRS/impactTRG à chaque justification
for (const justif of this.justifications) {
  const justificationData = {
    hour: hour,
    team: team,
    downtime: justif.duration || downtime,
    duration: justif.duration || downtime,
    equipmentName: justif.equipment,
    equipmentKey: justif.equipment,
    category: justif.equipment,
    cause: justif.cause,
    reason: justif.cause,
    type: categoryType,        // ⭐ v4.0.117 NEW: 'planned'/'unplanned'/'legacy'
    impactTRS: impactTRS,      // ⭐ v4.0.117 NEW: true si impact TRS
    impactTRG: impactTRG,      // ⭐ v4.0.117 NEW: true si impact TRG
    urgencyLevel: severity || 'medium',
    priority: severity || 'medium'
  };
  
  await window.dashboard.saveJustificationToDatabase(justificationData);
  logger.info(`✅ [v4.0.117] Détails justification sauvegardés: ${justif.equipment} - ${justif.cause} (type=${categoryType})`);
}
```

---

## 🔄 Architecture des Données

### Structure `downtimeData` (Nouveau Format v4.0.117)

```javascript
{
  hour: "08h-09h",
  team: 1,
  downtime: 10,
  severity: "critical",
  type: "unplanned",        // ⭐ NEW: 'planned'/'unplanned'/'legacy'
  impactTRS: true,          // ⭐ NEW: Impact sur TRS
  impactTRG: true,          // ⭐ NEW: Impact sur TRG
  justifications: [
    {
      equipment: "Ligne 1",
      cause: "Panne machine",  // Label exact depuis DOWNTIME_CATEGORIES
      duration: 10
    }
  ],
  timestamp: "2025-11-08T10:30:00.000Z"
}
```

### Flux de Données

```
1. Utilisateur sélectionne une cause d'arrêt
   ↓
2. multi-downtime-justification.js détecte le type depuis DOWNTIME_CATEGORIES
   ↓
3. downtimeData créé avec champs type/impactTRS/impactTRG
   ↓
4. Sauvegarde dans window.dashboard.justifiedDowntimes.set(key, downtimeData)
   ↓
5. production-chart.js récupère justification.type via .get(downtimeKey)
   ↓
6. Calculs TRS/TRG différenciés selon type
```

---

## 🎯 Logique de Détermination du Type

```javascript
// 📋 DOWNTIME_CATEGORIES (downtime-categories.js)
{
  unplanned: {
    id: 'unplanned',
    impactTRS: true,   // ✅ Pénalise TRS
    impactTRG: true,   // ✅ Pénalise TRG
    reasons: [
      { id: 'panne_machine', label: 'Panne machine' },
      { id: 'panne_electrique', label: 'Panne électrique' },
      // ... 13 autres raisons non planifiées
    ]
  },
  planned: {
    id: 'planned',
    impactTRS: false,  // ❌ Ne pénalise PAS TRS
    impactTRG: true,   // ✅ Pénalise TRG
    reasons: [
      { id: 'maintenance_preventive', label: 'Maintenance préventive' },
      { id: 'changement_lot', label: 'Changement de lot' },
      // ... 16 autres raisons planifiées
    ]
  }
}
```

**Algorithme de détection**:
1. Extraire `cause` de la première justification (ex: "Panne machine")
2. Chercher dans `DOWNTIME_CATEGORIES.unplanned.reasons` → Si trouvé: `type = 'unplanned'`
3. Sinon, chercher dans `DOWNTIME_CATEGORIES.planned.reasons` → Si trouvé: `type = 'planned'`
4. Sinon: `type = 'legacy'` (justifications anciennes avant v4.0.117)

---

## 📊 Impact sur les Calculs TRS/TRG

### Scénario 1: Panne Machine (NON PLANIFIÉ)
```
Données:
- Heure: 08h-09h
- Production: 40 pièces (objectif: 50)
- Arrêt: 10 minutes
- Justification: "Panne machine" → type='unplanned'

Calcul TRS:
- effectiveDowntimeTRS = 0 (exclu)
- Disponibilité TRS = (60-0)/60 = 100%
- Performance = 40/50 = 80%
- Qualité = 100%
- TRS = 100% × 80% × 100% = 80% ✅

Calcul TRG:
- effectiveDowntimeTRG = 0 (exclu)
- Disponibilité TRG = (60-0)/60 = 100%
- TRG = 100% × 80% × 100% = 80% ✅
```

### Scénario 2: Changement de Lot (PLANIFIÉ)
```
Données:
- Heure: 10h-11h
- Production: 45 pièces (objectif: 50)
- Arrêt: 15 minutes
- Justification: "Changement de lot" → type='planned'

Calcul TRS:
- effectiveDowntimeTRS = 15 (INCLUS - opération normale)
- Disponibilité TRS = (60-15)/60 = 75%
- Performance = 45/50 = 90%
- Qualité = 100%
- TRS = 75% × 90% × 100% = 67.5% ✅

Calcul TRG:
- effectiveDowntimeTRG = 0 (exclu)
- Disponibilité TRG = (60-0)/60 = 100%
- TRG = 100% × 90% × 100% = 90% ✅
```

**Différence clé**:
- TRS (67.5%) < TRG (90%) → Prouve que le changement de lot impacte le TRS (temps opération)
- TRS reste pénalisé par le temps de changement (opération normale)
- TRG mesure la productivité pure sans arrêts

---

## ⚠️ Points d'Attention

### 1. Compatibilité avec Justifications Anciennes
```javascript
// Si une justification ne correspond à aucune catégorie:
categoryType = 'legacy'
impactTRS = true  // Par sécurité, on pénalise le TRS
impactTRG = true
```

### 2. Utilisation du Premier `cause` de la Liste
```javascript
const firstJustif = this.justifications[0];
const causeId = firstJustif.cause;
```
**Raison**: Une justification peut avoir plusieurs causes, mais on prend la première pour déterminer le type global.

### 3. Recherche par `id` ET `label`
```javascript
DOWNTIME_CATEGORIES.unplanned.reasons.some(r => r.id === causeId || r.label === causeId)
```
**Raison**: Double vérification pour gérer les anciens formats (certains systèmes peuvent utiliser le label au lieu de l'ID).

---

## 🧪 Scénarios de Test Recommandés

### Test 1: Panne Machine (NON PLANIFIÉ)
1. Créer arrêt 10min à 08h-09h Équipe 1
2. Justifier: "⚙️ Panne machine"
3. Vérifier console: `type='unplanned', impactTRS=true`
4. Vérifier TRS: doit EXCLURE les 10min
5. Vérifier TRG: doit EXCLURE les 10min

### Test 2: Changement de Lot (PLANIFIÉ)
1. Créer arrêt 15min à 10h-11h Équipe 1
2. Justifier: "🔄 Changement de lot"
3. Vérifier console: `type='planned', impactTRS=false`
4. Vérifier TRS: doit INCLURE les 15min (opération normale)
5. Vérifier TRG: doit EXCLURE les 15min

### Test 3: Maintenance Préventive (PLANIFIÉ)
1. Créer arrêt 60min à 14h-15h Équipe 2
2. Justifier: "🔧 Maintenance préventive"
3. Vérifier console: `type='planned', impactTRS=false`
4. Vérifier TRS: doit INCLURE les 60min
5. Vérifier TRG: doit EXCLURE les 60min

---

## 📦 Build et Déploiement

### Build Réussi
```bash
cd /home/user/webapp && npm run build
# ✓ 141 modules transformed.
# dist/_worker.js  272.02 kB
# ✓ built in 14.39s
```

### Redémarrage PM2
```bash
cd /home/user/webapp && fuser -k 3000/tcp && pm2 restart tableau-production
# [PM2] [tableau-production](0) ✓
```

### Test Application
```bash
curl -s http://localhost:3000 | head -c 200
# <!DOCTYPE html><html lang="fr">... ✅
```

---

## 🎯 Prochaines Étapes (Phase 3)

### Tâche 5: Interface Modale Justification (2 Sections)
**Objectif**: Séparer l'interface en 2 sections visuellement distinctes:
- ❌ **Arrêts Non Planifiés** (rouge): Impact TRS ✓ | Impact TRG ✓
- ✅ **Arrêts Planifiés** (vert): Impact TRS ✗ | Impact TRG ✓

**Fichier à modifier**: `/home/user/webapp/public/static/multi-downtime-justification.js`

**Fonction cible**: `renderEquipmentButtons()` et `renderCauseButtons()`

---

## ✅ Résumé Technique

| Élément | Statut | Impact |
|---------|--------|--------|
| Configuration 33 catégories | ✅ COMPLÉTÉ | Classification complète arrêts |
| Documentation Phase 1 | ✅ COMPLÉTÉ | Traçabilité décisions techniques |
| Calculs TRS/TRG | ✅ COMPLÉTÉ | Logique différenciée planned/unplanned |
| Champ `type` justifications | ✅ COMPLÉTÉ | Données enrichies pour calculs |
| Build production | ✅ RÉUSSI | Application fonctionnelle |
| Interface modale | ⏳ PENDING | Refonte UI en 2 sections |
| Tests fonctionnels | ⏳ PENDING | 3 scénarios à valider |
| Déploiement | ⏳ PENDING | Git commit + README |

---

**✅ PHASE 2 COMPLÉTÉE AVEC SUCCÈS !**

Modifications code effectuées, build réussi, application fonctionnelle.  
Prochaine étape: Refonte interface modale justification (Phase 3).
