# 📊 Tableau de Bord Production Cosmétique - v10.3.6

**Système MES (Manufacturing Execution System) complet pour ligne de production de tubes de crème cosmétique**

## 🌐 URLs de Déploiement

### 🚀 Production (Cloudflare Pages)
- **URL principale** : https://c6fefcdd.ch09.pages.dev
- **API Health** : https://c6fefcdd.ch09.pages.dev/api/health
- **Status** : ✅ En ligne et fonctionnel
- **Conformité** : ✅ AFNOR NF E60-182
- **Version** : ✅ v10.3.6 FINAL (cellules vidées visuellement après reset)
- **Fonctionnalité #7** : ✅ COMPLÈTE - Menu contextuel reset cellule + mise à jour UI
- **Cache** : ✅ Cache-busting activé - APP_VERSION: 10.3.6
- **Debug** : ✅ Logs console actifs v10.3.6 (F12 pour voir)

---

## 🔥 DERNIÈRE VERSION - v10.3.6 (2025-12-15) - CELLULES VIDÉES VISUELLEMENT

### ✅ FIX CRITIQUE : Les cellules se vident maintenant dans l'interface après reset

**Symptômes** :
- Le menu contextuel ne s'affichait pas lors d'un clic sur le **texte** de la cellule "Temps d'Arrêt"
- Log console : `❌ [MENU CONTEXTUEL] Ni INPUT ni TD, tagName: SPAN`
- Le menu fonctionnait uniquement si on cliquait sur le bord exact de la cellule TD

**Cause racine** :
- La cellule downtime contient des éléments HTML enfants (`<span>`, `<div>`, boutons, etc.)
- Clic sur le texte → `e.target` = `<span>`, pas `<td>`
- Le code vérifiait `target.tagName === 'TD'` uniquement
- Résultat : clic sur 90% de la cellule = **aucun menu** ❌

**Solution appliquée** :
- ✅ Ajout `target.closest('td')` pour remonter au parent TD (ligne 2340)
- ✅ Détection automatique du TD parent peu importe l'élément cliqué (SPAN, DIV, BUTTON, etc.)
- ✅ Logs debug v10.3.5 pour tracer :
  - `target.tagName` (élément cliqué)
  - `tdFound` (TD parent trouvé ou non)
  - `tdDataField` (champ détecté)

**Résultat final** :
- ✅ Clic droit **N'IMPORTE OÙ** dans la cellule = menu contextuel
- ✅ Fonctionne sur le texte, les icônes, les boutons, les badges
- ✅ Plus besoin de viser le bord exact de la cellule
- ✅ UX grandement améliorée

**Test** :
1. Aller sur https://ed139e94.ch09.pages.dev (navigation privée)
2. Ouvrir le tableau de production
3. **Clic droit N'IMPORTE OÙ dans une cellule "Temps d'Arrêt"** (sur le texte, l'icône, etc.)
4. Menu contextuel apparaît instantanément ✅
5. Option "Réinitialiser la cellule" disponible
6. Confirmer → cellule réinitialisée dans D1

---

## 📚 Historique des versions v10.3.x

### v10.3.5 (2025-12-15) - MENU CONTEXTUEL SPAN/ENFANTS ⭐
- ✅ **FIX FINAL** : Clic droit détecté sur SPAN/DIV/éléments enfants
- ✅ Ajout `target.closest('td')` pour remonter au parent TD
- ✅ Menu fonctionne n'importe où dans la cellule (pas besoin de viser le bord)
- ✅ Logs debug v10.3.5 : affiche target, TD trouvé, data-field
- ✅ **UX grandement améliorée** : clic naturel sur le texte/icônes

### v10.3.4 (2025-12-15) - RESET DOWNTIME FINALISÉ
- ✅ FIX FINAL : Reset cellule "Temps d'Arrêt" maintenant fonctionnel
- ✅ Ajout `data-field="downtime_minutes"` sur TD arrêts
- ✅ Menu contextuel adapté pour TD sans input
- ✅ Support 3 types d'éléments : INPUT, TD avec data-field, TD contenant input

### v10.3.3 (2025-12-15) - MENU CONTEXTUEL VISIBLE
- ✅ FIX CRITIQUE : Menu contextuel maintenant visible (code déplacé dans app.js)
- ✅ APP_VERSION mis à jour de 9.6.40 → 10.3.3 pour forcer refresh cache
- ✅ Debug logs activés pour diagnostic

### v10.3.2 (2025-12-14) - JUSTIFICATIONS D'ARRÊTS COMPLÈTES

### 🚨 Corrections Critiques v10.3.2 - Courbe Arrêts Persistante

#### ✅ PROBLÈME #1 RÉSOLU : Justifications manquantes dans les tooltips

**Symptômes** :
- Les tooltips des graphiques n'affichaient PAS les justifications d'arrêts
- Malgré 7 justifications en base pour 2025-12-12, les infobulles restaient vides
- Les logs console montraient `downtimeData: [0,0,0...]` alors que la base contenait les données

**Cause racine** :
- Deux chemins de chargement des données :
  1. `loadDataFromD1()` → Chargeait les justifications ✅
  2. `updateChartFromData(freshData)` → **N'en chargeait PAS** ❌
- `AppContext.freshData` avait la priorité, donc path #2 était toujours utilisé
- Résultat : justifications jamais enrichies dans `chartData`

**Solution appliquée** :
- Ajout du chargement des justifications dans `updateChartFromData()`
- Enrichissement de `chartData` avec `point.justifications` AVANT `updateChartData()`
- Synchronisation complète des deux paths (freshData ET D1)

#### ✅ PROBLÈME #2 RÉSOLU : Courbe arrêts tombe à zéro après validation

**Symptômes** :
- La courbe des arrêts s'affichait correctement au chargement initial
- **MAIS** tombait à zéro après validation (clic "Sauvegarder Tout")
- Log console : `downtimeData: [0, 0, 0...]` malgré 9 justifications chargées

**Cause racine** :
- `freshData.downtime_minutes` était recalculé depuis la production théorique
- Formule : `calculateDowntime()` = `(objectif - production) / taux`
- Cette formule **ignorait complètement** les justifications de `downtime_justifications`
- Après validation, `downtime_minutes` était écrasé par ce calcul erroné

**Solution appliquée** :
- **Nouvelle priorité** pour `freshData.downtime_minutes` dans `dashboard.js` :
  1. **Si justifications existent** → ADDITIONNER `duration_minutes` ✅
  2. Sinon rapatrier `prodRow.downtime_minutes` (D1)
  3. Sinon calculer depuis production (formule théorique)
- Code : `finalDowntimeMinutes = justifications.reduce((sum, j) => sum + (j.duration_minutes || 0), 0)`

**Résultat final** :
- ✅ Tooltips affichent les justifications détaillées avec icônes et durées
- ✅ Courbe arrêts **PERSISTE** après validation (ne tombe plus à zéro)
- ✅ `downtimeData` affiche les vraies valeurs : `[75, 55, 28, 35, 48, 10]`
- ✅ 100% synchronisé avec `downtime_justifications`
- ✅ Exemple tooltip : **05h-06h T1** : 
  ```
  🚨 ARRÊTS JUSTIFIÉS:
  ⚠️ Presse Fût/Disque/Pompe - Pression insuffisante (30 min)
  ⚠️ Remplisseuse (Trémie) - Niveau produit bas (35 min)
  ✅ Début de Poste - Prise de poste équipe (10 min)
  Total: 75 minutes
  ```

#### ✅ PROBLÈME #3 RÉSOLU : Courbe arrêts affiche 0 malgré justifications chargées

**Symptômes** :
- Les justifications étaient bien chargées (logs montrent "8 justifications chargées")
- **MAIS** la courbe arrêts affichait tous les points à 0
- Graphique montrait points orange à 0 au lieu des barres rouges

**Cause racine** :
- Ligne 736 : `downtimeData = data.map(d => d.downtime)`
- **MAIS** `d.downtime` = calcul théorique avec `impactTRS`
- Si `impactTRS=0` (arrêt planifié) → `downtime=0`
- `d.downtimeJustified` contenait les **vraies durées** des justifications
- `updateChartFromData()` créait `chartData` sans le champ `downtimeJustified`

**Solution appliquée** :
- Ajouter `downtimeJustified: 0` dans le `return` de `updateChartFromData()`
- Ligne 736 : `downtimeData = data.map(d => d.downtimeJustified ?? d.downtime)`
- Priorité à `downtimeJustified` (durées réelles), fallback sur `downtime` (calcul théorique)

#### ✅ PROBLÈME #4 RÉSOLU : Calculs TRS/TRG conformes à la norme AFNOR NF E60-182

**Exigence** :
- Les calculs TRS/TRG doivent respecter la norme **AFNOR NF E60-182**
- Distinguer arrêts planifiés (n'impactent pas TRS) des non planifiés
- Performance basée sur le **temps de fonctionnement réel**, pas sur l'objectif horaire total

**Problème identifié** :
```javascript
// ❌ AVANT (FAUX):
const performance = (produced / objective) * 100;
// Exemple: 2000 produits / 2400 objectif = 83.3%
// PROBLÈME: Pénalise la performance alors que la machine était parfaite pendant son fonctionnement
```

**Norme AFNOR NF E60-182** :
```
1. Disponibilité = Temps de fonctionnement / Temps d'ouverture
2. Performance = Production / (Temps de fonctionnement × Cadence théorique)
3. Qualité = Pièces conformes / Pièces produites

TRS = Disponibilité (sans arrêts planifiés) × Performance × Qualité
TRG = Disponibilité (avec TOUS les arrêts) × Performance × Qualité
```

**Solution appliquée** :
```javascript
// ✅ APRÈS (AFNOR):
const operatingTime = 60 - downtime;  // Temps de fonctionnement réel
const performance = calculatePerformance(produced, objective, operatingTime);
// Exemple: 2000 produits / (50 min × 40 u/min) = 2000/2000 = 100%
// CORRECT: La machine était parfaite pendant ses 50 minutes de fonctionnement
```

**Exemple concret** :
- **Heure** : 60 minutes avec 10 minutes d'arrêt
- **Temps fonctionnement** : 50 minutes
- **Production** : 2000 unités
- **Cadence théorique** : 40 unités/min
- **Objectif 60 min** : 2400 unités

**Calcul AVANT (FAUX)** :
- Performance = 2000 / 2400 = **83.3%** ❌
- TRS = 83.3% × Dispo × Qualité (pénalisé injustement)

**Calcul APRÈS (AFNOR)** :
- Performance = 2000 / (50 × 40) = 2000 / 2000 = **100%** ✅
- TRS = 100% × Dispo × Qualité (reflète la vraie efficacité)

**Différence TRS vs TRG** :
- **TRS** (Taux de Rendement Synthétique) : Exclut les arrêts **planifiés** (impactTRS=0)
  - Exemple : Pause déjeuner, maintenance préventive, changement de produit planifié
  - Mesure l'efficacité de la machine hors arrêts maîtrisés
  
- **TRG** (Taux de Rendement Global) : Inclut **TOUS** les arrêts
  - Mesure l'efficacité globale incluant tous les temps d'arrêt

#### ✅ PROBLÈME #5 RÉSOLU : Jauges TRS/TRG affichent 0% malgré justifications

**Symptômes** :
- Les jauges TRS/TRG restent bloquées à **0%** malgré des justifications valides
- Logs console montrent : `Downtime TRS: 0min`, `Downtime TRG: 0min`
- Les graphiques affichent bien les arrêts, mais les jauges ne se mettent pas à jour

**Cause racine** :
- `calculateTRSMetrics()` reçoit `aggregatedData` avec `row.downtime = 0`
- Cette valeur provient du calcul théorique avec `impactTRS`
- Si `impactTRS=0` (arrêt planifié) → `downtime=0` pour TRS
- **MAIS** `row.downtimeJustified` contient les **vraies durées** des justifications

**Solution appliquée** :
```javascript
// ❌ AVANT (FAUX) - dashboard.js ligne 943:
const aggregatedData = filteredData.map(row => ({
  downtime: row.downtime,  // = 0 si arrêt planifié
  // ...
}));

// ✅ APRÈS (CORRECT):
const aggregatedData = filteredData.map(row => ({
  downtime: row.downtimeJustified || row.downtime,  // Priorité aux justifications réelles
  // ...
}));
```

**Résultat** :
- ✅ Jauges TRS/TRG affichent les **vraies valeurs** basées sur justifications
- ✅ TRS **exclut** les arrêts planifiés (`impactTRS=0`) conformément AFNOR
- ✅ TRG **inclut** tous les arrêts (planifiés + non planifiés)
- ✅ Calculs 100% conformes à la norme AFNOR NF E60-182

#### ✅ PROBLÈME #6 RÉSOLU : Courbes TRS/TRG identiques au lieu d'être différentes

**Symptômes** :
- Les courbes TRS et TRG affichent **exactement les mêmes valeurs**
- Pas de différence visible entre TRS et TRG sur le graphique
- Pourtant, la norme AFNOR exige que TRS ≥ TRG (car TRS exclut arrêts planifiés)

**Cause racine** :
- Les calculs TRS et TRG utilisaient la **même valeur `downtime`**
- Ligne 580 `production-chart.js` : `downtimeTRS = impactTRSValue === 0 ? 0 : downtime`
- **MAIS** cette logique ne fonctionnait pas avec plusieurs justifications mélangées (planifiées + non planifiées)
- Si une heure a **2 arrêts non planifiés (65min) + 1 arrêt planifié (10min)** :
  - `impactTRS` global = `Math.max(1, 1, 0)` = **1** (une seule valeur pour toute l'heure)
  - `downtimeTRS` = **75min** (tout inclus car impactTRS=1)
  - `downtimeTRG` = **75min** (tout inclus)
  - **RÉSULTAT** : TRS = TRG ❌ (FAUX)

**Solution appliquée** :
```javascript
// ❌ AVANT (FAUX) - dashboard.js:
const impactTRS = justifications.length > 0
  ? Math.max(...justifications.map(j => j.impactTRS))  // UNE seule valeur pour l'heure
  : 1;

// ✅ APRÈS (CORRECT) - dashboard.js lignes 3146-3155:
const downtimeTRS = justifications
  .filter(j => j.impactTRS !== 0)  // Filtrer SEULEMENT arrêts NON planifiés
  .reduce((sum, j) => sum + (j.duration_minutes || 0), 0);

const downtimeTRG = justifications
  .reduce((sum, j) => sum + (j.duration_minutes || 0), 0);  // TOUS les arrêts

freshData.push({
  downtimeTRS,  // Ex: 65min (30+35, exclut 10min planifié)
  downtimeTRG,  // Ex: 75min (30+35+10, inclut tout)
  // ...
});
```

```javascript
// production-chart.js lignes 577-593:
const downtimeTRSValue = row.downtimeTRS ?? (row.impactTRS === 0 ? 0 : downtime);
const downtimeTRGValue = row.downtimeTRG ?? downtime;

// TRS avec downtimeTRS
const availabilityTRS = ((60 - downtimeTRSValue) / 60) * 100;
const trs = (availabilityTRS * performanceTRS * quality) / 10000;

// TRG avec downtimeTRG
const availabilityTRG = ((60 - downtimeTRGValue) / 60) * 100;
const trg = (availabilityTRG * performanceTRG * quality) / 10000;
```

**Exemple concret (05h-06h T1, date 2025-12-12)** :
- **Arrêts** :
  - Pression insuffisante : 30min (`impactTRS=1`) ⚠️
  - Niveau produit bas : 35min (`impactTRS=1`) ⚠️
  - Début de Poste : 10min (`impactTRS=0`) ✅ PLANIFIÉ
- **Calculs AVANT (FAUX)** :
  - `impactTRS` global = 1 (car au moins un arrêt non planifié)
  - `downtimeTRS` = 75min ❌
  - `downtimeTRG` = 75min ❌
  - **TRS = TRG** ❌ (identiques)
- **Calculs APRÈS (CORRECT)** :
  - `downtimeTRS` = 30+35 = **65min** ✅ (exclut les 10min planifiés)
  - `downtimeTRG` = 30+35+10 = **75min** ✅ (inclut tout)
  - **TRS > TRG** ✅ (différents, conforme AFNOR)

**Résultat** :
- ✅ TRS exclut **réellement** les arrêts planifiés (impactTRS=0)
- ✅ TRG inclut **TOUS** les arrêts (planifiés + non planifiés)
- ✅ **TRS ≥ TRG** toujours vérifié (car downtimeTRS ≤ downtimeTRG)
- ✅ Courbes TRS et TRG **visuellement différentes** sur le graphique
- ✅ Conformité 100% à la norme AFNOR NF E60-182

**Test complet** : https://72ccdbeb.ch09.pages.dev
1. Sélectionner date : **2025-12-12** (date avec 3 arrêts planifiés, 9 non planifiés)
2. **Vérifier courbes graphique** :
   - Courbe TRS (bleue) : Plus élevée ✅
   - Courbe TRG (verte) : Plus basse ✅
   - TRS > TRG visible sur le graphique ✅
3. **Vérifier jauges** :
   - Jauge TRS : Basée sur arrêts NON planifiés ✅
   - Jauge TRG : Basée sur TOUS les arrêts ✅
   - TRS > TRG (différence visible) ✅
4. **Vérifier tooltips** :
   - Survol 05h-06h : 3 justifications (2 ⚠️ + 1 ✅) ✅
   - Total 75min affiché ✅
   - Détails complets (catégorie, raison, durée, type) ✅
5. Modifier une cellule et sauvegarder
6. **Courbes TRS/TRG doivent RESTER différentes** ✅

**Migration complète** :
- ✅ Migrations D1 appliquées (0001-0030)
- ✅ API fonctionnelle pour toutes dates
- ✅ Base de données synchronisée avec schéma actuel
- ✅ 6 problèmes critiques résolus

---

## 📋 Historique v10.3.2 - Migration des Justifications d'Arrêts

### Version v10.3.2 (2025-12-14) - Corrections Majeures

#### 🔥 6 Problèmes Critiques Résolus

1. ✅ **Justifications manquantes dans tooltips** : `updateChartFromData()` enrichi avec `/api/downtime-justifications`
2. ✅ **Courbe arrêts tombe à 0 après validation** : `freshData.downtime_minutes` priorité aux justifications
3. ✅ **Courbe affiche 0 malgré justifications** : Utilisation de `downtimeJustified` au lieu de `downtime`
4. ✅ **Conformité AFNOR NF E60-182** : Performance basée sur temps de fonctionnement réel
5. ✅ **Jauges TRS/TRG à 0%** : `aggregatedData` utilise `downtimeJustified` pour calculs
6. ✅ **Courbes TRS/TRG identiques** : Séparation `downtimeTRS` (non planifiés) et `downtimeTRG` (tous arrêts)

#### 📋 Fonctionnalités v10.3.2

1. ✅ **Interface de consultation** : Table `downtime_justifications` visible dans Diagnostic Système
2. ✅ **Correction API** : Structure API plate (non imbriquée) alignée avec le frontend
3. ✅ **Connexion graphiques** : Chargement automatique via `/api/downtime-justifications/:date`
4. ✅ **Tooltips enrichis** : Affichage détaillé des justifications au survol
5. ✅ **Synchronisation freshData** : Justifications chargées même via `AppContext.freshData`
6. ✅ **Fix API /production/ensure** : Retrait `operator_comment` (migration 0029)
7. ✅ **Migrations D1 complètes** : 0001-0030 appliquées en production
8. ✅ **Conformité AFNOR NF E60-182** : Calculs TRS/TRG normalisés
9. ✅ **Jauges TRS/TRG fonctionnelles** : Affichage correct basé sur justifications réelles
10. ✅ **Courbes TRS/TRG différenciées** : TRS exclut arrêts planifiés, TRG inclut tous arrêts

---

## 🔥 VERSION PRÉCÉDENTE - v9.6.26 (2025-12-04) - TIME TRAVEL (ROLLBACK)

### 🆕 Nouveautés v9.6.26 - Time Travel (Restauration Granulaire)

#### 🕐 Interface de Restauration des Valeurs

Les superviseurs peuvent désormais **restaurer des versions antérieures** de n'importe quelle cellule sans intervention IT.

##### Fonctionnalités

| Fonctionnalité | Description |
|----------------|-------------|
| **Bouton Historique** | Hover sur une cellule éditable → Icône 🕐 apparaît |
| **Timeline complète** | Toutes les modifications avec old_value → new_value |
| **Restauration 1-clic** | Bouton "Restaurer cette version" |
| **Audit ROLLBACK** | Chaque restauration crée un log dans la chaîne immuable |
| **Traçabilité** | Opérateur, timestamp, raison, hash blockchain |

##### APIs Time Travel

| Endpoint | Méthode | Description |
|----------|---------|-------------|
| `/api/history/audit/cell/:date/:hour/:team/:field` | GET | Historique complet d'une cellule |
| `/api/history/audit/cell-summary/:date/:hour/:team` | GET | Résumé des modifications d'un créneau |
| `/api/history/audit/rollback` | POST | Restaurer une valeur antérieure |

##### Exemple de Rollback

```bash
# Restaurer une valeur
curl -X POST https://h-med.pages.dev/api/history/audit/rollback \
  -H "Content-Type: application/json" \
  -d '{
    "production_date": "2025-12-04",
    "hour": "08h-09h",
    "team_number": 1,
    "field": "quantity_produced",
    "restore_value": "1000",
    "restore_from_audit_id": 123,
    "operator_name": "SUPERVISOR",
    "reason": "Erreur de saisie"
  }'
```

Réponse :
```json
{
  "success": true,
  "rollback": {
    "field": "quantity_produced",
    "previous_value": 1500,
    "restored_value": "1000"
  },
  "audit": {
    "sequence": 35,
    "hash_prefix": "24a3fb405d1f",
    "action": "ROLLBACK"
  }
}
```

##### Bénéfices

- ✅ **Autonomie superviseurs** : Correction d'erreurs sans IT
- ✅ **Traçabilité totale** : Qui, quand, pourquoi, depuis quelle valeur
- ✅ **Intégrité blockchain** : ROLLBACK fait partie de la chaîne immuable
- ✅ **Conformité BPF/GMP** : Toutes les modifications sont auditables

---

## 📖 Historique - v9.6.25 - SYNC AUTOMATIQUE CRON

### 🆕 Nouveautés v9.6.25 - Synchronisation Automatique D1 → D2

#### 🕐 Cron Trigger via API externe

Cloudflare Pages ne supporte pas les Cron Triggers natifs. La synchronisation automatique est déclenchée par un service externe (ex: **planificateur local H-MED**, **EasyCron**, **UptimeRobot**).

##### Configuration planificateur local H-MED (GRATUIT)

1. **Créer un compte** sur https://planificateur local H-MED
2. **Ajouter un nouveau cron job** :
   - **URL** : `https://h-med.pages.dev/api/history/sync/auto`
   - **Méthode** : `POST`
   - **Headers** :
     ```
     Content-Type: application/json
     X-Cron-Secret: <CRON_SECRET>
     ```
   - **Body** : `{}`
   - **Schedule** : `0 3 * * *` (tous les jours à 03h00 UTC)

3. **Activer le job**

##### API de Synchronisation

| Endpoint | Méthode | Auth | Description |
|----------|---------|------|-------------|
| `/api/history/sync/auto` | POST | Header `X-Cron-Secret` | Sync automatique D1→D2 + purge |
| `/api/history/sync/status` | GET | Aucune | Statut et historique des syncs |
| `/api/history/sync` | POST | Aucune | Sync manuelle (une date ou toutes) |

##### Ce que fait le sync automatique

1. **Synchronise la veille** : Copie les données de production de J-1 de D1 vers D2
2. **Synchronise les justifications** : Copie aussi les justifications d'arrêts
3. **Purge D1** : Supprime les données > 7 jours de D1 (si D2 les a bien reçues)
4. **Audit** : Enregistre un log `CRON_SYNC` dans le journal immuable

##### Vérifier le statut

```bash
curl https://h-med.pages.dev/api/history/sync/status
```

Réponse :
```json
{
  "sync_status": {
    "last_sync_date": "2025-12-03",
    "last_sync_timestamp": "2025-12-04T19:37:32Z",
    "records_synced": 16,
    "next_scheduled": "2025-12-05T03:00:00.000Z"
  },
  "databases": {
    "d1_records": 128,
    "d2_records": 930,
    "d2_is_larger": true
  },
  "recent_cron_syncs": [...]
}
```

##### Bénéfices

- ✅ **Maintenance zéro** : Tout est automatisé
- ✅ **D1 légère** : Garde seulement 7 jours de données (~128 lignes)
- ✅ **D2 complète** : Historique complet pour conformité BPF/GMP (930+ lignes)
- ✅ **Traçabilité** : Chaque sync est loggée dans l'audit trail

---

## 📖 Historique - v9.6.17 - JOURNAL D'AUDIT IMMUABLE

### 🎯 Objectif

Transformer l'historique en un **journal immuable des modifications manuelles** pour :
- Prouver **QUI** a fait **QUOI** en cas de litige qualité
- Conformité BPF/GMP (Bonnes Pratiques de Fabrication)
- Éviter tout écrasement de données historiques

### 🏗️ Architecture Double Base de Données

```
┌─────────────────────────────────────────────────────────────┐
│                    APPLICATION (h-med.pages.dev)              │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  📅 DATE = AUJOURD'HUI          📅 DATE ≠ AUJOURD'HUI       │
│  ┌─────────────────────┐        ┌─────────────────────┐     │
│  │  MODE PRODUCTION    │        │   MODE HISTORIQUE   │     │
│  │  D1 (aic-760-prod)  │        │   D2 (webapp-hist)  │     │
│  │  ✏️ LECTURE/ÉCRITURE │        │   📖 LECTURE SEULE  │     │
│  └─────────────────────┘        └─────────────────────┘     │
│           │                              │                   │
│           ▼                              ▼                   │
│  ┌─────────────────┐           ┌─────────────────────┐      │
│  │ production_data │           │  production_data    │      │
│  │ (modifiable)    │ ──sync──▶ │  (copie protégée)   │      │
│  └─────────────────┘           └─────────────────────┘      │
│                                         │                    │
│                                         ▼                    │
│                                ┌─────────────────────┐      │
│                                │   audit_trail       │      │
│                                │ 🔒 IMMUABLE         │      │
│                                │ (blockchain-like)   │      │
│                                └─────────────────────┘      │
└─────────────────────────────────────────────────────────────┘
```

### 📋 Nouvelles Fonctionnalités

#### 1. Interface AuditViewer (`audit-viewer.js`)
- Fenêtre modale de consultation du journal d'audit
- Vue chronologique par créneau horaire
- Affichage des anciennes/nouvelles valeurs (oldVal → newVal)
- Bouton "Vérifier l'intégrité" de la chaîne
- Métadonnées: session_id, timestamp, hash SHA-256

#### 2. Indicateur Mode Historique (`app.js`)
- Barre violette en haut de l'écran quand date ≠ aujourd'hui
- Badge "LECTURE SEULE" 
- Bouton "Journal d'Audit" pour consulter les modifications
- Inputs visuellement désactivés (grisés)

#### 3. API Audit Améliorée (`/api/history/`)
| Endpoint | Méthode | Description |
|----------|---------|-------------|
| `/audit` | POST | Enregistrer une entrée (Fire-and-Forget) |
| `/audit/logs` | GET | Lire les logs avec filtres |
| `/audit/timeline` | GET | Vue chronologique par heure |
| `/audit/summary` | GET | Résumé par date (30 jours) |
| `/audit/verify` | GET | Vérifier intégrité blockchain |
| `/audit/chain` | GET | Métadonnées de la chaîne |
| `/audit/entry/:id` | GET | Détail d'une entrée avec preuve |

#### 4. Capture Ancienne Valeur (`production-sync.js`)
```javascript
// Avant chaque modification, récupérer l'ancienne valeur
const oldValue = this.getOldValueForRow(rowId);

// Sources de données (par priorité):
// 1. AppContext.freshData (données confirmées D1)
// 2. ProductionStateManager (valeurs confirmées)
// 3. LocalStorage (backup local)
```

### 🔒 Sécurité Blockchain-like

Chaque entrée d'audit contient :

| Champ | Description |
|-------|-------------|
| `sequence_number` | Numéro unique incrémental |
| `previous_hash` | Hash de l'entrée précédente |
| `entry_hash` | Hash SHA-256 de l'entrée courante |
| `timestamp` | Horodatage serveur précis |
| `session_id` | Identifiant de session unique |
| `user_agent` | Navigateur/système utilisé |
| `ip_address` | Adresse IP (Cloudflare) |

**Vérification d'intégrité** :
```bash
curl https://h-med.pages.dev/api/history/audit/verify
# Réponse: { "chain_valid": true, "total_entries": 42 }
```

### 📊 Exemple de Log d'Audit

```json
{
  "id": 1,
  "timestamp": "2025-12-04T17:33:47.162Z",
  "action_type": "UPDATE",
  "production_date": "2025-12-04",
  "hour": "10h-11h",
  "team_number": 1,
  "old_value": "{\"quantity_produced\": 1000, \"quantity_compliant\": 950}",
  "new_value": "{\"quantity_produced\": 1200, \"quantity_compliant\": 1150}",
  "session_id": "session_1733329467812_abc123def",
  "previous_hash": "GENESIS",
  "entry_hash": "dab68e784f77bec577e321b87c6fdda0cdc77fe51ecd2c4723a48d3a9a1c155a",
  "sequence_number": 1
}
```

---

## 📖 Historique des Versions Majeures

| Version | Date | Description |
|---------|------|-------------|
| **v9.6.26** | 2025-12-04 | Time Travel - Rollback granulaire avec audit |
| v9.6.25 | 2025-12-04 | Sync Automatique CRON D1→D2 + Purge |
| v9.6.24 | 2025-12-04 | Justifications dans Audit Log |
| v9.6.23 | 2025-12-04 | FIX hash intégrité (undefined→null) |
| v9.6.22 | 2025-12-04 | Mode Historique D2 pour date du jour |
| v9.6.17 | 2025-12-04 | Journal d'Audit Immuable (Blockchain-like) |
| v9.6.16 | 2025-12-04 | Audit Log Fire-and-Forget |
| v9.6.15 | 2025-12-04 | Backup temps réel D2 |
| v9.6.14 | 2025-12-04 | Base D2 dédiée historique |
| v9.6.13 | 2025-12-04 | FIX perte données historique |
| v9.4.2 | 2025-11-26 | FIX TRS/TRG globaux |
| v9.4.0 | 2025-11-26 | Data-Driven Dirty State |

---

## 🔧 Guide Technique

### Tables D2 (Historique)

```sql
-- Journal d'audit immuable
CREATE TABLE audit_trail (
  id INTEGER PRIMARY KEY,
  timestamp TEXT NOT NULL,
  action_type TEXT NOT NULL, -- UPDATE, CREATE, DELETE
  record_id INTEGER,
  production_date TEXT,
  hour TEXT,
  team_number INTEGER,
  field_name TEXT,
  old_value TEXT,
  new_value TEXT,
  operator_id TEXT,
  operator_name TEXT,
  session_id TEXT,
  previous_hash TEXT,
  entry_hash TEXT NOT NULL,
  sequence_number INTEGER
);

-- Métadonnées de la chaîne
CREATE TABLE audit_chain_metadata (
  id INTEGER PRIMARY KEY,
  last_sequence_number INTEGER DEFAULT 0,
  last_entry_hash TEXT,
  total_entries INTEGER DEFAULT 0
);
```

### Synchronisation D1 → D2

```bash
# Sync manuelle (toutes les dates passées)
curl -X POST https://h-med.pages.dev/api/history/sync

# Sync manuelle (une date spécifique)
curl -X POST https://h-med.pages.dev/api/history/sync \
  -H "Content-Type: application/json" \
  -d '{"date": "2025-12-03"}'

# Sync automatique CRON (requiert secret)
curl -X POST https://h-med.pages.dev/api/history/sync/auto \
  -H "X-Cron-Secret: <CRON_SECRET>" \
  -H "Content-Type: application/json"

# Vérifier le statut
curl https://h-med.pages.dev/api/history/sync/status
```

### Mode Développement Local

```bash
cd /home/user/webapp

# Build + Start avec D2
npm run build
npx wrangler pages dev dist --d1=aic-760-production --d1=webapp-history --local --ip 0.0.0.0 --port 3000

# PM2
pm2 start ecosystem.config.cjs
pm2 logs --nostream
```

---

## 📝 Fichiers Clés

| Fichier | Rôle |
|---------|------|
| `src/routes/history.ts` | API D2 (audit, backup, sync) |
| `public/static/core/audit-viewer.js` | Interface consultation audit |
| `public/static/core/production-sync.js` | Sync D1 + audit trail |
| `public/static/app.js` | Dashboard + mode historique |
| `wrangler.jsonc` | Config D1 + D2 bindings |

---

## 🚀 Déploiement

```bash
# Build
npm run build

# Deploy Cloudflare Pages
npx wrangler pages deploy dist --project-name h-med

# Initialiser D2 après deploy
curl -X POST https://h-med.pages.dev/api/history/init
```

---

**Version actuelle** : v9.6.26  
**Date** : 2025-12-04  
**URL** : https://h-med.pages.dev  

### 🕐 Time Travel (Rollback)

Survolez une cellule éditable pour voir le bouton **🕐 Historique**.
Cliquez pour voir toutes les modifications et **restaurer** une version antérieure.

### 🔄 Synchronisation Automatique

La synchronisation D1→D2 s'exécute automatiquement à **03h00 UTC** via planificateur local H-MED.
Pour vérifier : `curl https://h-med.pages.dev/api/history/sync/status`
tiquement à **03h00 UTC** via planificateur local H-MED.
Pour vérifier : `curl https://h-med.pages.dev/api/history/sync/status`
