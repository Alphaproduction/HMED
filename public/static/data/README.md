# 🗄️ DATA SERVICES - Gestion des Données

**Version**: 4.0.0  
**Date**: 2025-10-31  
**Statut**: 🔨 EN DÉVELOPPEMENT (Squelettes créés)

---

## 📦 MODULES DATA

Les services DATA gèrent toutes les opérations liées aux données de production :
- Communication avec l'API backend
- Synchronisation temps réel
- Cache local (localStorage)
- Sauvegardes automatiques
- Gestion de l'historique (Undo/Redo)

---

## 📋 SERVICES DISPONIBLES

### 1. data-service.js (~1000 lignes cible)
**Responsabilité**: CRUD des données de production

**API Publique**:
```javascript
import { dataService } from './data/data-service.js';

// Récupérer des données
const data = await dataService.fetchProductionData('2025-10-31', 'all');

// Sauvegarder une entrée
const entry = await dataService.saveProductionEntry({
  hour: '08:00',
  team: 1,
  quantity_produced: 2400,
  compliant_units: 2350
});

// Mettre à jour
await dataService.updateProductionEntry(123, { quantity_produced: 2500 });

// Supprimer
await dataService.deleteProductionEntry(123);
```

**Événements Émis**:
- `data:loaded` - Données chargées
- `data:saved` - Entrée sauvegardée
- `data:updated` - Entrée mise à jour
- `data:deleted` - Entrée supprimée
- `data:error` - Erreur

**Méthodes à Extraire** (30+ méthodes depuis app.js):
- `loadTableData()` → `fetchProductionData()`
- `saveData()` → `saveProductionEntry()`
- `deleteEntry()` → `deleteProductionEntry()`
- `loadMainTableData()` → `fetchMainTableData()`
- `getTableData()` → `getProductionData()`
- ...

---

### 2. sync-service.js (~600 lignes cible)
**Responsabilité**: Synchronisation temps réel avec le serveur

**API Publique**:
```javascript
import { syncService } from './data/sync-service.js';

// Démarrer la synchronisation automatique
syncService.startPolling(30000); // Toutes les 30 secondes

// Forcer une synchronisation
await syncService.forceSync();

// Obtenir le statut
const status = syncService.getStatus();
console.log(status.lastSync); // Date de la dernière sync

// Arrêter
syncService.stopPolling();
```

**Événements Émis**:
- `sync:started` - Synchronisation démarrée
- `sync:completed` - Synchronisation terminée
- `sync:failed` - Erreur de synchronisation
- `sync:conflict` - Conflit de données

**Méthodes à Extraire** (15+ méthodes depuis app.js):
- `startBackgroundSync()` → `startPolling()`
- `syncWithServer()` → `synchronize()`
- Queue management methods
- ...

---

### 3. cache-service.js (~400 lignes cible)
**Responsabilité**: Gestion du cache localStorage

**API Publique**:
```javascript
import { cacheService } from './data/cache-service.js';

// Mettre en cache
cacheService.set('production_2025-10-31', data, 3600000); // TTL 1h

// Récupérer du cache
const data = cacheService.get('production_2025-10-31', []);

// Vérifier l'existence
if (cacheService.has('production_2025-10-31')) {
  console.log('Données en cache');
}

// Nettoyer
cacheService.clear('production_*'); // Nettoie les clés avec pattern

// Statistiques
const stats = cacheService.getStats();
console.log(stats.totalEntries); // Nombre d'entrées
```

**Événements Émis**:
- `cache:set` - Valeur mise en cache
- `cache:cleared` - Cache nettoyé
- `cache:expired` - Entrée expirée

**Méthodes à Extraire** (10+ méthodes depuis app.js):
- `saveToLocalCache()` → `set()`
- `restoreFromLocalCache()` → `get()`
- `cleanLocalCache()` → `clear()`
- ...

---

### 4. backup-service.js (~300 lignes cible) - À CRÉER
**Responsabilité**: Sauvegardes automatiques des données

**API Publique** (planifiée):
```javascript
import { backupService } from './data/backup-service.js';

// Créer un backup manuel
const backup = await backupService.createBackup();

// Restaurer un backup
await backupService.restoreBackup(backupId);

// Configurer backups automatiques
backupService.scheduleAutoBackup(3600000); // Toutes les heures
```

**Événements Émis**:
- `backup:created` - Backup créé
- `backup:restored` - Backup restauré

---

### 5. history-service.js (~300 lignes cible) - À CRÉER
**Responsabilité**: Gestion de l'historique (Undo/Redo)

**API Publique** (planifiée):
```javascript
import { historyService } from './data/history-service.js';

// Enregistrer un état
historyService.pushState(currentState);

// Annuler
await historyService.undo();

// Refaire
await historyService.redo();

// Vérifier la possibilité
if (historyService.canUndo()) {
  console.log('Undo disponible');
}
```

**Événements Émis**:
- `history:state:pushed` - État enregistré
- `history:undo` - Annulation effectuée
- `history:redo` - Refaire effectué

---

## 🔑 PRINCIPES DE DÉVELOPPEMENT

### 1. Event-Driven Communication
Tous les services communiquent via EventBus :

```javascript
// Service A émet un événement
eventBus.emit('data:loaded', { data: [...] });

// Service B écoute
eventBus.on('data:loaded', (payload) => {
  console.log('Données chargées:', payload.data);
});
```

### 2. Single Responsibility
Chaque service a **UNE seule responsabilité** :
- ✅ data-service : CRUD uniquement
- ✅ sync-service : Synchronisation uniquement
- ✅ cache-service : Cache uniquement

### 3. Pas de Manipulation DOM
Les services DATA ne manipulent **JAMAIS** le DOM directement.
→ Ils émettent des événements pour que les services UI réagissent.

### 4. Validation Stricte
Toutes les données sont validées avant sauvegarde :
```javascript
_validateEntry(data) {
  if (!data.hour) throw new Error('hour requis');
  if (typeof data.quantity_produced !== 'number') {
    throw new Error('quantity_produced doit être un nombre');
  }
  // ...
}
```

### 5. Gestion d'Erreurs Robuste
Toutes les erreurs sont loggées et des événements sont émis :
```javascript
try {
  await dataService.saveProductionEntry(data);
} catch (error) {
  logger.error('Erreur sauvegarde:', error);
  eventBus.emit('data:error', { error, operation: 'save' });
  throw error; // Re-throw pour que l'appelant puisse gérer
}
```

---

## 🧪 TESTS

### Tests Unitaires (à créer avec Jest)

```javascript
// data-service.test.js
describe('DataService', () => {
  test('fetchProductionData should return array', async () => {
    const data = await dataService.fetchProductionData('2025-10-31', 'all');
    expect(Array.isArray(data)).toBe(true);
  });

  test('saveProductionEntry should validate data', async () => {
    await expect(
      dataService.saveProductionEntry({ hour: null })
    ).rejects.toThrow();
  });
});
```

---

## 📊 STATUT DE DÉVELOPPEMENT

| Service | Lignes cible | Statut | Méthodes extraites |
|---------|-------------|--------|-------------------|
| **data-service.js** | ~1000 | 🔨 Squelette créé | 0/30 |
| **sync-service.js** | ~600 | 🔨 Squelette créé | 0/15 |
| **cache-service.js** | ~400 | 🔨 Squelette créé | 0/10 |
| **backup-service.js** | ~300 | ⏳ À créer | 0/10 |
| **history-service.js** | ~300 | ⏳ À créer | 0/10 |
| **TOTAL** | **~3600** | **🔨 20%** | **0/75** |

---

## 🚀 PROCHAINES ÉTAPES

### Phase 2.1 - data-service.js (PRIORITAIRE)
1. Extraire `loadTableData()` → `fetchProductionData()`
2. Extraire `saveData()` → `saveProductionEntry()`
3. Extraire `deleteEntry()` → `deleteProductionEntry()`
4. Implémenter validation des données
5. Tester en isolation
6. Intégrer dans app.js via EventBus

### Phase 2.2 - sync-service.js
1. Extraire `startBackgroundSync()` → `startPolling()`
2. Extraire `syncWithServer()` → `synchronize()`
3. Implémenter retry logic
4. Tester en isolation

### Phase 2.3 - cache-service.js
1. Extraire `saveToLocalCache()` → `set()`
2. Extraire `restoreFromLocalCache()` → `get()`
3. Implémenter nettoyage automatique
4. Tester en isolation

---

## 📖 RESSOURCES

- **Documentation principale**: `/home/user/webapp/REFACTORING-SUMMARY.md`
- **Plan détaillé**: `/home/user/webapp/docs/REFACTORING-PLAN.md`
- **Cartographie méthodes**: `/home/user/webapp/docs/METHOD-MAPPING.md`
- **EventBus**: `/home/user/webapp/public/static/core/event-bus.js`

---

**Créé le**: 2025-10-31  
**Dernière mise à jour**: 2025-10-31  
**Version**: 4.0.0-alpha
