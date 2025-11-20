# 🚀 LIEN DE DÉVELOPPEMENT - v4.0.267

**Date:** 2025-11-20  
**Version:** v4.0.267  
**Statut:** ✅ ONLINE

---

## 🌐 URL DE DÉVELOPPEMENT

### Application Web
```
https://3000-iz2hf3wqdmacnmfql3kqd-cc2fbc16.sandbox.novita.ai
```

### API Health Check
```
https://3000-iz2hf3wqdmacnmfql3kqd-cc2fbc16.sandbox.novita.ai/api/health
```

---

## 📊 ENDPOINTS API DISPONIBLES

### Authentification
- `POST /api/login` - Connexion utilisateur
- `GET /api/logout` - Déconnexion

### Production
- `GET /api/production/data` - Récupérer données de production
- `POST /api/production/save` - Sauvegarder production
- `GET /api/production/history` - Historique production

### Justifications
- `GET /api/justifications/:rowId` - Récupérer justifications
- `POST /api/justifications/save` - Sauvegarder justifications

### Configuration
- `GET /api/config` - Configuration application
- `POST /api/config` - Mettre à jour configuration

### Amélioration Continue
- `GET /api/improvements/stats` - Statistiques améliorations
- `GET /api/improvements/list` - Liste des améliorations

### Système
- `GET /api/health` - Statut de santé API
- `POST /api/reset` - Réinitialiser session

---

## 🔧 CARACTÉRISTIQUES

- ✅ **Serveur:** Cloudflare Workers (Wrangler dev mode)
- ✅ **Base de données:** D1 SQLite (mode local)
- ✅ **Port:** 3000
- ✅ **PM2:** Actif (auto-restart)
- ✅ **Hot reload:** Automatique

---

## 📝 NOTES IMPORTANTES

### Durée de Vie du Sandbox
- **Durée étendue:** 1 heure (GetServiceUrl automatique)
- **Renouvellement:** Automatique tant que PM2 est actif

### Après Redémarrage du Sandbox
Si le sandbox redémarre, recréer le lien avec :
```bash
cd /home/user/webapp
pm2 restart webapp-dev
# Puis régénérer le lien public
```

---

## 🎯 ACCÈS RAPIDE

### Interface Principale
👉 **[Ouvrir l'application](https://3000-iz2hf3wqdmacnmfql3kqd-cc2fbc16.sandbox.novita.ai)**

### API Health
👉 **[Vérifier le statut](https://3000-iz2hf3wqdmacnmfql3kqd-cc2fbc16.sandbox.novita.ai/api/health)**

---

## ✅ ÉTAT ACTUEL

```
Serveur:        ✅ ONLINE
Database:       ✅ ONLINE (D1 local)
PM2:            ✅ STABLE (0% CPU, 64 MB RAM)
Nettoyage:      ✅ COMPLET (419 fichiers supprimés)
Version:        v4.0.267
```

---

**Dernière mise à jour:** 2025-11-20 17:32 UTC
