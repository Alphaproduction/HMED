# 📦 App Modulaire - Architecture v9.2.5

## 🎯 Vue d'Ensemble

Cette architecture modulaire divise le fichier monolithique `app.js` (722 Ko, 17457 lignes) en modules réutilisables.

---

## 📁 Structure

```
app/
├── index.js                    # Point d'entrée principal
├── core/
│   └── dashboard.js            # Classe ProductionDashboard (16k lignes)
├── modules/                    # Modules fonctionnels (déjà existants)
│   ├── production-calculations.js
│   ├── production-chart.js
│   ├── time-utils.js
│   └── ...
└── utils/                      # Utilitaires partagés
    ├── logger.js               # Système de logs
    ├── date-helpers.js         # Manipulation de dates
    └── api-client.js           # Client API (déjà existant)
```

---

## 🔧 Modules Extraits

### 1. Utils

#### `utils/logger.js`
Système de logs avec niveaux de verbosité.

```javascript
import { logger } from './utils/logger.js';

logger.debug('Message de debug');  // Seulement en dev
logger.info('Message info');       // Toujours affiché
logger.warn('Attention !');
logger.error('Erreur !');
```

#### `utils/date-helpers.js`
Utilitaires pour dates et parsing.

```javascript
import * as DateHelpers from './utils/date-helpers.js';

const today = DateHelpers.getLocalDateString();  // "2025-11-21"
const value = DateHelpers.safeParseValue("1,500");  // 1500
const num = DateHelpers.toNumber("00");  // 0
const friday = DateHelpers.isFriday("2025-11-21");  // true/false
```

#### `utils/api-client.js` (déjà existant)
Client API avec retry automatique.

```javascript
import { apiClient } from './utils/api-client.js';

const data = await apiClient.get('/api/production/2025-11-21/1');
await apiClient.post('/api/production', { ... });
```

---

### 2. Core

#### `core/dashboard.js`
Classe principale `ProductionDashboard` (~16k lignes).

```javascript
import { ProductionDashboard } from './core/dashboard.js';

const dashboard = new ProductionDashboard();
dashboard.init();
dashboard.loadProductionData();
```

**Méthodes principales**:
- `init()` - Initialiser le dashboard
- `loadProductionData()` - Charger données D1
- `displayProductionData()` - Afficher dans UI
- `saveRowData()` - Sauvegarder une ligne
- `calculateAllMetrics()` - Calculer TRS/TRG
- `updateTRSGauges()` - Mettre à jour jauges

---

### 3. Modules (déjà existants)

#### `modules/production-calculations.js`
Calculs TRS/TRG/Downtime.

```javascript
import * as ProductionCalc from './modules/production-calculations.js';

const metrics = ProductionCalc.calculateTRSMetrics(tableData, hourlyTarget);
const downtime = ProductionCalc.calculateDowntime(produced, hour, target);
```

#### `modules/production-chart.js`
Gestionnaire de graphiques Chart.js.

```javascript
import { ProductionChart } from './modules/production-chart.js';

const chart = new ProductionChart('productionChart');
chart.loadDataFromContext();
```

---

## 🚀 Utilisation

### Import Classique (app.js ancien)

```html
<!-- Méthode ancienne (monolithique) -->
<script src="/static/app.js"></script>
<script>
  const dashboard = new ProductionDashboard();
</script>
```

### Import Modulaire (NOUVEAU)

```html
<!-- Méthode modulaire (ES6) -->
<script type="module">
  import { ProductionDashboard, logger } from '/static/app/index.js';
  
  logger.info('Application démarrée');
  const dashboard = new ProductionDashboard();
  dashboard.init();
</script>
```

### Compatibilité

L'architecture est **rétrocompatible**. Le fichier `app.js` existe toujours et fonctionne, mais charge maintenant les modules.

---

## 📊 Bénéfices

### Performance
- ✅ **Cache granulaire**: Modules séparés = cache par module
- ✅ **Lazy loading**: Charger uniquement ce qui est nécessaire
- ✅ **Hot reload**: Modifications ciblées, pas de reload complet

### Maintenabilité
- ✅ **Code organisé**: Responsabilités séparées
- ✅ **Tests unitaires**: Modules isolés testables
- ✅ **Debugging**: Stack traces plus claires

### Build
- ✅ **Build plus rapide**: Modules en cache
- ✅ **Tree-shaking**: Élimination code mort
- ✅ **Code splitting**: Bundles optimisés

---

## 🔄 Migration Progressive

### Phase 1 ✅ (v9.2.5)
- Structure répertoires créée
- Wrapper modulaire fonctionnel

### Phase 2.1 ✅ (v9.2.5)
- `utils/logger.js` extrait
- `utils/date-helpers.js` extrait

### Phase 2.2 🔄 (En cours)
- `modules/chart-manager.js` (déjà existant)
- `modules/alert-manager.js` (à extraire)

### Phase 2.3 ✅ (v9.2.5)
- `core/dashboard.js` extrait (16k lignes)
- Point d'entrée `app/index.js` refactorisé

### Phase 3 🔄 (Prochaine)
- Extraire template backend (`src/templates/main.tsx`)
- Simplifier `src/index.tsx`

---

## 🧪 Tests

### Vérifier que les modules se chargent

```javascript
// Dans la console navigateur
console.log(window.logger);         // Object { debug, info, ... }
console.log(window.getLocalDateString()); // "2025-11-21"
console.log(window.dashboard);       // ProductionDashboard { ... }
```

### Tester import ES6

```javascript
import('./app/index.js').then(module => {
  console.log('Modules:', module.AppConfig.modules);
  console.log('Version:', module.AppConfig.version);
});
```

---

## 📝 Notes Techniques

### Compatibilité Navigateurs

Les modules ES6 nécessitent:
- Chrome 61+
- Firefox 60+
- Safari 11+
- Edge 16+

Fallback pour navigateurs anciens:
```html
<script type="module" src="/static/app/index.js"></script>
<script nomodule src="/static/app.js"></script>
```

### Import Maps (Optionnel)

Simplifier les imports avec Import Maps:

```html
<script type="importmap">
{
  "imports": {
    "app/": "/static/app/",
    "utils/": "/static/app/utils/",
    "core/": "/static/app/core/"
  }
}
</script>
```

Utilisation:
```javascript
import { logger } from 'utils/logger.js';
import { ProductionDashboard } from 'core/dashboard.js';
```

---

## 🐛 Dépannage

### Module non trouvé
**Erreur**: `Failed to load module script: Expected a JavaScript module script`

**Solution**: Vérifier que le chemin est correct et le fichier existe.

### Import circulaire
**Erreur**: `Circular dependency detected`

**Solution**: Refactoriser pour éviter imports circulaires. Utiliser injection de dépendances.

### Variable globale indéfinie
**Erreur**: `window.something is not defined`

**Solution**: S'assurer que le module expose la variable globalement:
```javascript
window.something = something;
```

---

## 📈 Prochaines Optimisations

- [ ] Bundler (Rollup/esbuild) pour production
- [ ] Tree-shaking automatique
- [ ] Minification par module
- [ ] Code splitting dynamique
- [ ] Service Worker pour cache
- [ ] Preload/Prefetch modules critiques

---

**Architecture modulaire Phase 2 complétée ! 🚀**
