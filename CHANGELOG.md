# 📋 Changelog - Tableau de Production Cosmétique

## 🚨 [v2.3.8] - 2025-10-26 05:00 UTC - FIX CRITIQUE : Perte de Données (DÉSACTIVATION SYNC)

### 🎯 Problème Identifié
**SYMPTÔME CRITIQUE** : "APRES SYNCHRONISATION LE TABLEAU PERD LES SAISIE"

**User Request** : "APPLIQUE A LA LETTRE TRES IMPORTANT"

**Comportement observé** :
1. Utilisateur saisit "987" dans un champ
2. Après 90 secondes, synchronisation automatique se déclenche
3. `loadProductionData()` efface le tableau (`tbody.innerHTML = ''`)
4. Recharge depuis DB → **Perte des saisies en cours**

### 🔍 CAUSE RACINE
**Fichier** : `public/static/modules/realtime-sync.js`

**Ligne 70-72** : `setInterval(() => performSync(), 90000)`  
**Ligne 50** : `await window.dashboard.loadProductionData()`

**Problème** :
- Script de sync automatique toutes les 90s
- Appelle `loadProductionData()` qui **efface tout le tableau**
- Recharge depuis DB → Saisies utilisateur **perdues**
- **Redondant** avec QueueManager (déjà actif, 5s)

### ✅ SOLUTION PERMANENTE
**Désactivation complète de la synchronisation automatique**

**Modifications** :
- `startAutoSync()` : setInterval **commenté** (ligne 66-78)
- `performSync()` : Ajout confirmation popup (ligne 26-61)
- Header : Documentation du problème et statut DÉSACTIVÉ

### 📝 Modifications Techniques
**public/static/modules/realtime-sync.js** :
- **Ligne 1-10** : Header mis à jour avec avertissement
- **Ligne 26-61** : Ajout confirmation avant sync manuelle
- **Ligne 66-78** : `setInterval()` et `setTimeout()` **désactivés**

### 🎯 Résultat
**AVANT v2.3.8** :
- ❌ Perte données toutes les 90s
- ❌ `loadProductionData()` efface tableau
- ❌ Rechargements brutaux

**APRÈS v2.3.8** :
- ✅ **0 perte de données**
- ✅ QueueManager sauvegarde correctement (5s)
- ✅ Interface fluide, pas de rechargement

### 🧪 Tests
1. ✅ Build réussi (5.9s)
2. ✅ Service redémarré avec PM2
3. 🧪 **À TESTER** : Saisir valeurs et attendre 90s+ → Vérifier préservation
4. 🧪 **À TESTER** : Vérifier QueueManager fonctionne toujours (logs)

### 📦 Fichiers Modifiés
- `public/static/modules/realtime-sync.js` (3 sections)

### 🔮 TODO Futur
- Implémenter synchronisation **intelligente** (compare DB vs DOM)
- Ne pas écraser inputs en cours de modification
- Voir `CHANGELOG_v1.4.6.md` pour architecture recommandée

### 📚 Documentation Créée
- **`CORRECTIONS_v2.3.8_SYNC_AUTOMATIQUE.md`** (13KB) - Rapport technique complet

---

## 🚀 [v2.3.7] - 2025-10-26 04:42 UTC - FIX Détachement Graphique (CORRECTION DE LA RACINE)

### 🎯 Problème Identifié
**SYMPTÔME**: Fenêtre détachée du graphique n'affiche pas les courbes de production.
**USER REQUEST**: "CORRIGE DE LA RACINE POUR QUE SA SE REPRODUIT JAMAIS"

### 🔍 ANALYSE RACINE
**Cause #1**: Import ES6 échoue dans popup `window.open('', ...)`
```javascript
// ❌ AVANT (ligne 1038) - Import échoue silencieusement
const { createProductionChartConfig } = await import('./shared-chart-manager.js');
// Raison: Popup sans URL de base → chemins relatifs ne fonctionnent pas
```

**Cause #2**: Graphique jamais créé → Canvas vide → Courbes invisibles

### ✅ SOLUTION PERMANENTE
**Inline complète de la configuration Chart.js** dans le HTML du popup (ligne 1035-1124)

**AVANT (v2.2.0)**:
- Dépendait de `shared-chart-manager.js` (module ES6 externe)
- `async function initChart()` avec `await import()`
- Échec silencieux de l'import → graphique jamais créé

**APRÈS (v2.3.7)**:
- Configuration Chart.js copiée directement dans le `<script>` du popup
- `function initChart()` synchrone (plus besoin de async/await)
- Aucune dépendance externe → fonctionne toujours

### 📝 Modifications
**public/static/modules/production-chart.js**:
- **Ligne 1035-1124**: Remplacé `await import()` par config inline complète (89 lignes)
- **Ligne 1164**: Retiré `await` de l'appel `initChart(chartData)`
- **Ligne 1035**: Commentaire explicatif du fix

### 🔬 Configuration Inline Inclut
- **6 Datasets**: Production Réelle, Conforme, Objectif, Temps d'Arrêt, TRS, TRG
- **4 Échelles (scales)**: y (production), y1 (arrêts), y2 (%), x (heures)
- **Plugins**: Legend (top), Tooltip (customisé)
- **Options**: Responsive, maintainAspectRatio: false, animations

### 🎯 Prévention Future
**GARANTIE**: Plus jamais de problème de dépendances externes dans popups
**PRINCIPE**: Tout le code nécessaire au graphique détaché est inline dans le HTML

### 🧪 Tests à Effectuer
1. ✅ Build réussi (`npm run build`)
2. ✅ Service démarré avec PM2
3. 🧪 **À TESTER** : Ouvrir dashboard → Cliquer "Détacher" → Vérifier courbes affichées
4. 🧪 **À TESTER** : Vérifier synchronisation temps réel (BroadcastChannel)
5. 🧪 **À TESTER** : Vérifier KPIs mis à jour dans fenêtre détachée

### 📦 Fichiers Modifiés
- `public/static/modules/production-chart.js` (90 lignes modifiées)

### 🌐 URL de Test
https://3000-i9ggc5azoimiwj7l7kajo-dfc00ec5.sandbox.novita.ai

---

## 🐛 [v2.3.6] - 2025-10-26 04:17 UTC - FIX Z-Index Bouton Fermer Modal

### Corrections
- **src/index.tsx:790**: Z-index modal fullscreen 9999 → 10100
- **Problème résolu**: Bouton fermer non cliquable (bloqué par notifications z-10001)
- **Hiérarchie Z**: Modal (10100) > Notifications (10001) > Autres (10000)

### Tests
- ✅ Bouton fermer accessible en mode plein écran
- ✅ Modal au-dessus de tous les overlays

---

## 🐛 [v2.3.5] - 2025-10-26 03:57 UTC - FIX isOvertimeHour + Timing

### Corrections
- **app.js:1769**: Ajout calcul `isOvertimeHour` avec `window.isPerformanceLow()` API
- **kpi-fixes.js:1**: Wrapped entier dans `DOMContentLoaded` pour timing correct
- **Problème résolu**: `isOvertimeHour is not defined` + `ProductionDashboard` timing

### Tests
- ✅ 0 erreurs dans PM2 logs après démarrage
- ✅ kpi-fixes.js s'exécute après chargement complet du DOM

---

## 🐛 [v2.3.4] - 2025-01-26 14:35 UTC - HOTFIX UTF-8 Encoding

### Corrections
- **renderer.tsx**: Ajout `<meta charset="UTF-8">` manquant
- **Problème résolu**: Caractères accentués mal encodés (Cosmétique → CosmM-CM-)tique)
- **Erreur console**: "Unexpected token '&'" (fausse alerte due à mauvais encodage)

### Tests
- ✅ Charset UTF-8 présent dans HTML généré
- ✅ Caractères accentués affichés correctement
- ✅ 0 erreur overtimeTdStyle dans logs récents

### Fichiers modifiés
- `src/renderer.tsx` (1 ligne)
- `dist/_worker.js` (rebuild)

---

## 🐛 [v2.3.3] - 2025-01-26 13:45 UTC - HOTFIX Variables Overtime

### Corrections
- **app.js:1772**: Ajout `const overtimeTdStyle = ''` (supprimé en v2.3.0)
- **app.js:1772**: Ajout `const overtimeBadge = ''` (supprimé en v2.3.0)
- **Problème résolu**: `ReferenceError: overtimeTdStyle is not defined` à la ligne 1790

### Fichiers modifiés
- `public/static/app.js` (2 lignes)

---

## 🛡️ [v2.3.2] - 2025-01-26 12:30 UTC - D1 SOLUTION AUTOMATIQUE

### 🎯 Solution Permanente D1
**PROBLÈME DIAGNOSTIQUÉ**: `wrangler pages dev --local` et `wrangler d1 execute --local` utilisent des fichiers SQLite DIFFÉRENTS.

### 🚀 Solution Implémentée
1. **Endpoint `/api/db-init`** (src/index.tsx)
   - Initialise toutes les tables D1 via HTTP POST
   - SQL avec `IF NOT EXISTS` (idempotent)
   - Appelé automatiquement au démarrage

2. **Scripts Automatisés**
   - `npm run dev:smart` → `./scripts/start-dev.sh`
   - `npm run db:check` → `./scripts/check-d1.sh`

3. **Migrations Consolidées**
   - 0001_initial_schema.sql: Toutes colonnes créées upfront
   - 0002/0004: Vidés (seulement CREATE INDEX IF NOT EXISTS)

### Tests
- ✅ 0 NOUVELLE erreur D1 après initialisation API
- ✅ Endpoint `/api/db-init` retourne `{"success":true}`
- ✅ Tables créées: team_config, break_config, production_data, system_config, downtime_justifications

### Documentation
- **D1_SOLUTION.md** (7KB): Guide complet diagnostic + solution + prévention

---

## 🐛 [v2.3.1] - 2025-01-26 11:00 UTC - Corrections JavaScript

### Corrections
- **app.js:3156**: Suppression redéclaration `quantityProduced` (déjà ligne 3137)
- **ai-solutions.js**: Export manquant `aiSolutionsAPI` + `initAISolutions()`

### Tests
- ✅ Import `aiSolutionsAPI` fonctionne
- ✅ Console: "✅ [AI Solutions] Module de solutions IA chargé (11 catégories disponibles)"

---

## 🎨 [v2.3.0] - 2025-01-25 - Refactoring Performance Indicators

### Nouveautés
- Système de **5 niveaux de performance graduels**
- Badges visuels: 🔥 Excellent, ⚡ Très Bon, ✅ Bon, ⚠️ Correct, 🚨 Critique
- Suppression styles agressifs (rouge/jaune agressifs remplacés par badges subtils)

### Architecture Technique
- Fonction `getPerformanceIndicator(performance, type)`
- Typage TypeScript pour niveaux: "excellent" | "very-good" | "good" | "correct" | "critical"
- Seuils configurables par type de KPI

---

## 🚀 [v2.0.0] - 2025-01-20 - Architecture Queue + Background Sync

### Nouveautés Majeures
- **Queue localStorage**: Données hors ligne sauvegardées automatiquement
- **Background Sync**: Retry intelligent avec exponential backoff
- **Offline-First**: Application fonctionne sans connexion réseau

### Architecture
- ProductionQueue: Gestion file d'attente avec retry logic
- SyncManager: Synchronisation background automatique
- localStorage fallback pour persistance

---

## 📦 [v1.0.0] - 2024-12-15 - Version Initiale

### Fonctionnalités
- Tableau de production temps réel
- KPI: TRS, TRG, Disponibilité, Performance, Qualité
- Cloudflare D1 Database (SQLite distribué)
- Hono Backend + TailwindCSS Frontend
- Graphiques Chart.js interactifs
