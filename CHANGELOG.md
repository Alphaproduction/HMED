# 📋 Changelog - Tableau de Production Cosmétique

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
