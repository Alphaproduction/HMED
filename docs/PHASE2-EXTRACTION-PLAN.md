# 📋 PHASE 2 - PLAN D'EXTRACTION data-service.js

**Date**: 2025-10-31  
**Statut**: 🔨 EN PRÉPARATION  
**Module cible**: data/data-service.js

---

## 🎯 OBJECTIF

Extraire la méthode `loadProductionData()` de app.js (lignes 2140-2235) vers `data-service.fetchProductionData()` en suivant les principes Event-Driven.

---

## 📍 MÉTHODE SOURCE IDENTIFIÉE

### `ProductionDashboard.loadProductionData()` (app.js:2140-2235)

**Responsabilités actuelles** (mélangées):
1. ✅ **DATA**: Appel API `/api/production/${date}?team=${team}`
2. ✅ **DATA**: Gestion erreur 503
3. ✅ **DATA**: Validation des données
4. ✅ **DATA**: Fusion avec cache local (eventual consistency)
5. ❌ **UI**: Affichage des données (`displayProductionData()`)
6. ❌ **UI**: Mise à jour du graphique (`updateChart()`)
7. ❌ **UI**: Mise à jour des KPIs (`updateAllDisplays()`)
8. ❌ **UI**: Chargement des justifications (`loadJustificationsFromDatabase()`)
9. ❌ **UI**: Restauration cerveaux IA (`restoreAllAIBrainIcons()`)

**Verdict**: **Logique métier mélangée avec UI** → Nécessite séparation claire

---

## 🔧 STRATÉGIE D'EXTRACTION

### Étape 1: Extraire la partie DATA pure

**Code à extraire** vers `data-service.fetchProductionData(date, team)`:

```javascript
// AVANT (app.js:2140-2235)
async loadProductionData() {
  try {
    logger.info('🔄 Chargement des données de production...');
    const d1Fetch = window.d1Session?.fetch.bind(window.d1Session) || fetch;
    const response = await d1Fetch(`/api/production/${this.currentDate}?team=${this.currentTeam}`);
    
    if (!this.handleApiError(response, `GET production ${this.currentDate}`)) {
      logger.warn('⚠️ Impossible de charger depuis D1, données existantes préservées');
      return;
    }
    
    const result = await response.json();
    
    if (result.success && Array.isArray(result.data)) {
      const mergedData = this.mergeWithRecentlySavedData(result.data);
      this.displayProductionData(mergedData);
      this.updateChart(result.data);
      // ... autres mises à jour UI
    }
  } catch (error) {
    logger.error('Erreur lors du chargement des données:', error);
    this.showError('Erreur lors du chargement des données de production');
  }
}

// APRÈS (data-service.js)
async fetchProductionData(date, team = 'all') {
  try {
    logger.info(`🗄️ [DataService] Récupération données: ${date}, équipe: ${team}`);
    
    // 1. Appel API avec gestion cohérence D1
    const d1Fetch = window.d1Session?.fetch.bind(window.d1Session) || fetch;
    const response = await d1Fetch(`/api/production/${date}?team=${team}`);
    
    // 2. Gestion erreur 503
    if (!response.ok) {
      if (response.status === 503) {
        logger.warn('⚠️ [DataService] D1 indisponible, retour cache');
        const cachedData = cacheService.get(`production_${date}_${team}`, []);
        eventBus.emit('data:error', { error: 'D1 unavailable', fallback: true });
        return cachedData;
      }
      throw new Error(`API Error ${response.status}`);
    }
    
    // 3. Validation des données
    const result = await response.json();
    
    if (!result.success || !Array.isArray(result.data)) {
      throw new Error('Invalid data structure');
    }
    
    // 4. Fusion avec cache local (eventual consistency)
    const mergedData = this._mergeWithRecentCache(result.data, date, team);
    
    // 5. Mise en cache
    cacheService.set(`production_${date}_${team}`, mergedData, 3600000);
    
    // 6. Émettre événement
    eventBus.emit('data:loaded', { 
      data: mergedData, 
      date, 
      team,
      source: 'd1'
    });
    
    return mergedData;
    
  } catch (error) {
    logger.error('❌ [DataService] Erreur chargement données:', error);
    eventBus.emit('data:error', { error, operation: 'fetch' });
    throw error;
  }
}
```

### Étape 2: Adapter ProductionDashboard pour utiliser DataService

**Code modifié** dans `app.js`:

```javascript
// AVANT
async loadProductionData() {
  try {
    // ... 95 lignes de code mélangé DATA + UI
  } catch (error) {
    // ...
  }
}

// APRÈS
async loadProductionData() {
  try {
    logger.info('🔄 Chargement des données de production...');
    
    // ✅ Appel du service DATA (séparation des responsabilités)
    const data = await dataService.fetchProductionData(
      this.currentDate, 
      this.currentTeam
    );
    
    // ❌ UI uniquement (reste dans ProductionDashboard)
    this.displayProductionData(data);
    this.updateChart(data);
    
    // Actualiser l'état global après chargement
    setTimeout(async () => {
      if (typeof this.updateAllDisplays === 'function') {
        this.updateAllDisplays();
      }
      this.updateHourlyPerformances();
      await this.updatePriorityAlerts();
      await this.loadJustificationsFromDatabase();
      await this.loadDowntimeColumnStates();
      this.restoreAllAIBrainIcons();
      this.scanAndBlinkDowntimes();
      this.updateAllDashboardTools();
      this.updateTableObjectivesColumn();
    }, 500);
    
  } catch (error) {
    logger.error('Erreur lors du chargement des données:', error);
    this.showError('Erreur lors du chargement des données de production');
    this.displayProductionData([]);
  }
}
```

### Étape 3: Connecter via EventBus

**Dans data-service.js**, émettre les événements:
- `data:loaded` - Données chargées avec succès
- `data:error` - Erreur lors du chargement

**Dans app.js**, écouter les événements (optionnel, pour features avancées):
```javascript
// Dans le constructor de ProductionDashboard
eventBus.on('data:loaded', (payload) => {
  logger.info('📦 [Dashboard] Données chargées:', payload.data.length, 'lignes');
  // Optionnel: Logique supplémentaire
});

eventBus.on('data:error', (payload) => {
  logger.error('❌ [Dashboard] Erreur données:', payload.error);
  this.showError('Erreur lors du chargement des données');
});
```

---

## 🚧 DIFFICULTÉS IDENTIFIÉES

### 1. Dépendance à `window.d1Session`
**Problème**: d1Session est une variable globale non documentée  
**Solution**: Injecter dans data-service via options ou utiliser fetch standard

### 2. Méthode `handleApiError()` dans ProductionDashboard
**Problème**: Logique de gestion erreur 503 dans la classe Dashboard  
**Solution**: Extraire vers data-service ou implémenter dans apiClient

### 3. Méthode `mergeWithRecentlySavedData()` 
**Problème**: Dépend de l'état interne de ProductionDashboard  
**Solution**: Extraire vers data-service avec accès au cache-service

### 4. Couplage fort avec UI
**Problème**: Appels à `displayProductionData()`, `updateChart()`, etc.  
**Solution**: Séparer complètement - data-service ne fait QUE data, UI écoute les événements

---

## 📋 CHECKLIST D'EXTRACTION

### Phase 2.1 - Préparation
- [x] Identifier la méthode source (`loadProductionData()`)
- [x] Analyser les dépendances
- [x] Identifier les responsabilités mélangées
- [ ] Créer un backup de app.js
- [ ] Créer des tests pour data-service.js

### Phase 2.2 - Extraction Pure
- [ ] Extraire l'appel API vers `fetchProductionData()`
- [ ] Extraire la validation des données
- [ ] Extraire la fusion avec cache vers `_mergeWithRecentCache()`
- [ ] Implémenter la mise en cache
- [ ] Émettre les événements appropriés

### Phase 2.3 - Intégration
- [ ] Modifier `loadProductionData()` pour utiliser data-service
- [ ] Tester en isolation (mock API)
- [ ] Tester en intégration (API réelle)
- [ ] Vérifier aucune régression UI

### Phase 2.4 - Cleanup
- [ ] Supprimer le code dupliqué de app.js
- [ ] Documenter les changements
- [ ] Commit sémantique
- [ ] Mise à jour de la documentation

---

## 🧪 TESTS À CRÉER

### Tests unitaires data-service.js

```javascript
// data-service.test.js
describe('DataService.fetchProductionData', () => {
  test('should fetch data successfully', async () => {
    // Mock fetch
    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({
          success: true,
          data: [{ hour: '08:00', team: 1, quantity_produced: 2400 }]
        })
      })
    );
    
    const data = await dataService.fetchProductionData('2025-10-31', 'all');
    
    expect(data).toHaveLength(1);
    expect(data[0].hour).toBe('08:00');
  });

  test('should handle 503 error with cache fallback', async () => {
    global.fetch = jest.fn(() =>
      Promise.resolve({ ok: false, status: 503 })
    );
    
    // Mock cache
    cacheService.get = jest.fn(() => [{ hour: '08:00' }]);
    
    const data = await dataService.fetchProductionData('2025-10-31', 'all');
    
    expect(cacheService.get).toHaveBeenCalled();
    expect(data).toHaveLength(1);
  });

  test('should emit data:loaded event', async () => {
    const eventSpy = jest.fn();
    eventBus.on('data:loaded', eventSpy);
    
    await dataService.fetchProductionData('2025-10-31', 'all');
    
    expect(eventSpy).toHaveBeenCalled();
  });
});
```

---

## 📊 MÉTRIQUES DE SUCCÈS

### Avant Extraction
- **app.js**: 14,280 lignes
- **loadProductionData()**: ~95 lignes (mélange DATA + UI)
- **Couplage**: Fort (tout dans Dashboard)

### Après Extraction
- **app.js**: ~14,200 lignes (-80 lignes)
- **loadProductionData()**: ~30 lignes (UI uniquement)
- **data-service.js**: +65 lignes (logique DATA pure)
- **Couplage**: Faible (Event-Driven)

### Validation
- ✅ Aucune régression fonctionnelle
- ✅ Événements `data:loaded` émis correctement
- ✅ Cache fonctionne en cas d'erreur 503
- ✅ Tests unitaires passent à 100%

---

## 🚀 PROCHAINES ÉTAPES

1. **Créer un backup de app.js**
   ```bash
   cp public/static/app.js public/static/app.js.backup-phase2
   ```

2. **Implémenter `fetchProductionData()` dans data-service.js**

3. **Extraire les méthodes auxiliaires**:
   - `_mergeWithRecentCache()` (fusion cache local)
   - `_validateProductionData()` (validation)
   - `_handleD1Consistency()` (cohérence D1)

4. **Modifier app.js pour utiliser data-service**

5. **Tester en isolation puis en intégration**

6. **Commit et tag v4.0.0-alpha.1**

---

**Créé le**: 2025-10-31  
**Prochaine session**: Implémentation de l'extraction  
**Durée estimée**: 2-3 heures
