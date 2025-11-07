# ⚡ Validation Rapide v4.0.116 - 5 Minutes

**Version** : v4.0.116  
**Durée** : 5 minutes  
**Objectif** : Valider rapidement le fix justification

---

## 🎯 Test Express (5 min)

### Étape 1 : Préparation (30 secondes)

1. Ouvrir l'application : https://3000-ierprbfq6qeygjyoxqgpf-de59bda9.sandbox.novita.ai
2. Ouvrir DevTools (F12) → Console
3. Vider localStorage (optionnel) : `localStorage.clear()`

### Étape 2 : Saisie + Justification (1 min)

1. **Saisir** `2100` pièces produites dans n'importe quel créneau
2. **Attendre 10 secondes** (queue sauvegarde)
3. **Cliquer** sur l'icône arrêt (horloge ⏱️) du même créneau
4. **Sélectionner** une justification (ex: "Changement de lot")
5. **Valider** la justification

### Étape 3 : Vérification localStorage (30 secondes)

Dans Console DevTools :

```javascript
// Trouver la clé du cache
Object.keys(localStorage).filter(k => k.includes('pending'))

// Afficher le cache (remplacer par votre clé)
JSON.parse(localStorage.getItem('production_pending_2025-11-07_07h-08h_1'))

// Doit afficher:
// {
//   "data": { "quantity_produced": 2100, ... },
//   "timestamp": 1699363200000,
//   "saved": true,  // ✅ IMPORTANT
//   "savedAt": 1699363210000
// }
```

### Étape 4 : Fermeture + Réouverture (2 min)

1. **Fermer** complètement le navigateur (ou l'onglet)
2. **Attendre** 2 minutes (chronométrer)
3. **Rouvrir** l'application à la même URL

### Étape 5 : Validation Résultat (1 min)

#### ✅ SUCCÈS si :

1. **Données visibles** : `2100` pièces toujours affichées
2. **Justification préservée** : Icône arrêt toujours cochée
3. **Logs console** contiennent :
   ```
   ⚠️ [v4.0.116 PENDING] 07h-08h T1: Données cache restaurées (saved=true, age=120s)
   ```

#### ❌ ÉCHEC si :

1. **Données écrasées** : Affiche `0` ou données incorrectes
2. **Justification perdue** : Icône arrêt non cochée
3. **Pas de log** `[v4.0.116 PENDING]` dans console

---

## 🔍 Vérification Technique (30 secondes)

### Code Source : CACHE_VALIDITY_MS

```bash
# Vérifier la valeur (doit être 3600000)
grep "CACHE_VALIDITY_MS" /home/user/webapp/public/static/app.js | head -1

# Résultat attendu:
# const CACHE_VALIDITY_MS = 3600000; // 🔥 v4.0.116
```

### Code Source : Condition Restauration

```bash
# Vérifier la logique (doit avoir "||")
grep -A 1 "!pending.saved" /home/user/webapp/public/static/app.js | head -2

# Résultat attendu:
# if (!pending.saved || isCacheValid) {
```

---

## 📊 Résultat Attendu

| Élément | Avant v4.0.116 | Après v4.0.116 |
|---------|----------------|----------------|
| **Données affichées** | 0 (écrasées) | 2100 (préservées) |
| **Justification** | Perdue | Préservée |
| **Cache restauré** | NON (saved=true ignoré) | OUI (isCacheValid=true) |
| **Protection durée** | 5 min | 60 min |

---

## 🚨 Si le Test Échoue

### 1. Vérifier Build

```bash
cd /home/user/webapp
npm run build
pm2 restart tableau-production
```

### 2. Vérifier Code

```bash
# Ligne 2704 : CACHE_VALIDITY_MS doit être 3600000
# Ligne 2728 : Condition doit être "!pending.saved || isCacheValid"
```

### 3. Vérifier Logs Backend

```bash
pm2 logs tableau-production --nostream --lines 50 | grep -i error
```

### 4. Vérifier Network DevTools

- Onglet Network → Filter "production"
- PATCH `/api/production/:id/justify` doit retourner **200 OK**
- Payload ne doit PAS contenir `quantity_produced` ou `downtime_minutes`

---

## ✅ Critères de Réussite

Pour déclarer v4.0.116 opérationnel :

- ✅ Test 5 minutes réussi
- ✅ Log `[v4.0.116 PENDING]` visible
- ✅ Données préservées après 2 minutes
- ✅ Justification intacte
- ✅ localStorage contient `saved: true`

---

## 📝 Notes Importantes

1. **Cache valide pendant 60 minutes** : Testable jusqu'à 1h après saisie
2. **saved=true n'empêche plus restauration** : Tant que age < 60 min
3. **Justification n'affecte pas cache** : Backend ne touche PAS quantity_produced
4. **Compatible avec v4.0.113** : Triple protection toujours active

---

**⏱️ Temps total estimé** : 5 minutes  
**✅ Taux de succès attendu** : 100%  
**🎯 Objectif** : Validation rapide avant déploiement production

---

**🔗 Pour tests approfondis** : Voir `TEST_v4.0.116.md` (test complet avec 5 scénarios)
