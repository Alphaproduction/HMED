# 📋 Plan de Refactoring - Architecture Modulaire

## 🎯 Objectif

Diviser les fichiers monolithiques en modules ES6 pour:
- ✅ Builds plus rapides
- ✅ Cache navigateur efficace
- ✅ Code plus maintenable
- ✅ Debugging facilité

---

## 📊 État Actuel

### Backend (src/)
```
src/index.tsx ━━━━━━━━━━━━━━━━━━ 249 Ko (5779 lignes)
├── ✅ routes/ (déjà modularisé)
│   ├── production.ts
│   ├── justification.ts
│   ├── history.ts
│   ├── aic.ts
│   └── audit.ts
└── ❌ Template HTML inline (4741 lignes)
```

### Frontend (public/static/)
```
app.js ━━━━━━━━━━━━━━━━━━━━━━━ 722 Ko (17000+ lignes)
├── ❌ ProductionDashboard class (~10000 lignes)
├── ❌ Helper functions (~5000 lignes)
└── ❌ Event handlers (~2000 lignes)
```

---

## 🔧 Phase 1: Préparation (COMPLÉTÉ ✅)

### 1.1 Structure Répertoires
```
public/static/app/
├── index.js          ✅ Entry point modulaire
├── core/             ✅ Créé (vide)
├── modules/          ✅ Créé (vide)
└── utils/            ✅ Créé (vide)
```

### 1.2 Wrapper Modulaire
- ✅ `app/index.js` créé
- ✅ Import dynamique app.js
- ✅ Event 'app-ready'

---

## 🔧 Phase 2: Extraction Progressive (TODO)

### 2.1 Utilitaires (Priorité: HAUTE)
**Cible**: `app/utils/` (~50 Ko)

```javascript
// app/utils/logger.js
export const logger = { ... }

// app/utils/api-client.js
export const apiClient = { ... }

// app/utils/date-helpers.js
export function getLocalDateString() { ... }
```

**Impact**: -7% taille app.js

---

### 2.2 Modules Indépendants (Priorité: HAUTE)
**Cible**: `app/modules/` (~150 Ko)

```javascript
// app/modules/chart-manager.js
export class ChartManager { ... }

// app/modules/trs-gauge.js
export class TRSGaugeManager { ... }

// app/modules/alert-manager.js
export class AlertManager { ... }
```

**Impact**: -20% taille app.js

---

### 2.3 Dashboard Core (Priorité: MOYENNE)
**Cible**: `app/core/` (~400 Ko)

```javascript
// app/core/dashboard.js
import { ChartManager } from '../modules/chart-manager.js'
import { apiClient } from '../utils/api-client.js'

export class ProductionDashboard {
  constructor() {
    this.chart = new ChartManager()
    // ...
  }
}
```

**Impact**: -55% taille app.js

---

### 2.4 Entry Point Final (Priorité: BASSE)
**Cible**: `app/index.js` (~50 lignes)

```javascript
// app/index.js (version finale)
import { ProductionDashboard } from './core/dashboard.js'
import { AppConfig } from './config.js'

console.log(`📦 [APP v${AppConfig.version}] Initialisation...`)

window.dashboard = new ProductionDashboard()
window.dispatchEvent(new CustomEvent('app-ready'))
```

**Impact**: app.js réduit à ~120 Ko (restant non-modularisable)

---

## 🔧 Phase 3: Backend Template (TODO)

### 3.1 Extraire HTML Template
**Cible**: `src/templates/main.tsx` (~4000 lignes)

```typescript
// src/templates/main.tsx
export function MainTemplate(props: { version: string }) {
  return (
    <html lang="fr">
      <head>
        <title>Tableau de Production</title>
        {/* ... */}
      </head>
      <body>
        {/* ... */}
      </body>
    </html>
  )
}

// src/index.tsx (simplifié)
import { MainTemplate } from './templates/main'

app.get('/', (c) => {
  return c.render(<MainTemplate version={APP_VERSION} />)
})
```

**Impact**: index.tsx réduit à ~1000 lignes

---

## 📈 Bénéfices Attendus

### Build Performance
| Fichier | AVANT | APRÈS Phase 2 | APRÈS Phase 3 | Gain |
|---------|-------|---------------|---------------|------|
| **app.js** | 722 Ko | ~520 Ko | ~120 Ko | **-83%** |
| **index.tsx** | 249 Ko | 249 Ko | ~50 Ko | **-80%** |
| **Build Time** | 7+ min | ~3 min | ~1 min | **-85%** |

### Runtime Performance
- ✅ **Cache navigateur**: Modules séparés = cache granulaire
- ✅ **Lazy loading**: Modules chargés à la demande
- ✅ **Hot reload**: Modifications ciblées, pas de reload complet

### Developer Experience
- ✅ **Maintenabilité**: Code organisé par responsabilité
- ✅ **Debugging**: Stack traces plus claires
- ✅ **Tests**: Modules isolés testables unitairement

---

## 🚀 Stratégie de Migration

### Approche Progressive (RECOMMANDÉ)
1. ✅ **Phase 1**: Structure + Wrapper (FAIT)
2. 🔄 **Phase 2.1**: Extraire utilitaires (2-3h)
3. 🔄 **Phase 2.2**: Extraire modules indépendants (4-5h)
4. 🔄 **Phase 2.3**: Refactor dashboard core (1-2 jours)
5. 🔄 **Phase 3**: Extraire template backend (3-4h)

### Tests à Chaque Phase
- ✅ Build passe
- ✅ Service démarre
- ✅ Frontend fonctionne
- ✅ Pas de régression fonctionnelle

---

## 📝 Notes Techniques

### Compatibilité Modules ES6
```html
<!-- Dans index.tsx -->
<script type="module" src="/static/app/index.js"></script>

<!-- Fallback pour navigateurs anciens -->
<script nomodule src="/static/app.js"></script>
```

### Import Maps (Optionnel)
```html
<script type="importmap">
{
  "imports": {
    "app/": "/static/app/",
    "modules/": "/static/modules/"
  }
}
</script>
```

### Build Tool (Futur)
- Considérer **Rollup** ou **esbuild** pour bundling
- Tree-shaking automatique des modules inutilisés
- Minification plus agressive

---

## ✅ Checklist Implémentation

### Phase 1 (Préparation)
- [x] Créer structure `app/`
- [x] Créer wrapper `app/index.js`
- [x] Documenter plan (ce fichier)

### Phase 2.1 (Utilitaires)
- [ ] Extraire `logger.js`
- [ ] Extraire `api-client.js`
- [ ] Extraire `date-helpers.js`
- [ ] Tester imports
- [ ] Mettre à jour app.js

### Phase 2.2 (Modules)
- [ ] Extraire `ChartManager`
- [ ] Extraire `TRSGaugeManager`
- [ ] Extraire `AlertManager`
- [ ] Tester intégration
- [ ] Mettre à jour app.js

### Phase 2.3 (Dashboard Core)
- [ ] Refactor `ProductionDashboard`
- [ ] Séparer event handlers
- [ ] Tester fonctionnalités complètes

### Phase 3 (Backend)
- [ ] Extraire template JSX
- [ ] Créer `templates/main.tsx`
- [ ] Simplifier `index.tsx`
- [ ] Tester rendu HTML

---

**Statut Global**: Phase 1 COMPLÉTÉE ✅ | Prêt pour Phase 2
