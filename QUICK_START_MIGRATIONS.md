# ⚡ QUICK START - Migrations D3 (2 minutes)

## 🎯 Accès Dashboard

https://dash.cloudflare.com → **Workers & Pages** → **D1** → **aic-760-production** → **Console**

---

## 1️⃣ MIGRATION 0029 (Supprimer operator_comment)

**Copier/Coller dans Console SQL** :

```sql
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

DROP TABLE production_data;
ALTER TABLE production_data_new RENAME TO production_data;

CREATE INDEX IF NOT EXISTS idx_production_date ON production_data(production_date);
CREATE INDEX IF NOT EXISTS idx_production_hour ON production_data(hour);
CREATE INDEX IF NOT EXISTS idx_production_team ON production_data(team_number);
```

Cliquer **Execute Query** → Attendre ✅

---

## 2️⃣ MIGRATION 0030 (Nettoyer doublons)

**Copier/Coller dans Console SQL** :

```sql
DELETE FROM production_data 
WHERE hour LIKE '%:%' 
  AND hour NOT LIKE '%h-%';
```

Cliquer **Execute Query** → Attendre ✅

---

## ✅ Vérification rapide

```sql
-- Doit retourner ~48 (pas 97)
SELECT COUNT(*) FROM production_data;

-- Ne doit PAS montrer operator_comment
PRAGMA table_info(production_data);
```

---

## 🎉 TERMINÉ !

- ✅ operator_comment supprimée
- ✅ Doublons nettoyés
- ✅ Architecture D3 finalisée

**Test** : https://6050a65c.ch09.pages.dev (plus d'erreurs 503)

---

**Guide complet** : `GUIDE_EXECUTION_MIGRATIONS.md`
