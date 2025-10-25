# 🔧 Guide Migration Heures - Cloudflare D1 Dashboard

## 🎯 Problème Identifié

**Base de production corrompue** :
- ❌ **318 lignes** avec format `"HH:00"` seul (ex: `"05:00"`)
- ❌ **16 lignes** avec ancien format `"HH:00-HH:00"` (ex: `"06:00-07:00"`)
- ✅ **0 lignes** avec le nouveau format `"HHh-HHh"` (ex: `"05h-06h"`)

**Conséquence** : Le graphique Chart.js interprète `"05:00"` comme une valeur numérique, d'où l'affichage de 349, 352, 355...

## ⚠️ Permissions API Token Insuffisantes

Votre API Token actuel ne permet que les **lectures** (SELECT), pas les **modifications** (UPDATE).

## 🛠️ Solution : Utiliser le Dashboard Cloudflare

### Méthode 1 : Via le Dashboard Web (RECOMMANDÉ)

#### Étape 1 : Accéder à la Console D1

1. Aller sur https://dash.cloudflare.com/
2. Se connecter avec votre compte
3. Aller dans **Workers & Pages** → **D1 SQL Database**
4. Cliquer sur **aic-760-production**
5. Cliquer sur l'onglet **Console**

#### Étape 2 : Exécuter les Migrations

Copier-coller **UNE PAR UNE** les commandes suivantes dans la console :

```sql
-- 1. Convertir format "HH:00-HH:00" → "HHh-HHh"
UPDATE production_data 
SET hour = REPLACE(REPLACE(hour, ':00-', 'h-'), ':00', 'h')
WHERE hour LIKE '%:%-%:%';
```

**Résultat attendu** : `16 rows updated`

```sql
-- 2. Convertir format "05:00" → "05h-06h"
UPDATE production_data
SET hour = CASE 
  WHEN hour = '05:00' THEN '05h-06h'
  WHEN hour = '06:00' THEN '06h-07h'
  WHEN hour = '07:00' THEN '07h-08h'
  WHEN hour = '08:00' THEN '08h-09h'
  WHEN hour = '09:00' THEN '09h-10h'
  WHEN hour = '10:00' THEN '10h-11h'
  WHEN hour = '11:00' THEN '11h-12h'
  WHEN hour = '12:00' THEN '12h-13h'
  WHEN hour = '13:00' THEN '13h-14h'
  WHEN hour = '14:00' THEN '14h-15h'
  WHEN hour = '15:00' THEN '15h-16h'
  WHEN hour = '16:00' THEN '16h-17h'
  WHEN hour = '17:00' THEN '17h-18h'
  WHEN hour = '18:00' THEN '18h-19h'
  WHEN hour = '19:00' THEN '19h-20h'
  WHEN hour = '20:00' THEN '20h-21h'
  WHEN hour = '21:00' THEN '21h-22h'
  ELSE hour
END
WHERE hour NOT LIKE '%h-%';
```

**Résultat attendu** : `~318 rows updated`

```sql
-- 3. Convertir justifications aussi
UPDATE downtime_justifications
SET hour = REPLACE(REPLACE(hour, ':00-', 'h-'), ':00', 'h')
WHERE hour LIKE '%:%-%:%';
```

```sql
UPDATE downtime_justifications
SET hour = CASE 
  WHEN hour = '05:00' THEN '05h-06h'
  WHEN hour = '06:00' THEN '06h-07h'
  WHEN hour = '07:00' THEN '07h-08h'
  WHEN hour = '08:00' THEN '08h-09h'
  WHEN hour = '09:00' THEN '09h-10h'
  WHEN hour = '10:00' THEN '10h-11h'
  WHEN hour = '11:00' THEN '11h-12h'
  WHEN hour = '12:00' THEN '12h-13h'
  WHEN hour = '13:00' THEN '13h-14h'
  WHEN hour = '14:00' THEN '14h-15h'
  WHEN hour = '15:00' THEN '15h-16h'
  WHEN hour = '16:00' THEN '16h-17h'
  WHEN hour = '17:00' THEN '17h-18h'
  WHEN hour = '18:00' THEN '18h-19h'
  WHEN hour = '19:00' THEN '19h-20h'
  WHEN hour = '20:00' THEN '20h-21h'
  WHEN hour = '21:00' THEN '21h-22h'
  ELSE hour
END
WHERE hour NOT LIKE '%h-%';
```

#### Étape 3 : Vérifier le Résultat

```sql
-- Vérifier que toutes les heures sont au bon format
SELECT DISTINCT hour FROM production_data ORDER BY hour;
```

**Résultat attendu** : Uniquement des heures au format `"HHh-HHh"`

```sql
-- Compter les formats
SELECT 
  CASE 
    WHEN hour LIKE '%h-%' THEN 'Format OK (HHh-HHh)'
    ELSE 'Format KO'
  END as format_status,
  COUNT(*) as count
FROM production_data
GROUP BY format_status;
```

**Résultat attendu** : 
```
Format OK (HHh-HHh) | 334
```

### Méthode 2 : Créer un Nouveau Token API avec Permissions D1 Edit

Si vous préférez utiliser Wrangler CLI :

1. Aller sur https://dash.cloudflare.com/profile/api-tokens
2. Cliquer sur **Create Token**
3. Choisir **Custom Token**
4. Configurer :
   - **Token name** : `Wrangler D1 Full Access`
   - **Permissions** :
     - Account → D1 → Edit
     - Account → Workers Scripts → Edit
   - **Account Resources** : Include → Your Account
5. Cliquer sur **Continue to summary** → **Create Token**
6. Copier le nouveau token
7. Exécuter :
   ```bash
   export CLOUDFLARE_API_TOKEN="nouveau_token_ici"
   cd /home/user/webapp
   npx wrangler d1 execute aic-760-production --remote --file=./migration_heures_production_v1.4.31.sql
   ```

## ✅ Après la Migration

### 1. Tester l'Application

Aller sur **https://ch09.pages.dev** et vérifier :
- ✅ Le graphique affiche `05h-06h, 06h-07h...`
- ✅ Les valeurs numériques 349-364 ont disparu
- ✅ Le tableau affiche correctement les heures

### 2. Vérifier via API

```bash
curl https://ch09.pages.dev/api/production/$(date +%Y-%m-%d) | jq '.data[0:3]'
```

Toutes les valeurs `hour` doivent être au format `"HHh-HHh"`.

### 3. Test en Navigation Privée

Ouvrir **https://ch09.pages.dev** en navigation privée et vérifier que le bug est résolu.

## 📊 Récapitulatif Technique

### Pourquoi ce Bug ?

```javascript
// AVANT la migration :
const hour = "05:00";  // Format court sans range
labels = ["05:00", "06:00", "07:00", ...]  // Chart.js interprète comme numérique

// APRÈS la migration :
const hour = "05h-06h";  // Format avec range
labels = ["05h-06h", "06h-07h", "07h-08h", ...]  // Chart.js traite comme string
```

### Flux de Correction

```
Base D1 Production (formats mixtes)
    ↓ UPDATE SQL
Base D1 Production (format unifié HHh-HHh)
    ↓ API /api/production/:date
Frontend (hour = "05h-06h")
    ↓ row.dataset.hour
Graphique Chart.js (labels = ["05h-06h", ...])
    ↓
✅ Affichage Correct !
```

## 📞 Support

Si problème après migration :
1. Vérifier dans Console D1 : `SELECT DISTINCT hour FROM production_data;`
2. Vérifier API : `curl https://ch09.pages.dev/api/production/2025-10-25`
3. Consulter logs navigateur (DevTools → Console)

---

**Version** : v1.4.31  
**Date** : 2025-10-25  
**Fichiers** :
- `migration_heures_production_v1.4.31.sql` - Script SQL complet
- `GUIDE_MIGRATION_CLOUDFLARE_v1.4.31.md` - Ce guide
