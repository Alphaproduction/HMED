# 🌐 Système de Synchronisation Cross-Device v1.0.0

## 📋 Vue d'ensemble

Le système de synchronisation cross-device permet de **partager automatiquement les données de production entre tous les appareils** (PC, tablettes, mobiles) en temps réel, sans déploiement supplémentaire.

## ✨ Fonctionnalités

### 🔄 Synchronisation automatique
- **Temps réel** : Sync toutes les 3 secondes
- **Multi-device** : Partage entre tous les PC/tablettes/mobiles
- **Multi-onglets** : Sync instantanée entre onglets du même navigateur
- **Offline-first** : Fonctionne hors ligne avec sync à la reconnexion

### 🧠 Intelligence
- **Résolution de conflits** : Last-Write-Wins automatique
- **Détection de changements** : Polling intelligent
- **Cache local** : LocalStorage + IndexedDB
- **Network-aware** : Adapte la stratégie selon connexion

### 🎯 Architecture

```
┌─────────────────────────────────────────────────────────┐
│                   UTILISATEURS                           │
│  PC Bureau 1  │  PC Bureau 2  │  Tablette  │  Mobile   │
└───────┬────────────────┬────────────┬──────────┬────────┘
        │                │            │          │
        └────────────────┴────────────┴──────────┘
                         │
                    ╔════▼════╗
                    ║ CLOUD   ║
                    ║ D1 DB   ║ ← Base de données Cloudflare
                    ╚═════════╝
                         │
        ┌────────────────┴────────────┬──────────┐
        │                │            │          │
   ╔════▼═══╗      ╔═════▼═══╗  ╔════▼═══╗ ╔═══▼════╗
   ║ Device ║      ║ Device  ║  ║ Device ║ ║ Device ║
   ║ Cache  ║      ║ Cache   ║  ║ Cache  ║ ║ Cache  ║
   ╚════════╝      ╚═════════╝  ╚════════╝ ╚════════╝
```

## 🚀 Utilisation

### Activation automatique

Le système s'active **automatiquement** au chargement de la page. Aucune configuration nécessaire.

```javascript
// Le système est déjà actif
console.log(window.crossDeviceSync);
// → CrossDeviceSync { version: '1.0.0', deviceId: 'device_...' }
```

### Synchronisation manuelle

Pour forcer une synchronisation immédiate :

```javascript
await window.crossDeviceSync.forceSyncNow();
```

### Vérifier l'état

```javascript
const sync = window.crossDeviceSync;
console.log('Device ID:', sync.deviceId);
console.log('Online:', sync.isOnline);
console.log('Last sync:', sync.lastSyncTime);
console.log('Pending changes:', sync.pendingChanges.size);
```

## 📊 Flux de données

### 1. Modification locale (PC 1)
```
Utilisateur saisit → QueueManager → cross-device-sync
                                            │
                                            ├─→ Broadcast Channel (autres onglets PC 1)
                                            └─→ Pending Changes (en attente cloud)
```

### 2. Synchronisation cloud (toutes les 3s)
```
Pending Changes → API /sync/push → Cloudflare D1
                                          │
                       ┌──────────────────┴──────────────────┐
                       ↓                                      ↓
                   PC Bureau 2                           Tablette
                API /sync/check                      API /sync/check
                       │                                      │
                 Détecte changements                   Détecte changements
                       │                                      │
                 Applique localement                   Applique localement
                       │                                      │
                 Rafraîchit tableau                    Rafraîchit tableau
```

### 3. Multi-onglets (même PC)
```
Onglet 1 modifie → Broadcast Channel → Onglet 2, 3, 4...
                                            │
                                    Rafraîchissement instantané
```

## 🔧 API Endpoints

### POST /api/production/sync/status
Récupère le statut de synchronisation.

**Response:**
```json
{
  "success": true,
  "lastModified": "2025-11-02T20:30:00.000Z",
  "timestamp": "2025-11-02T20:45:00.000Z"
}
```

### POST /api/production/sync/check
Vérifie s'il y a des changements depuis la dernière sync.

**Request:**
```json
{
  "deviceId": "device_abc123",
  "lastSyncTime": 1730577000000
}
```

**Response:**
```json
{
  "success": true,
  "hasChanges": true,
  "changes": [
    {
      "id": 1,
      "production_date": "2025-11-02",
      "hour": "05h-06h",
      "team_number": 1,
      "quantity_produced": 1200,
      "updated_at": "2025-11-02T20:35:00.000Z"
    }
  ],
  "count": 1
}
```

### POST /api/production/sync/push
Envoie les changements locaux au cloud.

**Request:**
```json
{
  "deviceId": "device_abc123",
  "changes": [
    {
      "id": "2025-11-02_05h-06h_1",
      "data": {
        "date": "2025-11-02",
        "hour": "05h-06h",
        "team": 1,
        "quantity_produced": 1200,
        "quantity_compliant": 1200
      },
      "timestamp": 1730577600000
    }
  ]
}
```

**Response:**
```json
{
  "success": true,
  "synced": 1,
  "total": 1
}
```

## 🛡️ Résolution de conflits

### Stratégie: Last-Write-Wins (LWW)

Quand deux appareils modifient la même donnée :

```
PC 1: Modifie 05h-06h à 10:30:00 → timestamp: 1730577000000
PC 2: Modifie 05h-06h à 10:30:15 → timestamp: 1730577015000

Résultat: La modification de PC 2 est conservée (timestamp plus récent)
```

### Pourquoi LWW ?

- ✅ Simple et prévisible
- ✅ Pas de conflit complexe
- ✅ Toujours convergent
- ✅ Performance optimale

## 📱 Support navigateurs

| Navigateur | Support Sync | Support Broadcast |
|-----------|--------------|-------------------|
| Chrome 94+ | ✅ | ✅ |
| Edge 94+ | ✅ | ✅ |
| Firefox 96+ | ✅ | ✅ |
| Safari 15.4+ | ✅ | ⚠️ Partiel |
| Mobile Chrome | ✅ | ✅ |
| Mobile Safari | ✅ | ⚠️ Partiel |

⚠️ **Note Safari** : BroadcastChannel non supporté, seule la sync cloud fonctionne.

## 🔍 Monitoring

### Logs console (mode DEBUG)

```javascript
window.CONFIG.DEBUG = true; // Activer les logs détaillés
```

**Logs affichés :**
```
🌐 [CrossDeviceSync v1.0.0] Initialisation...
✅ [CrossDeviceSync] Système initialisé avec succès
   📱 Device ID: device_1730577000_abc123
   🌐 Online: true
   ⏱️ Sync Interval: 3000ms
📝 [CrossDeviceSync] Changement local enregistré: 2025-11-02_05h-06h_1
📥 [CrossDeviceSync] Nouveaux changements détectés
📤 [CrossDeviceSync] Envoi de 2 changements
✅ [CrossDeviceSync] Changements envoyés
```

### Événements custom

Écouter les mises à jour :

```javascript
document.addEventListener('cross-device-sync-update', (event) => {
  console.log('Données mises à jour depuis un autre appareil !');
  console.log('Timestamp:', event.detail.timestamp);
});
```

## 🎯 Scénarios d'utilisation

### Scénario 1: Bureau multiple
```
Opérateur 1 (PC Bureau A) : Saisit production 05h-06h
                             ↓
                        Cloud sync (3s)
                             ↓
Opérateur 2 (PC Bureau B) : Voit la mise à jour automatiquement
```

### Scénario 2: Mobile + Bureau
```
Chef de production (Tablette) : Consulte les données en temps réel
                                  ↓
                             Pull sync (3s)
                                  ↓
                          Affiche les dernières saisies
```

### Scénario 3: Offline → Online
```
Opérateur (PC) perd connexion → Continue à travailler
                                  ↓
                          Données en cache local
                                  ↓
                          Connexion rétablie
                                  ↓
                          Sync automatique immédiate
                                  ↓
                          Toutes les données envoyées
```

## 🔐 Sécurité

### Device ID
- Généré automatiquement et unique par appareil
- Stocké dans localStorage
- Utilisé pour tracking et debug

### Résolution de conflits
- Timestamps UTC pour cohérence globale
- Pas de perte de données
- Toujours la dernière modification gagne

### Données sensibles
- Pas de stockage de mots de passe
- Seulement données de production
- Communication HTTPS uniquement

## 🎨 Configuration avancée

Pour modifier les paramètres (dans le code) :

```javascript
const sync = new CrossDeviceSync();
sync.config.SYNC_INTERVAL = 5000; // 5 secondes au lieu de 3
sync.config.CONFLICT_STRATEGY = 'last-write-wins';
sync.config.ENABLE_LOCAL_CACHE = true;
sync.config.ENABLE_BROADCAST = true;
```

## 📞 Support

En cas de problème :

1. Vérifier la console (`F12` → Console)
2. Activer le mode DEBUG : `window.CONFIG.DEBUG = true`
3. Vérifier les logs de sync
4. Forcer une sync : `window.crossDeviceSync.forceSyncNow()`

## 🚀 Prochaines améliorations

- [ ] WebSocket pour sync instantanée (au lieu de polling)
- [ ] Compression des données pour économiser bande passante
- [ ] Historique des conflits résolus
- [ ] Interface de monitoring visuelle
- [ ] Support IndexedDB pour gros volumes

---

**Version** : 1.0.0
**Date** : 2025-11-02
**Status** : ✅ Production Ready
