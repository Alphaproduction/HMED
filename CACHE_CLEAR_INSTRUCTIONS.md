# 🔄 Instructions: Vider le Cache du Navigateur

## ❗ Symptômes d'un Cache Obsolète

Vous voyez ces erreurs dans la console JavaScript alors que les bugs ont déjà été corrigés:
- `TypeError: this.saveMonitor.getCircuitBreakerState is not a function`
- `GET /api/production?date=2025-10-31 404 (Not Found)`

**Cause**: Votre navigateur utilise une ancienne version des fichiers JavaScript stockée en cache.

---

## ✅ Solutions: Forcer le Rechargement

### Option 1: Hard Refresh (⭐ Recommandé)

**Windows / Linux**:
- Appuyez sur `Ctrl + Shift + R`
- OU `Ctrl + F5`

**Mac**:
- Appuyez sur `Cmd + Shift + R`

---

### Option 2: Vider le Cache via DevTools

1. **Ouvrir les DevTools**:
   - Appuyez sur `F12`
   - OU clic droit sur la page → "Inspecter"

2. **Vider le cache**:
   - Clic droit sur le bouton de rafraîchissement (à côté de la barre d'adresse)
   - Sélectionner **"Vider le cache et actualiser"** (Hard Reload)

![Hard Refresh](https://i.imgur.com/0W5VqQR.png)

---

### Option 3: Désactiver le Cache (Pour le Développement)

**Idéal si vous testez fréquemment**:

1. Ouvrir DevTools (`F12`)
2. Aller dans l'onglet **"Network"** (Réseau)
3. Cocher **"Disable cache"** (Désactiver le cache)
4. Garder les DevTools ouverts pendant que vous naviguez

---

### Option 4: Vider le Cache Complet du Navigateur

**Chrome / Edge**:
1. `Ctrl + Shift + Delete`
2. Sélectionner **"Images et fichiers en cache"**
3. Période: **"Dernière heure"** ou **"Tout"**
4. Cliquer **"Effacer les données"**

**Firefox**:
1. `Ctrl + Shift + Delete`
2. Cocher **"Cache"**
3. Période: **"Dernière heure"**
4. Cliquer **"OK"**

**Safari**:
1. `Cmd + Option + E` (Vider le cache)
2. Ou Développement → Vider les caches

---

## 🧪 Vérifier que le Cache est Vidé

Après avoir vidé le cache, ouvrez la console (`F12` → Console) et tapez:

```javascript
// Vérifier la présence des nouvelles méthodes
console.log('getCircuitBreakerState:', typeof window.saveMonitor?.getCircuitBreakerState);
console.log('getAnomalies:', typeof window.saveMonitor?.getAnomalies);

// Devrait afficher "function" pour les deux
```

**Résultat attendu**:
```
getCircuitBreakerState: function
getAnomalies: function
```

Si vous voyez `undefined`, le cache n'a pas été vidé correctement. Réessayez avec l'Option 4.

---

## 🌐 URLs des Versions Corrigées

Si le cache persiste, accédez directement aux URLs de déploiement spécifiques:

| Version | URL Déploiement | Fix |
|---------|-----------------|-----|
| **v4.0.10** (Latest) | https://9b4764e6.ch09.pages.dev | ✅ Health check |
| v4.0.9 | https://e727b3c9.ch09.pages.dev | ✅ Modal diagnostic |
| v4.0.8 | https://d9d4aecb.ch09.pages.dev | ✅ successRate fix |

**URL Principale**: https://ch09.pages.dev (devrait pointer vers latest)

---

## 🔍 Pourquoi le Cache Cause ces Problèmes?

### Fichiers JavaScript Statiques

L'application utilise des fichiers JavaScript statiques servis depuis `/static/`:
- `/static/utils/SaveMonitor.js`
- `/static/components/SaveStatusIndicator.js`
- `/static/utils/DatabaseManager.js`

### Cache Buster

Les fichiers incluent un paramètre `?v=timestamp` pour forcer le rechargement:
```html
<script src="/static/utils/SaveMonitor.js?v=1761945120968"></script>
```

**Cependant**, si votre navigateur a déjà une version en cache avec un ancien timestamp, il peut continuer à utiliser l'ancienne version jusqu'à ce que vous vidiez explicitement le cache.

---

## ✅ Confirmation du Fix

Après avoir vidé le cache, vous devriez:

1. **Plus voir ces erreurs**:
   - ✅ `getCircuitBreakerState is not a function` → Disparu
   - ✅ `GET /api/production?date=... 404` → Disparu

2. **Modal de diagnostic fonctionne**:
   - Cliquez sur l'indicateur "Sauvegarde OK" (en haut à droite)
   - Le modal s'ouvre sans erreur
   - Toutes les sections affichent les informations

3. **Console propre**:
   - Seulement des logs informatifs
   - Pas d'erreurs TypeError ou 404

---

## 🆘 Si le Problème Persiste

Si après avoir vidé le cache les erreurs persistent:

1. **Vérifier l'URL**: Êtes-vous bien sur `https://ch09.pages.dev` ou une des URLs de déploiement listées ci-dessus?

2. **Vérifier la version**: Ouvrez DevTools → Console, tapez:
   ```javascript
   // Vérifier l'URL des scripts chargés
   Array.from(document.scripts)
     .filter(s => s.src.includes('SaveMonitor'))
     .map(s => s.src)
   ```
   Devrait afficher: `https://ch09.pages.dev/static/utils/SaveMonitor.js?v=...`

3. **Mode Incognito**: Testez en mode navigation privée (cache vide garanti)

4. **Autre navigateur**: Testez avec un autre navigateur pour isoler le problème

---

## 📞 Support

Si aucune de ces solutions ne fonctionne, contactez l'équipe de développement avec:
- Navigateur et version (ex: Chrome 120, Firefox 121)
- URL exacte que vous utilisez
- Capture d'écran de la console (F12 → Console)
- Résultat de la commande de vérification ci-dessus

---

**Dernière mise à jour**: 2025-10-31 - v4.0.10
