# 📦 CHANGELOG v4.0.80 → v4.0.84

## 🎯 VERSIONS DÉPLOYÉES

### **v4.0.80** - FIX Préservation "00"
- ✅ `safeParseValue()` définie mais non chargée → Fonction manquante
- ✅ `updateRowCalculations()` - Fix parseInt() → safeParseValue()
- ✅ `queueManager` - Fix `?? 0` → `preserveDoubleZero()`
- ✅ `updateTableRowData()` - Fix `String()` → `preserveDoubleZeroFromDB()`

### **v4.0.81** - FIX safeParseValue Global + Cases Vides
- ✅ `safeParseValue()` copiée directement dans app.js (ligne 46-88)
- ✅ Cases vides ne sont plus pré-remplies avec '0' (ligne 6923)
- ✅ `displayValue()` utilitaire ajoutée

### **v4.0.82** - FIX Boucle Infinie AUTO-FIX
- ✅ `queueManager` - `isSilent` forcé TOUJOURS pour AUTO-FIX (pas juste 1ère save)
- ✅ `save-success` - SKIP recalculs si `isSilent=true`
- ⚠️ Deploy bloqué (problème réseau Wrangler)

### **v4.0.83** - MODULARISATION Backend
- ✅ Créé `src/routes/production.ts` (14KB, 500+ lignes)
  - POST /ensure, GET /:date, PUT /:id, POST /emergency-save, POST /reset/:date
- ✅ Créé stubs: `justification.ts`, `history.ts`, `aic.ts`
- ✅ `index.tsx` - Import productionRoutes, monté sur `/api/production-NEW`
- 📊 `index.tsx`: 4734 → 4700 lignes (-34 lignes migrées)

### **v4.0.84** - CONFORMITÉ BPF/GMP ⭐
- ✅ **5 Contraintes CHECK** ajoutées (quantity_produced >= 0, etc.)
- ✅ **Table `production_data_audit`** créée (traçabilité complète)
- ✅ **3 Triggers automatiques** (INSERT/UPDATE/DELETE)
- ✅ **Routes API Audit** (GET /audit/:id, /stats/global, /recent)
- ✅ **Migration 0002** (300+ lignes SQL)
- ✅ **Documentation** (README_AUDIT.md)

---

## 📁 FICHIERS MODIFIÉS/CRÉÉS

### Backend (TypeScript)
```
src/
├── index.tsx                       (modifié - imports routes)
├── routes/
│   ├── production.ts              ✅ NOUVEAU (14KB)
│   ├── justification.ts           ✅ NOUVEAU (stub)
│   ├── history.ts                 ✅ NOUVEAU (stub)
│   ├── aic.ts                     ✅ NOUVEAU (stub)
│   └── audit.ts                   ✅ NOUVEAU (3 routes)
```

### Frontend (JavaScript)
```
public/static/
├── app.js                          (modifié - safeParseValue global, reset fix)
└── utils/
    └── queueManager.js            (modifié - preserveDoubleZero, isSilent fix)
```

### Base de Données
```
migrations/
├── 0002_add_constraints_and_audit.sql  ✅ NOUVEAU (300+ lignes)
└── README_AUDIT.md                     ✅ NOUVEAU (doc complète)
```

---

## 🎯 BUGS CORRIGÉS

### **BUG #1** : "00" devient "0" après justification
**Cause** : `parseInt("00")` = 0  
**Fix** : `safeParseValue("00")` = "00" ✅

### **BUG #2** : "1500" devient "150" 
**Cause** : `safeParseValue()` non définie → undefined  
**Fix** : Fonction copiée dans app.js ✅

### **BUG #3** : Cases vides affichent "0"
**Cause** : Reset remplit avec `'0'` au lieu de `''`  
**Fix** : `input.value = ''` toujours ✅

### **BUG #4** : Boucle infinie AUTO-FIX (942.5 → 882.5 → 42.5 min)
**Cause** : `isSilent` seulement pour 1ère save  
**Fix** : `isSilent=true` TOUJOURS pour AUTO-FIX ✅

---

## ✅ CONFORMITÉ BPF/GMP

### **Intégrité des Données**
- ✅ `quantity_produced >= 0`
- ✅ `quantity_compliant <= quantity_produced`
- ✅ `downtime_minutes` entre 0 et 60
- ✅ `hourly_objective > 0`
- ✅ `team_number > 0`

### **Traçabilité Complète**
- ✅ Table `production_data_audit` avec JSON
- ✅ 3 Triggers automatiques (INSERT/UPDATE/DELETE)
- ✅ API Routes pour consultation historique

### **Audit Inviolable**
- ✅ Triggers DB (pas contournable)
- ✅ Timestamps UTC précis
- ✅ Index optimisés

---

## 🚀 DÉPLOIEMENT

### Production (Cloudflare Pages)
- **Dernière URL déployée** : https://0d6b6b5a.ch09.pages.dev (v4.0.81)
- ⚠️ **v4.0.82-84 pas encore déployées** (attente réseau stable)

### Migration Base de Données
```bash
# Appliquer migration BPF/GMP
npx wrangler d1 migrations apply aic-760-production

# Vérifier
SELECT COUNT(*) FROM production_data_audit;
```

---

## 📊 MÉTRIQUES

### Code
- **Backend** : 4734 → 4700 lignes (-34, migration en cours)
- **Frontend** : app.js (+50 lignes safeParseValue)
- **DB Migration** : +300 lignes SQL
- **Routes API** : +4 fichiers nouveaux

### Commits Git
- v4.0.80 : `76bdbb1`
- v4.0.81 : (non commité - intégré v4.0.82)
- v4.0.82 : `0a73e05`
- v4.0.83 : `0a049e7`
- v4.0.84 : `b661fa4`

---

## 📦 BACKUP

**Fichier** : `webapp_v4.0.84_critical.tar.gz` (308KB)

**Contenu** :
- ✅ src/ (backend modulaire)
- ✅ migrations/ (0002 BPF/GMP)
- ✅ public/static/app.js + queueManager.js
- ✅ package.json + wrangler.jsonc
- ✅ Git logs

**Restauration** :
```bash
cd /home/user
tar -xzf webapp_v4.0.84_critical.tar.gz
cd webapp
npm install
npm run build
```

---

**Date** : 2025-11-06  
**Statut** : ✅ Code prêt | ⏳ Deploy en attente  
**Conformité** : BPF/GMP Level 1 (Intégrité + Traçabilité)
