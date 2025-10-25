# 🎯 SOLUTION Bug 349-364 - Graphique Production

## 📊 Problème Identifié

**Symptôme confirmé** : Le graphique de production affiche `349, 352, 355, 358, 361, 364` sur l'axe X au lieu de `05h-06h, 06h-07h...`

**Cause racine** : La base de données **D1 en PRODUCTION** (en ligne) contient des lignes avec des valeurs `hour` numériques au lieu de strings formatées.

## 🔍 Analyse Technique

### Flux de Données
```
D1 Production (Cloudflare)
    ↓
API Backend (/api/production/:date)
    ↓
Frontend (app.js → createTableRow)
    ↓
row.dataset.hour = data.hour  ← Si data.hour est numérique, le bug apparaît
    ↓
Graphique (production-chart.js → loadDataFromTable)
    ↓
const hour = row.dataset.hour  ← Récupère la valeur numérique
    ↓
labels = data.map(d => d.hour)  ← Utilise les valeurs numériques comme labels
```

### Pourquoi 349-364 ?

Ces nombres sont probablement des **IDs de lignes anciennes** de la base de données qui ont été insérés avec des valeurs `hour` incorrectes lors d'anciennes migrations ou bugs.

- **349 à 364** = 16 valeurs consécutives
- **16 heures** = 9 heures Équipe 1 + 8 heures Équipe 2 (avec pauses exclues)

## ✅ Solution en 2 Étapes

### Étape 1 : Nettoyer la Base de Production

**Fichier SQL créé** : `nettoyage_production_heures_v1.4.31.sql`

**Commande à exécuter** :
```bash
# Se connecter à la base de production
npx wrangler d1 execute aic-760-production --file=./nettoyage_production_heures_v1.4.31.sql

# Vérifier le résultat
npx wrangler d1 execute aic-760-production --command="SELECT hour, COUNT(*) as count FROM production_data GROUP BY hour ORDER BY hour"
```

**Ce que fait le script** :
1. Supprime toutes les lignes où `hour` ne contient pas `'h-'`
2. Supprime les justifications associées
3. Affiche un diagnostic final

### Étape 2 : Vérifier les Migrations

Vérifier que TOUTES les migrations ont été appliquées en production :

```bash
# Lister les migrations appliquées
npx wrangler d1 migrations list aic-760-production

# Si manquantes, appliquer
npx wrangler d1 migrations apply aic-760-production
```

## 🧪 Test de Validation

### Après le nettoyage :

1. **Recharger l'application en production** : https://ch09.pages.dev

2. **Vérifier le graphique** :
   - L'axe X doit afficher : `05h-06h, 06h-07h, 07h-08h...`
   - Les valeurs numériques 349-364 doivent avoir disparu

3. **Vérifier l'API** :
```bash
curl https://ch09.pages.dev/api/production/$(date +%Y-%m-%d) | jq '.data[] | {hour, team_number, quantity_produced}'
```

Toutes les valeurs `hour` doivent être au format `"HHh-HHh"`.

## 🔒 Prévention Future

### 1. Validation Backend

Ajouter une validation dans l'API pour refuser les `hour` mal formatées :

```typescript
// Dans src/index.tsx, route POST /api/production/ensure
const hourRegex = /^\d{2}h-\d{2}h$/;
if (!hourRegex.test(hour)) {
  return c.json({ 
    success: false, 
    error: 'Format d\'heure invalide. Attendu: HHh-HHh' 
  }, 400);
}
```

### 2. Migration de Données

Si des anciennes données existent avec l'ancien format `HH:00-HH:00`, créer une migration :

```sql
-- Migration: Convertir ancien format vers nouveau format
UPDATE production_data 
SET hour = REPLACE(REPLACE(hour, ':00-', 'h-'), ':00', 'h')
WHERE hour LIKE '%:%';
```

### 3. Tests Automatisés

Ajouter un test pour vérifier le format des heures :

```javascript
// Test dans public/static/debug-hours.js
function validateHourFormat(hour) {
  const regex = /^\d{2}h-\d{2}h$/;
  if (!regex.test(hour)) {
    console.error(`❌ Format d'heure invalide: "${hour}"`);
    return false;
  }
  return true;
}
```

## 📋 Checklist de Résolution

- [ ] Exécuter `nettoyage_production_heures_v1.4.31.sql` sur la base de production
- [ ] Vérifier que toutes les migrations sont appliquées
- [ ] Tester le graphique sur https://ch09.pages.dev
- [ ] Vérifier l'API retourne uniquement des heures formatées `HHh-HHh`
- [ ] Confirmer que les valeurs 349-364 ont disparu
- [ ] (Optionnel) Ajouter validation backend pour prévenir futures corruptions

## 🚀 Exécution Immédiate

**Commande à exécuter maintenant** :

```bash
cd /home/user/webapp

# Nettoyer la base de production
npx wrangler d1 execute aic-760-production --file=./nettoyage_production_heures_v1.4.31.sql

# Vérifier les résultats
npx wrangler d1 execute aic-760-production --command="SELECT hour, production_date, team_number FROM production_data ORDER BY production_date DESC, hour LIMIT 20"
```

## 📞 Support

Si le problème persiste après nettoyage :
1. Vérifier les logs du navigateur (DevTools → Console)
2. Vérifier les logs de l'API Cloudflare (Dashboard → Workers & Pages → ch09 → Logs)
3. Exporter un échantillon de données : 
   ```bash
   npx wrangler d1 execute aic-760-production --command="SELECT * FROM production_data LIMIT 5" --json
   ```

---

**Version** : v1.4.31  
**Date** : 2025-10-25  
**Fichier SQL** : `nettoyage_production_heures_v1.4.31.sql`
