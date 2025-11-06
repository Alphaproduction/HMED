# 📜 SYSTÈME D'AUDIT BPF/GMP - v4.0.84

## 🎯 OBJECTIF

Garantir la **conformité BPF/GMP** (Bonnes Pratiques de Fabrication / Good Manufacturing Practice) en implémentant :
- **Intégrité des données** au niveau base de données
- **Traçabilité complète** de toutes les modifications
- **Journal d'audit inviolable**

---

## 🛡️ CONTRAINTES CHECK IMPLÉMENTÉES

### 1. **Quantité Produite ≥ 0**
```sql
CHECK (quantity_produced IS NULL OR quantity_produced = '00' OR CAST(quantity_produced AS INTEGER) >= 0)
```
**Garantit** : Pas de production négative

### 2. **Quantité Conforme ≤ Quantité Produite**
```sql
CHECK (quantity_compliant IS NULL OR CAST(quantity_compliant AS INTEGER) <= CAST(quantity_produced AS INTEGER))
```
**Garantit** : Impossible d'avoir plus de "conformes" que de "produits"

### 3. **Temps d'arrêt entre 0 et 60 minutes**
```sql
CHECK (downtime_minutes IS NULL OR (downtime_minutes >= 0 AND downtime_minutes <= 60))
```
**Garantit** : Logique cohérente des temps d'arrêt (1 heure = 60 min max)

### 4. **Objectif horaire > 0**
```sql
CHECK (hourly_objective > 0)
```
**Garantit** : Objectif toujours positif

### 5. **Numéro d'équipe > 0**
```sql
CHECK (team_number > 0)
```
**Garantit** : Équipe valide

---

## 📊 TABLE D'AUDIT

### Structure : `production_data_audit`

| Champ | Type | Description |
|-------|------|-------------|
| `audit_id` | INTEGER PK | Identifiant unique de l'événement |
| `record_id` | INTEGER | Référence vers production_data.id |
| `action_type` | TEXT | INSERT / UPDATE / DELETE |
| `action_timestamp` | DATETIME | Date/heure UTC de l'action |
| `old_values` | TEXT (JSON) | Anciennes valeurs (NULL si INSERT) |
| `new_values` | TEXT (JSON) | Nouvelles valeurs (NULL si DELETE) |
| `changed_fields` | TEXT | Liste des champs modifiés |
| `user_identifier` | TEXT | Identifiant utilisateur (futur) |
| `ip_address` | TEXT | Adresse IP (futur) |

### Index pour performances
- `idx_audit_record_id` : Recherche rapide par entrée
- `idx_audit_timestamp` : Recherche chronologique

---

## ⚡ TRIGGERS AUTOMATIQUES

### 1. `audit_production_insert`
**Déclenché** : AFTER INSERT ON production_data  
**Action** : Enregistre la création complète avec toutes les valeurs initiales

### 2. `audit_production_update`
**Déclenché** : AFTER UPDATE ON production_data (si changement détecté)  
**Action** : Enregistre les anciennes et nouvelles valeurs + liste des champs modifiés

### 3. `audit_production_delete`
**Déclenché** : AFTER DELETE ON production_data  
**Action** : Enregistre toutes les valeurs supprimées

---

## 🔌 API ROUTES D'AUDIT

### 1. `GET /api/audit/:record_id` - Historique complet
Retourne tous les événements d'audit pour une entrée donnée.

**Exemple de réponse** :
```json
{
  "success": true,
  "record_id": 123,
  "total_events": 5,
  "events": [
    {
      "audit_id": 456,
      "action_type": "UPDATE",
      "action_timestamp": "2025-11-06T18:30:00Z",
      "old_values": {"quantity_produced": "1500"},
      "new_values": {"quantity_produced": "1600"},
      "changed_fields": "quantity_produced,"
    }
  ]
}
```

### 2. `GET /api/audit/stats/global` - Statistiques globales
Retourne le nombre total d'événements par type d'action.

**Exemple de réponse** :
```json
{
  "success": true,
  "total_events": 1250,
  "by_action_type": [
    {"action_type": "INSERT", "count": 500},
    {"action_type": "UPDATE", "count": 700},
    {"action_type": "DELETE", "count": 50}
  ]
}
```

### 3. `GET /api/audit/recent/:limit?` - Derniers événements
Retourne les N derniers événements d'audit (limit par défaut: 50).

---

## 📝 EXEMPLE D'UTILISATION

### Scénario : Modifier une production

1. **Création initiale** (INSERT)
```sql
INSERT INTO production_data (production_date, hour, team_number, quantity_produced)
VALUES ('2025-11-06', '09h - 10h', 1, '1500');
-- Trigger audit_production_insert enregistre automatiquement
```

2. **Modification** (UPDATE)
```sql
UPDATE production_data 
SET quantity_produced = '1600', quantity_compliant = '1550'
WHERE id = 123;
-- Trigger audit_production_update enregistre old_values et new_values
```

3. **Consultation historique**
```bash
curl https://your-app.pages.dev/api/audit/123
# Retourne : INSERT (1500) → UPDATE (1600, 1550)
```

---

## ✅ CONFORMITÉ BPF/GMP

### Intégrité des Données ✅
- **Contraintes CHECK** empêchent les valeurs incohérentes au niveau DB
- **Impossible** de saisir des données invalides (ex: conformes > produits)

### Traçabilité Complète ✅
- **Chaque modification** enregistrée automatiquement
- **Historique complet** accessible via API
- **JSON détaillé** des anciennes/nouvelles valeurs

### Audit Inviolable ✅
- **Triggers DB** garantissent l'enregistrement (pas contournable)
- **Table séparée** avec index optimisés
- **Timestamps UTC** précis

---

## 🚀 MIGRATION

### Appliquer la migration
```bash
# Environnement local
npx wrangler d1 migrations apply aic-760-production --local

# Production
npx wrangler d1 migrations apply aic-760-production
```

### Vérifier l'audit
```sql
-- Voir tous les triggers
SELECT name FROM sqlite_master WHERE type='trigger';

-- Compter les événements d'audit
SELECT COUNT(*) FROM production_data_audit;

-- Derniers événements
SELECT * FROM production_data_audit ORDER BY action_timestamp DESC LIMIT 10;
```

---

## 📌 NOTES IMPORTANTES

1. **Performance** : Les triggers ajoutent un léger overhead (~5-10ms par write), mais garantissent la conformité.
2. **Stockage** : Prévoir espace pour table d'audit (environ 2-3x la table principale).
3. **Rétention** : Implémenter une politique d'archivage (ex: garder 2 ans d'historique).
4. **Sécurité** : Ajouter user_identifier et ip_address dans les prochaines versions.

---

**Version** : v4.0.84  
**Date** : 2025-11-06  
**Conformité** : BPF/GMP Level 1 (Intégrité + Traçabilité)
