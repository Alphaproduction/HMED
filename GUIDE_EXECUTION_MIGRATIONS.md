# 🎯 GUIDE D'EXÉCUTION - MIGRATIONS D3 FINALES

**Durée estimée** : 5 minutes  
**Difficulté** : ⭐ Facile (copier/coller)  
**Risque** : ✅ Aucun (backup automatique)

---

## 📋 ÉTAPE 1: Accéder au Dashboard Cloudflare

1. Ouvrir https://dash.cloudflare.com dans votre navigateur
2. Se connecter avec votre compte Cloudflare
3. **Workers & Pages** (menu gauche)
4. **D1** (sous-menu)
5. Cliquer sur **aic-760-production**
6. Onglet **Console** en haut

Vous devriez voir un éditeur SQL avec un bouton "Execute" :

```
┌─────────────────────────────────────────┐
│ aic-760-production                      │
├─────────────────────────────────────────┤
│ [ Console ] [ Metrics ] [ Settings ]    │
├─────────────────────────────────────────┤
│                                         │
│  SQL Query Editor:                      │
│  ┌─────────────────────────────────┐   │
│  │ SELECT * FROM ...               │   │
│  │                                 │   │
│  └─────────────────────────────────┘   │
│                                         │
│  [Execute Query]                        │
└─────────────────────────────────────────┘
```

---

## 📋 ÉTAPE 2: Exécuter MIGRATION 0029 (Supprimer operator_comment)

### Copier ce SQL complet :

```sql
-- Migration 0029: Suppression colonne operator_comment dans production_data
-- Date: 2025-12-11
-- Objectif: FINALISER migration D3 - Les commentaires sont dans comments_store uniquement

-- 1️⃣ Créer nouvelle table sans operator_comment
CREATE TABLE production_data_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  production_date DATE NOT NULL,
  hour TEXT NOT NULL,
  team_number INTEGER NOT NULL,
  quantity_produced INTEGER DEFAULT NULL,
  quantity_compliant INTEGER DEFAULT NULL,
  downtime_minutes REAL DEFAULT NULL,
  fabrication_order TEXT DEFAULT '',
  batch_number TEXT DEFAULT '',
  rework_quantity INTEGER DEFAULT 0,
  hourly_objective INTEGER DEFAULT 2400,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  downtime_justified INTEGER DEFAULT 0,
  impactTRS INTEGER DEFAULT 1,
  impactTRG INTEGER DEFAULT 1,
  supervisor_comment TEXT DEFAULT '',
  UNIQUE(production_date, hour, team_number)
);

-- 2️⃣ Copier TOUTES les données (sans operator_comment)
INSERT INTO production_data_new (
  id, production_date, hour, team_number,
  quantity_produced, quantity_compliant, downtime_minutes,
  fabrication_order, batch_number, rework_quantity,
  hourly_objective, created_at, updated_at,
  downtime_justified, impactTRS, impactTRG, supervisor_comment
)
SELECT 
  id, production_date, hour, team_number,
  quantity_produced, quantity_compliant, downtime_minutes,
  fabrication_order, batch_number, rework_quantity,
  hourly_objective, created_at, updated_at,
  downtime_justified, impactTRS, impactTRG, supervisor_comment
FROM production_data;

-- 3️⃣ Supprimer ancienne table
DROP TABLE production_data;

-- 4️⃣ Renommer nouvelle table
ALTER TABLE production_data_new RENAME TO production_data;

-- 5️⃣ Recréer les index
CREATE INDEX IF NOT EXISTS idx_production_date ON production_data(production_date);
CREATE INDEX IF NOT EXISTS idx_production_hour ON production_data(hour);
CREATE INDEX IF NOT EXISTS idx_production_team ON production_data(team_number);
```

### Actions :

1. **Copier** tout le SQL ci-dessus (Ctrl+A, Ctrl+C)
2. **Coller** dans l'éditeur SQL du Dashboard
3. Cliquer sur **Execute Query**
4. Attendre confirmation ✅

### Vérification :

Exécuter cette requête pour vérifier :
```sql
PRAGMA table_info(production_data);
```

**Résultat attendu** : La colonne `operator_comment` ne doit PAS apparaître dans la liste.

---

## 📋 ÉTAPE 3: Exécuter MIGRATION 0030 (Nettoyer doublons)

### Copier ce SQL complet :

```sql
-- Migration 0030: Nettoyage doublons heures (format HH:00 vs HHh-HHh)
-- Date: 2025-12-11
-- Objectif: Supprimer lignes avec format HH:00 (garder uniquement HHh-HHh)

-- Supprimer TOUTES les lignes avec format HH:00 ou HH:MM
DELETE FROM production_data 
WHERE hour LIKE '%:%' 
  AND hour NOT LIKE '%h-%';
```

### Actions :

1. **Effacer** le contenu de l'éditeur SQL
2. **Copier** le SQL ci-dessus
3. **Coller** dans l'éditeur SQL
4. Cliquer sur **Execute Query**
5. Attendre confirmation ✅

### Vérification :

Exécuter ces requêtes :
```sql
-- Compter enregistrements
SELECT COUNT(*) as total FROM production_data;

-- Vérifier formats heures
SELECT DISTINCT hour FROM production_data ORDER BY hour;
```

**Résultats attendus** :
- Total : **~48 enregistrements** (au lieu de 97)
- Formats : Uniquement **05h-06h, 06h-07h, 07h-08h**, etc. (PAS de 05:00, 06:00)

---

## 📋 ÉTAPE 4: Vérification finale

### Test 1: Schéma de production_data

```sql
PRAGMA table_info(production_data);
```

**Vérifier** : 
- ❌ Aucune colonne `operator_comment`
- ✅ Colonnes : id, production_date, hour, team_number, quantity_produced, quantity_compliant, etc.

### Test 2: Comptage enregistrements

```sql
SELECT 
  COUNT(*) as total,
  COUNT(CASE WHEN hour LIKE '%:%' THEN 1 END) as format_ancien,
  COUNT(CASE WHEN hour LIKE '%h-%' THEN 1 END) as format_correct
FROM production_data;
```

**Résultat attendu** :
```
total: ~48
format_ancien: 0
format_correct: ~48
```

### Test 3: Commentaires D3

```sql
SELECT COUNT(*) as total_comments FROM comments_store;
```

**Résultat attendu** :
```
total_comments: 26
```

---

## 📊 RÉSULTATS FINAUX

### AVANT migrations :

| Métrique | Valeur |
|----------|--------|
| production_data | 97 enregistrements |
| operator_comment | ✅ EXISTE |
| Formats heures | HH:00 + HHh-HHh (mélangés) |
| Commentaires | D1 + D3 (mélangés) |

### APRÈS migrations :

| Métrique | Valeur |
|----------|--------|
| production_data | ~48 enregistrements |
| operator_comment | ❌ SUPPRIMÉE |
| Formats heures | HHh-HHh uniquement |
| Commentaires | D3 uniquement (comments_store) |

---

## 🎉 FINALISATION

Une fois les 2 migrations exécutées et vérifiées :

1. ✅ **Architecture D3 100% finalisée**
2. ✅ **Commentaires isolés dans comments_store**
3. ✅ **Aucun doublon dans production_data**
4. ✅ **Format d'heures unifié**

### Test final de l'application :

1. Ouvrir https://6050a65c.ch09.pages.dev
2. F12 → Console
3. Vérifier **aucune erreur 503**
4. Saisir quantité et commentaire
5. Vérifier sauvegarde correcte

---

## 🔄 ROLLBACK (si nécessaire)

Si problème après migrations :

1. Dashboard Cloudflare → **aic-760-production**
2. **Backups** (onglet)
3. Sélectionner backup avant migration
4. **Restore**

**Note** : Cloudflare crée des backups automatiques avant chaque migration.

---

## 📚 SUPPORT

**Fichiers SQL** :
- `migrations/0029_drop_operator_comment_column.sql`
- `migrations/0030_cleanup_duplicate_hours.sql`

**Documentation** :
- `MIGRATION_D3_FINALE.md` (détails techniques)
- `ARCHITECTURE_D3_OPERATIONNELLE.md` (architecture globale)

**URL Production** : https://6050a65c.ch09.pages.dev

---

**Bonne migration ! 🚀**
