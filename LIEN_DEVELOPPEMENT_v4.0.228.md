# 🔗 Lien de Développement - v4.0.228

**Date:** 2025-11-18  
**Version:** 4.0.228 - Architecture Atomique Anti-Data-Loss  
**Environnement:** Sandbox Local (Cloudflare Pages Dev)  

---

## 🌐 URL d'Accès

### 🚀 Application Web
```
https://3000-iz2hf3wqdmacnmfql3kqd-cc2fbc16.sandbox.novita.ai
```

**Statut:** ✅ En ligne  
**Serveur:** Wrangler Pages Dev (port 3000)  
**Base de données:** D1 SQLite Local  

---

## 📋 Informations Serveur

### Configuration
- **Gestionnaire:** Wrangler Direct (nohup - Simple Mode)
- **Process:** PID 2005
- **Command:** `npx wrangler pages dev dist --d1=aic-760-production --local --ip 0.0.0.0 --port 3000`
- **Port:** 3000
- **IP:** 0.0.0.0 (accessible publiquement)
- **Logs:** `/tmp/wrangler.log`

### État Actuel
```bash
✅ Serveur opérationnel (HTTP 200)
✅ Fichiers v4.0.228 accessibles
✅ Architecture Atomique déployée
🚀 PID: 2005 (Wrangler Pages Dev)
```

### Commandes Utiles
```bash
# Redémarrer le serveur
npm run dev:simple

# Voir les logs
tail -f /tmp/wrangler.log

# Vérifier le processus
ps aux | grep wrangler
```

---

## 🧪 Tester la v4.0.228

### Test 1: Vérifier le Chargement des Nouveaux Scripts

1. Ouvrir l'URL ci-dessus
2. Appuyer sur **F12** (DevTools)
3. Aller dans **Console**
4. Chercher ces lignes:

```
✅ Attendu:
🏗️ ATOMIC DATA MANAGER v4.0.228 CHARGÉ
✅ [AtomicDataManager] Singleton créé et exposé sur window
🔧 QUEUEMANAGER MERGE PATCH v4.0.228 CHARGÉ
✅ [QueueManager Merge Patch] Patch appliqué avec succès
```

### Test 2: Tester getSafeProductionData

Dans la console, copier-coller:
```javascript
// Test rapide
window.atomicDataManager.getSafeProductionData('test_07h-08h_1', 'produced')
// Résultat attendu: 0 (nombre, pas undefined)
```

### Test 3: Tester updateRowAtomically

Dans la console, copier-coller:
```javascript
// Test mise à jour atomique
await window.atomicDataManager.updateRowAtomically('test_07h-08h_1', {
  produced: 999,
  is_justified: 1
});
// Résultat attendu: true

// Vérifier la queue
window.queueManager.getQueue()
// Doit contenir 1 item avec produced=999 et is_justified=1
```

### Test 4: Tester Data Preservation (Critique)

**Scénario complet:**

1. Aller sur le dashboard
2. Ligne **07h-08h Team 1**:
   - Saisir **Produced:** `100`
   - Saisir **Compliant:** `95`
3. Attendre 3 secondes (auto-save)
4. Cliquer sur l'icône d'alerte ⚠️
5. Valider une justification
6. **DevTools → Network → PUT `/api/production/...`**
7. Vérifier payload contient:
   ```json
   {
     "quantity_produced": 100,
     "quantity_compliant": 95,
     "is_justified": 1,
     "downtime_minutes": XX.X
   }
   ```

**✅ SUCCÈS SI:** quantity_produced et quantity_compliant sont présents

---

## 📊 Monitoring en Temps Réel

### Console Logs
```javascript
// Dans la console, filtrer par:
[AtomicDataManager]
[QueueManager Merge]
[v4.0.228]
```

### Queue Status
```javascript
// Vérifier la queue en temps réel
window.queueManager.getQueue().length
// Target: < 5 items
```

### AppContext Data
```javascript
// Vérifier les données en mémoire
window.appContext?.shared?.productionData?.length
// Doit correspondre au nombre de lignes chargées
```

---

## 🔧 Commandes Utiles (SSH)

### Logs en Direct
```bash
cd /home/user/webapp
pm2 logs webapp-dev --nostream
```

### Redémarrer le Serveur
```bash
cd /home/user/webapp
fuser -k 3000/tcp 2>/dev/null || true
pm2 restart webapp-dev
```

### Rebuild et Restart
```bash
cd /home/user/webapp
npm run build
pm2 restart webapp-dev
```

### Vérifier État
```bash
cd /home/user/webapp
pm2 status
curl http://localhost:3000
```

---

## 📁 Structure Projet (Sandbox)

```
/home/user/webapp/
├── public/
│   └── static/
│       ├── utils/
│       │   ├── atomic-data-manager.js ⭐ NOUVEAU
│       │   └── queueManager-merge-patch.js ⭐ NOUVEAU
│       └── examples/
│           └── justification-atomic-integration.js ⭐ NOUVEAU
├── dist/ (build)
├── .wrangler/ (base D1 locale)
├── migrations/
├── package.json
├── wrangler.jsonc
└── ecosystem.config.cjs
```

---

## 🎯 Tests Recommandés

### Test Rapide (5 min)
Suivre [`QUICK_TEST_GUIDE_v4.0.228.md`](./QUICK_TEST_GUIDE_v4.0.228.md)

### Test Complet (15 min)
1. Test 1: Chargement scripts
2. Test 2: Data Preservation (CRITIQUE)
3. Test 3: Queue Merge
4. Test 4: Persistance après reload
5. Test Auto Complet

---

## 🔍 Troubleshooting

### Problème: "AtomicDataManager non défini"

**Solution:**
```bash
# 1. Vérifier que les scripts sont bien chargés
curl -s http://localhost:3000/static/utils/atomic-data-manager.js | head -5

# 2. Hard refresh dans navigateur
# Ctrl+Shift+R (Windows) ou Cmd+Shift+R (Mac)

# 3. Rebuild si nécessaire
cd /home/user/webapp && npm run build && pm2 restart webapp-dev
```

### Problème: Serveur ne répond pas

**Solution:**
```bash
# 1. Vérifier PM2
cd /home/user/webapp && pm2 list

# 2. Redémarrer proprement
cd /home/user/webapp
fuser -k 3000/tcp 2>/dev/null || true
pm2 delete all
pm2 start ecosystem.config.cjs

# 3. Attendre 10s puis tester
sleep 10 && curl http://localhost:3000
```

### Problème: Data loss persiste

**Causes possibles:**
1. Scripts non chargés (vérifier console)
2. Cache navigateur (hard refresh)
3. Fonction validateAndSave() non mise à jour

**Vérification:**
```javascript
// Dans console
console.log('Scripts chargés:', {
  atomicManager: !!window.atomicDataManager,
  queuePatch: window.queueManager?.enqueue?.toString().includes('Merge')
});
```

---

## 📞 Support Sandbox

### Accès SSH
```bash
# Si accès direct au sandbox
ssh user@sandbox-id.novita.ai
cd /home/user/webapp
```

### Logs Système
```bash
# Logs PM2
pm2 logs webapp-dev --nostream

# Logs Wrangler (si lancé manuellement)
npx wrangler pages dev dist --d1=aic-760-production --local
```

---

## 🎓 Documentation Complète

1. **Start Here:** [`START_HERE_v4.0.228.md`](./START_HERE_v4.0.228.md)
2. **Architecture:** [`ATOMIC_ARCHITECTURE_v4.0.228.md`](./ATOMIC_ARCHITECTURE_v4.0.228.md)
3. **Tests:** [`QUICK_TEST_GUIDE_v4.0.228.md`](./QUICK_TEST_GUIDE_v4.0.228.md)
4. **Déploiement:** [`DEPLOYMENT_v4.0.228_ATOMIC.md`](./DEPLOYMENT_v4.0.228_ATOMIC.md)

---

## ⏰ Durée de Vie Sandbox

**Important:** Le sandbox a une durée de vie limitée (généralement 1 heure d'inactivité).

**Pour prolonger:**
- Recharger l'URL régulièrement
- Ou appeler GetServiceUrl à nouveau

---

## 🚀 Prochaine Étape: Production

Quand les tests sandbox sont validés:

1. Suivre [`DEPLOYMENT_v4.0.228_ATOMIC.md`](./DEPLOYMENT_v4.0.228_ATOMIC.md)
2. Déployer sur Cloudflare Pages Production
3. URL production: `https://votre-app.pages.dev`

---

## ✅ Checklist Validation Sandbox

- [ ] URL accessible
- [ ] Console: Logs "[AtomicDataManager]" visibles
- [ ] Console: Logs "[QueueManager Merge]" visibles
- [ ] Test getSafeProductionData() retourne nombre
- [ ] Test updateRowAtomically() retourne true
- [ ] Test Data Preservation (payload complet)
- [ ] Test Queue Merge (1 item fusionné)
- [ ] Test Persistance (reload OK)

**Si tous cochés:** ✅ Prêt pour production

---

## 🎉 Félicitations!

Vous avez maintenant accès à l'environnement de développement avec la v4.0.228 déployée.

**N'hésitez pas à:**
- Tester intensivement
- Vérifier les logs
- Exécuter les tests
- Signaler tout comportement inattendu

---

**Bon test! 🧪**

---

**Version:** v4.0.228  
**Sandbox ID:** iz2hf3wqdmacnmfql3kqd-cc2fbc16  
**Expire:** ~1h d'inactivité  
**Support:** dev-support@company.com  
