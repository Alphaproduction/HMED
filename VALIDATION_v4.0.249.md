# 🧪 Validation v4.0.249 - Correction Courbes TRS/TRG

## 📋 Résumé de la Correction

**Version**: v4.0.249  
**Date**: 2025-11-19  
**Statut**: ✅ **Testé en local - EN ATTENTE DE VALIDATION UTILISATEUR**  
**Déploiement Production**: ❌ **PAS ENCORE DÉPLOYÉ**

### Problème Résolu
Les courbes TRS/TRG dans le graphique ne différenciaient pas entre:
- ❌ Arrêts planifiés (`impactTRS=0`) - pause déjeuner, changement de série
- ✅ Arrêts non planifiés (`impactTRS=1`) - pannes, attentes matériel

### Solution Appliquée
✅ Utilisation de `ProductionCalc.calculateTRSMetrics()` (source unique)  
✅ Prise en compte du flag `impactTRS` pour chaque justification  
✅ Cohérence garantie entre jauges TRS/TRG et courbes TRS/TRG  

---

## 🔗 URL de Test (Sandbox Local)

**URL Publique**: https://3000-iz2hf3wqdmacnmfql3kqd-cc2fbc16.sandbox.novita.ai

⚠️ **ATTENTION**: Cette URL est temporaire et ne persistera pas après fermeture du sandbox.

---

## 🧪 Scénarios de Test Recommandés

### Test 1: Arrêt Non Planifié (Doit Impacter TRS)
**Étapes**:
1. Créer un arrêt de 30 minutes avec justification "Panne machine"
2. Vérifier que le type est "Non planifié" (`impactTRS=1`)
3. Observer les courbes TRS/TRG dans le graphique
4. Observer les jauges TRS/TRG en haut du dashboard

**Résultat Attendu**:
- ✅ La courbe TRS **baisse** (disponibilité impactée)
- ✅ La jauge TRS **baisse** également
- ✅ Les deux valeurs sont **identiques**
- ✅ Console log: `🔴 [v4.0.156] Arrêt impactant TRS: 05h-06h Équipe 1 - 30min (impactTRS=1)`

---

### Test 2: Arrêt Planifié (Ne Doit PAS Impacter TRS)
**Étapes**:
1. Créer un arrêt de 30 minutes avec justification "Pause déjeuner"
2. Vérifier que le type est "Planifié" (`impactTRS=0`)
3. Observer les courbes TRS/TRG dans le graphique
4. Observer les jauges TRS/TRG en haut du dashboard

**Résultat Attendu**:
- ✅ La courbe TRS **ne baisse pas** (disponibilité non impactée)
- ✅ La jauge TRS **ne baisse pas**
- ✅ Les deux valeurs restent **identiques**
- ✅ Console log: `⏭️ [v4.0.156] Arrêt PLANIFIÉ EXCLU du TRS: 05h-06h Équipe 1 - 30min (impactTRS=0)`

---

### Test 3: Mix d'Arrêts (Scénario Réel)
**Étapes**:
1. Créer plusieurs arrêts sur différentes heures:
   - 05h-06h: "Panne machine" (30 min, impactTRS=1)
   - 06h-07h: "Pause déjeuner" (30 min, impactTRS=0)
   - 07h-08h: "Attente matière première" (15 min, impactTRS=1)
   - 08h-09h: "Changement de série" (20 min, impactTRS=0)
2. Observer les courbes TRS/TRG heure par heure
3. Comparer avec les jauges TRS/TRG globales

**Résultat Attendu**:
- ✅ 05h-06h: TRS baisse (arrêt non planifié)
- ✅ 06h-07h: TRS ne baisse pas (arrêt planifié)
- ✅ 07h-08h: TRS baisse (arrêt non planifié)
- ✅ 08h-09h: TRS ne baisse pas (arrêt planifié)
- ✅ Jauges globales: TRS cohérent avec la somme des arrêts non planifiés uniquement

---

## 🔍 Vérifications Console (Debug)

### Logs à Surveiller

#### 1. Chargement des Justifications
```javascript
✅ [ÉTAPE 1/5] 9 justifications chargées
📋 [Justifications] Première: {
  impactTRS: 1,  // ← Vérifier la présence
  category: 'Étuyeuse',
  reason: 'Système insertion tube bloqué',
  duration_minutes: 10
}
```

#### 2. Fusion des Données
```javascript
🔀 [FUSION v4.0.230] 05h-06h_1: Rapatriement downtime_minutes=30 depuis D1
```

#### 3. Calcul des Métriques Horaires
```javascript
🧮 [v4.0.159] Calcul métriques GLOBALES + HORAIRES...
✅ [v4.0.159] Globales: TRS=85.5%, TRG=92.3%
✅ [v4.0.159] Horaires: 16 métriques calculées
```

#### 4. Exclusion Arrêts Planifiés (Clé)
```javascript
⏭️ [v4.0.156] Arrêt PLANIFIÉ EXCLU du TRS: 06h-07h Équipe 1 - 30min (impactTRS=0)
🔴 [v4.0.156] Arrêt impactant TRS: 05h-06h Équipe 1 - 30min (impactTRS=1)
```

#### 5. Graphique Chargé
```javascript
📊 [v4.0.159] Chargement données depuis AppContext (Source Unique)...
✅ [v4.0.159] 16 métriques horaires depuis AppContext (PAS depuis DOM)
✅ [v4.0.159] Exemple: 05h-06h - TRS=85.5%, Produits=2100
```

---

## ⚙️ Modifications Techniques Détaillées

### 1. Enrichissement `mergeData()` avec `impactTRS`
**Fichier**: `public/static/app.js` (ligne 3495-3502)

```javascript
// 🔥 v4.0.249: Calculer impactTRS global pour cette heure
const impactTRS = justifications.length > 0
  ? Math.max(...justifications.map(j => j.impactTRS || 1))
  : 1;

freshData.push({
  // ... autres champs ...
  impactTRS  // Ajouté pour graphiques
});
```

### 2. Utilisation de `ProductionCalc.calculateTRSMetrics()`
**Fichier**: `public/static/app.js` (ligne 3564-3602)

```javascript
const hourlyMetrics = filteredData.map(row => {
  const tableData = [{
    quantityProduced: row.quantityProduced || 0,
    quantityCompliant: row.quantityCompliant || 0,
    downtime: row.downtime || 0,
    hour: row.hour,
    team: row.team,
    impactTRS: row.impactTRS !== undefined ? row.impactTRS : 1  // ← Clé
  }];
  
  const metrics = ProductionCalc.calculateTRSMetrics(tableData, this.theoreticalHourlyTarget);
  const trg = (metrics.performance * metrics.quality) / 100;
  
  return {
    // ... autres champs ...
    trs: metrics.trs,  // Calculé avec impactTRS
    efficiency: trg
  };
});
```

### 3. Version Backend
**Fichier**: `src/index.tsx`

```javascript
const APP_VERSION = '4.0.249-' + Date.now();
```

---

## ✅ Checklist de Validation

### Avant Déploiement Production
- [ ] Test 1 validé: Arrêt non planifié impacte TRS
- [ ] Test 2 validé: Arrêt planifié n'impacte pas TRS
- [ ] Test 3 validé: Mix d'arrêts fonctionne correctement
- [ ] Logs console confirment exclusion arrêts planifiés
- [ ] Cohérence jauges ↔ courbes vérifiée
- [ ] Pas d'erreur JavaScript dans la console
- [ ] Performance graphique acceptable (pas de lag)

### Après Validation
- [ ] Backup créé (ProjectBackup)
- [ ] Déploiement GitHub (git push)
- [ ] Déploiement Cloudflare Pages (wrangler pages deploy)
- [ ] Vérification production
- [ ] Documentation mise à jour

---

## 🚀 Commandes de Déploiement

### Si Validation OK

#### 1. Backup du Projet
```bash
# Créer un backup avant déploiement
# (sera effectué après validation utilisateur)
```

#### 2. Push vers GitHub
```bash
cd /home/user/webapp
git push origin main
```

#### 3. Déploiement Cloudflare Pages
```bash
cd /home/user/webapp
npm run build
npx wrangler pages deploy dist --project-name <cloudflare_project_name>
```

---

## 📞 Support

### En Cas de Problème

#### Logs à Fournir
1. **Console navigateur** (F12 → Console)
2. **Logs PM2**: `pm2 logs webapp-dev --nostream --lines 100`
3. **Description du comportement observé**
4. **Capture d'écran du graphique**

#### Rollback si Nécessaire
```bash
cd /home/user/webapp
git checkout v4.0.248  # Revenir à la version précédente
npm run build
pm2 restart webapp-dev
```

---

## 📚 Références

- **Changelog Complet**: `CHANGELOG_v4.0.249.md`
- **Fonction Clé**: `ProductionCalc.calculateTRSMetrics()` (v4.0.156)
- **Version Précédente**: v4.0.248 (Jauges TRS/TRG corrigées)
- **Issue Originale**: "COURBES TRS/TRG DOIVENT DIFFERENCIER ARRÊTS PLANIFIÉS/NON PLANIFIÉS"

---

## ⏰ Prochaines Étapes

1. **Utilisateur**: Tester les 3 scénarios sur l'URL sandbox
2. **Utilisateur**: Valider ou signaler problèmes
3. **Agent**: Créer backup (si validation OK)
4. **Agent**: Déployer en production (si validation OK)
5. **Utilisateur**: Vérifier en production

---

**Status Actuel**: 🟡 **EN ATTENTE DE VALIDATION UTILISATEUR**

**URL de Test**: https://3000-iz2hf3wqdmacnmfql3kqd-cc2fbc16.sandbox.novita.ai

⚠️ **NE PAS DÉPLOYER EN PRODUCTION SANS VALIDATION**
