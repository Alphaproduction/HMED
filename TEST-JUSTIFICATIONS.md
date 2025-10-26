# 🧪 GUIDE DE TEST - Correction Justifications d'Arrêts

## ✅ Corrections Appliquées

### 1. **Route POST /api/downtime-justifications**
- ❌ **Avant** : Utilisait une boucle `for...of` (multiples requêtes SQL)
- ✅ **Après** : Utilise `DB.batch()` (transaction atomique unique)
- ✅ **Logs améliorés** : Version v1.4.23 avec logs détaillés

### 2. **Route GET /api/downtime-justifications/:date**
- ❌ **Avant** : Utilisait `session` (non disponible hors middleware)
- ✅ **Après** : Utilise `DB` directement
- ✅ **Retour cohérent** : `{ success: true, justifications: [...] }`

---

## 🧪 Test Manuel dans le Navigateur

### Étape 1 : Ouvrir l'URL
```
https://3000-i9ggc5azoimiwj7l7kajo-dfc00ec5.sandbox.novita.ai
```

### Étape 2 : Ouvrir la Console (F12)
Vérifiez les logs suivants au chargement :

```javascript
✅ [v1.4.23] Chargement justifications pour date 2025-01-26 (toutes équipes)
✅ [v1.4.23] X justifications chargées depuis DB pour date 2025-01-26
```

### Étape 3 : Saisir des Données de Production
1. Cliquez sur une ligne du tableau (ex: 06h Équipe 1)
2. Saisissez une **Quantité Produite** (ex: 1800)
3. Saisissez une **Quantité Conforme** (ex: 1750)

**Résultat attendu** : Le temps d'arrêt calculé (ex: 25 min) apparaît automatiquement.

### Étape 4 : Justifier l'Arrêt
1. Cliquez sur le bouton **"Justifier Arrêt"** (icône 🔧)
2. Dans la modale, cliquez sur **"+ Ajouter Cause"**
3. Remplissez :
   - **Équipement** : "Presse hydraulique"
   - **Cause** : "Fuite d'huile"
   - **Durée** : 15 min
   - **Priorité** : Haute
4. Ajoutez une 2e cause :
   - **Équipement** : "Convoyeur"
   - **Cause** : "Bourrage"
   - **Durée** : 10 min
   - **Priorité** : Moyenne
5. Cliquez sur **"Enregistrer les Justifications"**

**Logs attendus dans la console** :
```javascript
📥 [v1.4.23] Backend reçoit POST: 06h_T1, 2 justification(s)
🗑️ [v1.4.23] Anciennes justifications supprimées pour 06h_T1
💾 [v1.4.23] Préparation sauvegarde: Presse hydraulique - Fuite d'huile (15min)
💾 [v1.4.23] Préparation sauvegarde: Convoyeur - Bourrage (10min)
✅ [v1.4.23] 2 justification(s) sauvegardée(s) en DB pour 06h_T1
```

### Étape 5 : Recharger la Page (F5)
Après rechargement, **vérifiez** :

1. **Console** : Les justifications doivent être chargées
   ```javascript
   ✅ [v1.4.23] 2 justifications chargées depuis DB pour date 2025-01-26
   ```

2. **Tableau** : La cellule "Arrêts" doit afficher :
   - Badge orange "🟠 Justifié" (au lieu de "Justifier Arrêt")
   - Au clic, la modale doit afficher les 2 causes sauvegardées

3. **Persistance** : Les données doivent être identiques à celles saisies

---

## 🐛 Si le Problème Persiste

### Symptôme 1 : "✅ 0 justifications chargées"
**Diagnostic** : Les données ne sont pas sauvegardées en DB.

**Actions** :
1. Vérifiez les logs POST dans la console (recherchez "v1.4.23")
2. Si vous voyez "💾 Préparation sauvegarde" mais pas "✅ X justifications sauvegardées", la requête `DB.batch()` échoue
3. Vérifiez le log d'erreur après "❌ [POST /api/downtime-justifications] Erreur"

### Symptôme 2 : "❌ D1 Database binding not available"
**Diagnostic** : La base de données D1 n'est pas accessible.

**Actions** :
1. Vérifiez `wrangler.jsonc` : `"binding": "DB"` doit correspondre
2. Redémarrez avec : `pm2 restart tableau-production`
3. Vérifiez que PM2 utilise bien `--d1=aic-760-production --local`

### Symptôme 3 : Modale vide au rechargement
**Diagnostic** : Le frontend ne récupère pas les données de l'API.

**Actions** :
1. Ouvrez l'onglet **Network** (F12 → Network)
2. Rechargez la page (F5)
3. Cherchez la requête `GET /api/downtime-justifications/YYYY-MM-DD`
4. Vérifiez la réponse JSON :
   ```json
   {
     "success": true,
     "justifications": [
       {
         "id": 1,
         "production_date": "2025-01-26",
         "hour": "06h",
         "team_number": 1,
         "category": "Presse hydraulique",
         "reason": "Fuite d'huile",
         "duration_minutes": 15,
         "priority": "high"
       }
     ]
   }
   ```

---

## 📊 Vérification Base de Données (Avancé)

Si vous avez accès au terminal :

```bash
# Vérifier le contenu de la table
cd /home/user/webapp
npx wrangler d1 execute aic-760-production --local --command="SELECT * FROM downtime_justifications LIMIT 10"
```

**Résultat attendu** : Affiche les justifications enregistrées.

---

## 📝 Checklist Finale

- [ ] POST `/api/downtime-justifications` retourne `{"success":true,"inserted":2}`
- [ ] Les logs montrent "✅ [v1.4.23] 2 justifications sauvegardées en DB"
- [ ] GET `/api/downtime-justifications/:date` retourne les données sauvegardées
- [ ] Après F5, les justifications sont toujours présentes dans la modale
- [ ] Le badge "🟠 Justifié" apparaît sur les lignes avec justifications

---

## 🚀 URL de Test

**Sandbox Dev** : https://3000-i9ggc5azoimiwj7l7kajo-dfc00ec5.sandbox.novita.ai

**Dernière Build** : 2025-01-26 (165.37 kB)

**Version Backend** : v1.4.23 (correction batch D1)
