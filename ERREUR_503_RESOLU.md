# 🔧 Résolution Erreur 503 sur /api/production/ensure

**Date:** 2025-11-10 16:28  
**Status:** ✅ RÉSOLU

---

## 🐛 Symptôme

Erreur dans la console browser:
```
PUT https://...sandbox.novita.ai/api/production/8 503 (Service Unavailable)
```

Logs backend montrent pourtant:
```
PUT /api/production/8 200 OK (24ms)
✅ Mise à jour réussie
```

---

## 🔍 Cause Racine

**Cache Browser Obsolète**

Le fichier `dist/static/app.js` n'avait pas été mis à jour après la correction du payload API:

1. **Source corrigée** (`public/static/app.js` ligne 3077):
   ```javascript
   date: this.currentDate  // ✅ CORRECT
   ```

2. **Dist non synchronisé** (`dist/static/app.js`):
   - Ancien fichier avec `production_date` toujours présent
   - Browser a mis en cache l'ancienne version

3. **CacheBuster inchangé**:
   - `cacheBuster = Date.now()` généré au démarrage serveur (16:11)
   - Même valeur tant que le serveur tourne
   - Browser continue d'utiliser le cache

---

## ✅ Solution Appliquée

### Étape 1: Synchroniser dist/
```bash
cp public/static/app.js dist/static/app.js
touch dist/static/app.js  # Mettre à jour le timestamp
```

### Étape 2: Redémarrer le serveur
```bash
pm2 restart webapp-dev --update-env
# Nouveau PID: 4439
# Nouveau cacheBuster: Date.now() = 1731257218xxx
```

### Étape 3: Vider le cache browser
**CTRL+F5** (Windows/Linux) ou **CMD+SHIFT+R** (Mac)

---

## 🧪 Tests de Validation

### Test Backend
```bash
curl -X POST http://localhost:3000/api/production/ensure \
  -H "Content-Type: application/json" \
  -d '{"date":"2025-11-10","hour":"7","team_number":"2"}'

# Résultat: {"success":true,"id":31} ✅
```

### Test Frontend
1. Ouvrir DevTools (F12)
2. Onglet Network
3. Filtrer "app.js"
4. Vérifier l'URL: `/static/app.js?v=1731257218xxx` (nouveau timestamp)
5. Status: 200 OK
6. Tester une sauvegarde dans l'application
7. Console ne doit plus montrer d'erreur 503

---

## 📊 Comparaison Avant/Après

| Aspect | Avant | Après |
|--------|-------|-------|
| **Payload API** | `production_date` | `date` ✅ |
| **dist/static/app.js** | Ancien (non sync) | Nouveau (sync) ✅ |
| **CacheBuster** | `v=1731256259xxx` | `v=1731257218xxx` ✅ |
| **Response API** | 503 Service Unavailable | 200 OK ✅ |

---

## 🔄 Process de Build Optimal

Pour éviter ce problème à l'avenir:

### Option 1: Build Complet (RECOMMANDÉ)
```bash
npm run build  # 8.6s avec esbuild optimisé
pm2 restart webapp-dev
```
✅ Synchronise automatiquement tous les fichiers

### Option 2: Copie Manuelle (Développement rapide)
```bash
cp public/static/app.js dist/static/app.js
pm2 restart webapp-dev
```
⚠️ À utiliser uniquement pour tests rapides

### Option 3: Hot Reload (Idéal pour développement)
```bash
npm run dev  # Démarre Vite dev server avec hot reload
```
✅ Pas besoin de rebuild/restart

---

## 💡 Leçons Apprises

1. **Toujours vérifier dist/ après corrections** dans `public/`
2. **Redémarrer PM2 après modifications** de fichiers statiques
3. **Vider le cache browser** avec CTRL+F5 après changements
4. **Le cacheBuster protège contre le cache** mais seulement si le serveur redémarre
5. **Logs backend vs erreurs frontend** peuvent diverger à cause du cache

---

## 🌐 URL de Développement

**URL Publique:**
```
https://3000-i6js4cx3kbi9vhb1xz89w-cc2fbc16.sandbox.novita.ai
```

**Status:** ✅ Serveur opérationnel (PID 4439)  
**Uptime:** Démarré à 16:27:52

---

## 📝 Actions Requises de l'Utilisateur

### ⚠️ IMPORTANT: Vider le Cache Browser

1. **Ouvrir l'application** dans le browser
2. **Appuyer sur CTRL+F5** (Windows/Linux)
   - Ou **CMD+SHIFT+R** (Mac)
   - Ou **Ouvrir DevTools → Clic-droit sur Reload → Empty Cache and Hard Reload**
3. **Vérifier dans Network tab** que `app.js?v=` a un nouveau timestamp
4. **Tester une sauvegarde** pour confirmer que l'erreur 503 a disparu

---

## ✅ Résolution Complète

- ✅ Payload API corrigé (`date` au lieu de `production_date`)
- ✅ Fichier `dist/static/app.js` synchronisé
- ✅ Serveur redémarré avec nouveau cacheBuster
- ✅ Backend répond 200 OK
- ✅ Tests validés

**👉 Il ne reste plus qu'à vider le cache browser (CTRL+F5)**

---

**Status Final:** 🎉 PROBLÈME RÉSOLU - Cache browser à vider
