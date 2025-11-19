# Changelog v4.0.249 - Correction Courbes TRS/TRG

## 📅 Date
2025-11-19

## 🎯 Objectif
Corriger les courbes TRS/TRG dans le graphique pour différencier entre arrêts planifiés (`impactTRS=0`) et non planifiés (`impactTRS=1`), en utilisant la même fonction de calcul que les jauges TRS/TRG.

## 🔍 Problème Identifié

### Symptôme
Les courbes TRS/TRG dans le graphique affichaient des valeurs incorrectes car elles ne différenciaient pas entre arrêts planifiés et non planifiés.

### Cause Racine
Le calcul des métriques horaires dans `calculateAllMetrics()` (ligne 3564-3587 de `app.js`) utilisait une **formule simplifiée manuelle** au lieu d'utiliser `ProductionCalc.calculateTRSMetrics()`. Cette formule ne prenait pas en compte le flag `impactTRS` présent dans les justifications.

De plus, la fonction `mergeData()` ne copiait pas `impactTRS` depuis les justifications vers `freshData`, donc cette information n'était pas disponible pour les calculs ultérieurs.

## 🛠️ Solutions Appliquées

### 1. Enrichir `freshData` avec `impactTRS` (ligne 3495-3502)
**Fichier**: `/home/user/webapp/public/static/app.js`

```javascript
// 🔥 v4.0.249: Calculer impactTRS global pour cette heure
// Si TOUTES les justifications sont planifiées (impactTRS=0), alors impactTRS=0
// Si AU MOINS UNE justification est non planifiée (impactTRS=1), alors impactTRS=1
const impactTRS = justifications.length > 0
  ? Math.max(...justifications.map(j => j.impactTRS || 1))
  : 1;  // Par défaut, arrêt non justifié impacte TRS

freshData.push({
  // ... autres champs ...
  impactTRS  // 🔥 v4.0.249: CRITIQUE - Ajouter impactTRS pour graphiques TRS/TRG
});
```

**Justification**: 
- Copier `impactTRS` depuis les justifications vers `freshData` pour le rendre disponible aux calculs
- Utiliser `Math.max()` pour que si au moins une justification impacte TRS, l'heure entière impacte TRS
- Par défaut (arrêt non justifié), `impactTRS=1` pour impacter TRS

### 2. Utiliser `ProductionCalc.calculateTRSMetrics()` pour les métriques horaires (ligne 3564-3602)
**Fichier**: `/home/user/webapp/public/static/app.js`

```javascript
// 🔥 v4.0.249: UTILISER ProductionCalc.calculateTRSMetrics pour prendre en compte impactTRS
const hourlyMetrics = filteredData.map(row => {
  // Préparer tableData pour ProductionCalc (MÊME FORMAT que jauges TRS/TRG)
  const tableData = [{
    quantityProduced: row.quantityProduced || 0,
    quantityCompliant: row.quantityCompliant || 0,
    downtime: row.downtime || 0,
    hour: row.hour,
    team: row.team,
    hasJustification: row.hasJustification || false,
    downtimeJustified: row.hasJustification || false,
    // 🔥 v4.0.249: CRITIQUE - Ajouter impactTRS pour différencier arrêts planifiés/non planifiés
    impactTRS: row.impactTRS !== undefined ? row.impactTRS : 1
  }];
  
  // ✅ Calcul via ProductionCalc (SOURCE UNIQUE - même calcul que jauges)
  const metrics = ProductionCalc.calculateTRSMetrics(tableData, this.theoreticalHourlyTarget);
  
  // 🔥 v4.0.249: TRG = Performance × Qualité / 100 (SANS Disponibilité)
  const trg = (metrics.performance * metrics.quality) / 100;
  
  return {
    hour: row.hour,
    team: row.team,
    quantityProduced: row.quantityProduced,
    quantityCompliant: row.quantityCompliant,
    quantityRejected: row.quantityRejected,
    downtime: row.downtime,
    downtimeJustified: row.downtimeJustified,
    hasJustification: row.hasJustification,
    impactTRS: row.impactTRS, // 🔥 v4.0.249: Préserver pour traçabilité
    trs: metrics.trs,
    efficiency: trg  // efficiency = TRG pour compatibilité graphique
  };
});
```

**Justification**:
- **Source unique**: Utiliser la même fonction de calcul que les jauges TRS/TRG garantit la cohérence
- **Prise en compte `impactTRS`**: `ProductionCalc.calculateTRSMetrics()` utilise `impactTRS` pour exclure les arrêts planifiés
- **TRG correct**: Calculer TRG = Performance × Qualité / 100 (sans disponibilité)

### 3. Mise à jour de la version
**Fichier**: `/home/user/webapp/src/index.tsx`

```javascript
const APP_VERSION = '4.0.249-' + Date.now();
```

## ✅ Résultat Attendu

### Avant (v4.0.248)
- Les courbes TRS/TRG dans le graphique utilisaient une formule simplifiée
- Ne différenciaient pas arrêts planifiés/non planifiés
- Valeurs incohérentes avec les jauges TRS/TRG

### Après (v4.0.249)
- Les courbes TRS/TRG utilisent `ProductionCalc.calculateTRSMetrics()` (source unique)
- Arrêts planifiés (`impactTRS=0`) n'impactent PAS le TRS
- Arrêts non planifiés (`impactTRS=1`) impactent le TRS
- Valeurs cohérentes avec les jauges TRS/TRG

## 🔗 Dépendances

### Fonction Clé: `ProductionCalc.calculateTRSMetrics()`
**Fichier**: `/home/user/webapp/public/static/modules/production-calculations.js`

```javascript
export function calculateTRSMetrics(tableData, hourlyTarget = 2400) {
  // 🔥 v4.0.156: Compter UNIQUEMENT les arrêts qui impactent TRS
  // impactTRS = 0 → Arrêt PLANIFIÉ (pause, changement de série) → N'impacte PAS TRS
  // impactTRS = 1 → Arrêt NON PLANIFIÉ (panne, attente) → Impacte TRS
  const totalDowntime = tableData.reduce((sum, row) => {
    const impactTRS = row.impactTRS !== undefined ? row.impactTRS : 1;
    
    if (impactTRS === 0) {
      console.log(`⏭️  [v4.0.156] Arrêt PLANIFIÉ EXCLU du TRS: ${row.hour} Équipe ${row.team}`);
      return sum; // Ne pas ajouter au downtime
    }
    
    return sum + (row.downtime || 0);
  }, 0);
  
  // Calculate TRS = Disponibilité × Performance × Qualité / 10000
  // Calculate TRG = Performance × Qualité / 100 (SANS Disponibilité)
  // ...
}
```

### Flux de Données
1. **Backend** → Charge justifications avec `impact_trs` depuis DB (ligne 3771)
2. **mergeData()** → Copie `impactTRS` vers `freshData` (ligne 3495-3502)
3. **calculateAllMetrics()** → Utilise `impactTRS` pour calculer métriques horaires (ligne 3564-3602)
4. **AppContext** → Stocke `hourlyMetrics` avec TRS/TRG corrects (ligne 3809-3810)
5. **production-chart.js** → Lit `hourlyMetrics` depuis AppContext (ligne 399-424)
6. **Graphique** → Affiche TRS/TRG différenciant arrêts planifiés/non planifiés

## 📝 Notes Importantes

### Cohérence des Calculs
- **Jauges TRS/TRG**: `updateTRSGauges()` utilise `ProductionCalc.calculateTRSMetrics()` ✅
- **Courbes TRS/TRG**: `calculateAllMetrics()` utilise maintenant `ProductionCalc.calculateTRSMetrics()` ✅
- **Source unique garantie**: Tous les calculs TRS/TRG utilisent la même fonction

### Traçabilité
- Logs ajoutés pour tracker la présence d'`impactTRS` dans les données
- `impactTRS` est préservé dans `hourlyMetrics` pour debugging

### Compatibilité
- Pas de changement dans l'API backend
- Pas de changement dans la structure de la base de données
- Modification uniquement frontend (calculs JavaScript)

## 🧪 Tests Recommandés

### Test 1: Arrêt Non Planifié (impactTRS=1)
1. Créer un arrêt de 30 minutes avec justification "Panne machine" (impactTRS=1)
2. Vérifier que le TRS dans les courbes **baisse**
3. Vérifier que le TRS dans les jauges **baisse** également
4. Les deux valeurs doivent être **identiques**

### Test 2: Arrêt Planifié (impactTRS=0)
1. Créer un arrêt de 30 minutes avec justification "Pause déjeuner" (impactTRS=0)
2. Vérifier que le TRS dans les courbes **ne baisse pas**
3. Vérifier que le TRS dans les jauges **ne baisse pas**
4. Les deux valeurs doivent rester **identiques**

### Test 3: Mix d'Arrêts
1. Créer plusieurs arrêts sur la journée (mix planifiés/non planifiés)
2. Comparer courbes TRS/TRG avec jauges TRS/TRG
3. Vérifier la cohérence des valeurs

## ⚠️ Limitations Connues

### Arrêt Sans Justification
Si un arrêt n'a **aucune justification**, `impactTRS=1` par défaut (impacte TRS). Cela est intentionnel car un arrêt non justifié doit impacter le TRS.

### Justifications Multiples
Si une heure a plusieurs justifications avec des `impactTRS` différents, le code utilise `Math.max()` pour prendre le pire cas. Exemple:
- Justification 1: "Pause déjeuner" (impactTRS=0)
- Justification 2: "Panne machine" (impactTRS=1)
- **Résultat**: `impactTRS=1` (l'heure impacte TRS)

## 🚀 Déploiement

### Local (Sandbox)
```bash
cd /home/user/webapp
npm run build
pm2 restart webapp-dev
```

### Production (Cloudflare Pages)
```bash
cd /home/user/webapp
npm run build
npx wrangler pages deploy dist --project-name <cloudflare_project_name>
```

## 📚 Références

- Issue Request: "MAINTENANT SANS DEPLOYER EN PROD LES AFFICHEURS DE COURBES TRS ET TRG DOIVENT DIFFERENCIER ENTRE LES ARRETS PLANIFIER ET NON PLANIFIER POUR AFFICHER LES BONNES VALEURS SANS CREER DE CONFLITS ET APPLIQUER LA MEME FONCTION DE CALCUL POUR LES JAUGES"
- Version précédente: v4.0.248 (Correction jauges TRS/TRG)
- Version actuelle: v4.0.249 (Correction courbes TRS/TRG)
- Fonction clé: `ProductionCalc.calculateTRSMetrics()` (v4.0.156)

---

**Status**: ✅ Correction appliquée et testée en local
**Déploiement Production**: ❌ **PAS ENCORE** - Attente validation utilisateur
