# 📦 Modules JavaScript - Guide de Contribution

## 🎯 Objectif

Ce dossier contient les **modules réutilisables** de l'application. Tous les modules suivent les principes **SOLID** et sont conçus comme des **fonctions pures** sans effets de bord.

---

## 📚 Modules Disponibles

### `production-calculations.js` ⭐ **MODULE CENTRAL**

**Fonctions de calcul pour la production - SOURCE UNIQUE DE VÉRITÉ**

#### Fonctions Exportées

| Fonction | Description | Paramètres | Retour |
|----------|-------------|------------|--------|
| `calculateDowntime()` | Calcule le temps d'arrêt en minutes | `(quantityProduced, hour, target, isBreakHour)` | `number` |
| `isBreakTime()` | Vérifie si une heure est une pause | `(hour)` | `boolean` |
| `calculatePerformance()` | Calcule la performance en % | `(quantityProduced, target)` | `number` |
| `getTheoreticalTargetForHour()` | Objectif théorique avec pauses | `(target, isBreakHour)` | `number` |
| `calculateConformityRate()` | Taux de conformité | `(compliant, produced)` | `number` |
| `calculateEfficiency()` | Efficacité de production | `(produced, theoretical)` | `number` |

#### ✅ Utilisation Correcte

```javascript
// ✅ IMPORT MODULE (pour modules ES6)
import * as ProductionCalc from './modules/production-calculations.js';

// Utilisation
const downtime = ProductionCalc.calculateDowntime(2000, '10:00', 2400, true);
const isBreak = ProductionCalc.isBreakTime('10:00'); // true
```

```javascript
// ✅ IMPORT NOMMÉ (pour modules ES6)
import { calculateDowntime, isBreakTime } from './modules/production-calculations.js';

// Utilisation
const downtime = calculateDowntime(2000, '10:00', 2400, true);
const isBreak = isBreakTime('10:00'); // true
```

#### ❌ À Éviter

```javascript
// ❌ NE PAS DUPLIQUER - Utiliser le module centralisé
function calculateDowntime(qty, hour) {
  // Code dupliqué...
}

// ❌ NE PAS CRÉER DE FONCTION LOCALE SI ELLE EXISTE DÉJÀ
const isBreakTime = (hour) => {
  return ['10:00', '17:00'].includes(hour);
};

// ✅ UTILISER L'IMPORT À LA PLACE
import { isBreakTime } from './modules/production-calculations.js';
```

---

### `time-utils.js`

Fonctions utilitaires pour la gestion du temps.

#### Fonctions Exportées

- `formatTime()` - Formate une date/heure
- `parseHour()` - Parse une heure au format "HH:00"
- `isValidDate()` - Valide une date

---

### `ai-solutions.js`

Intégration avec l'IA pour suggestions contextuelles.

---

### `html-generators.js`

Génération de HTML dynamique pour les composants UI.

---

### `validators.js`

Validation des données utilisateur.

---

## 🔧 Bonnes Pratiques

### 1. Fonctions Pures

Toutes les fonctions doivent être **pures** :
- ✅ Pas d'effets de bord
- ✅ Retour déterministe (même entrée → même sortie)
- ✅ Pas de modification de variables globales
- ✅ Pas d'accès au DOM

```javascript
// ✅ BON - Fonction pure
export function calculateTotal(a, b) {
  return a + b;
}

// ❌ MAUVAIS - Effet de bord
let total = 0;
export function addToTotal(value) {
  total += value; // Modifie variable globale
  return total;
}
```

### 2. Documentation JSDoc

Toutes les fonctions exportées doivent avoir une documentation JSDoc :

```javascript
/**
 * Calcule le temps d'arrêt en minutes
 * @param {number} quantityProduced - Quantité produite pendant l'heure
 * @param {string|null} hour - Heure au format "HH:00" ou "HHh-HHh"
 * @param {number} theoreticalHourlyTarget - Objectif horaire théorique (défaut: 2400)
 * @param {boolean} isBreakHour - Si true, divise le temps par 2 (défaut: false)
 * @returns {number} - Temps d'arrêt en minutes
 * @example
 * calculateDowntime(2000, '10:00', 2400, true); // 10 minutes
 */
export function calculateDowntime(quantityProduced, hour = null, theoreticalHourlyTarget = 2400, isBreakHour = false) {
  // ...
}
```

### 3. Tests Unitaires

Chaque fonction doit avoir des tests unitaires dans `/tests/unit/` :

```javascript
// tests/unit/production-calculations.test.js
import { calculateDowntime, isBreakTime } from '../../public/static/modules/production-calculations.js';

describe('calculateDowntime', () => {
  test('Calcule correctement le downtime pour une heure normale', () => {
    expect(calculateDowntime(2400, '08:00', 2400, false)).toBe(0);
  });
  
  test('Calcule correctement le downtime pour une pause', () => {
    expect(calculateDowntime(1200, '10:00', 2400, true)).toBe(0);
  });
});
```

### 4. Éviter les Duplications

Avant de créer une nouvelle fonction :
1. 🔍 Vérifiez si elle existe déjà dans un module
2. 📖 Consultez ce README
3. 🔄 Réutilisez l'existant au lieu de dupliquer

---

## 🚫 Anti-Patterns à Éviter

### ❌ Duplication de Code

```javascript
// ❌ MAUVAIS - Duplication dans plusieurs fichiers
// app.js
function calculateDowntime(qty, hour) { /* ... */ }

// aic-report.js
function calculateDowntime(qty, hour) { /* ... */ }

// ✅ BON - Importer depuis le module centralisé
import { calculateDowntime } from './modules/production-calculations.js';
```

### ❌ Fonctions avec Effets de Bord

```javascript
// ❌ MAUVAIS
export function updateProduction(qty) {
  document.getElementById('total').innerText = qty; // Accès DOM
  localStorage.setItem('qty', qty); // Effet de bord
  return qty;
}

// ✅ BON - Séparation des responsabilités
export function calculateTotal(qty) {
  return qty; // Fonction pure
}

// Ailleurs (dans un contrôleur)
const total = calculateTotal(qty);
document.getElementById('total').innerText = total;
localStorage.setItem('qty', total);
```

### ❌ Dépendances Circulaires

```javascript
// ❌ MAUVAIS
// module-a.js
import { funcB } from './module-b.js';

// module-b.js
import { funcA } from './module-a.js'; // Dépendance circulaire !

// ✅ BON - Extraire dans un 3ème module
// module-shared.js
export function sharedFunc() { /* ... */ }

// module-a.js
import { sharedFunc } from './module-shared.js';

// module-b.js
import { sharedFunc } from './module-shared.js';
```

---

## 📊 Statistiques des Modules

| Module | Fonctions | Tests | Coverage |
|--------|-----------|-------|----------|
| `production-calculations.js` | 8 | 20+ | 95% |
| `time-utils.js` | 5 | 15+ | 90% |
| `ai-solutions.js` | 3 | 10+ | 85% |
| `html-generators.js` | 6 | 12+ | 80% |
| `validators.js` | 4 | 8+ | 90% |

---

## 🔄 Migration Legacy → Modules

Si vous trouvez du code legacy (non modulaire), suivez ce processus :

1. **Identifier la duplication**
   ```bash
   grep -r "function calculateDowntime" --include="*.js" public/static/
   ```

2. **Vérifier si la fonction existe dans un module**
   ```bash
   grep "calculateDowntime" public/static/modules/production-calculations.js
   ```

3. **Remplacer par l'import**
   ```javascript
   // Remplacer
   function calculateDowntime(qty, hour) { /* ... */ }
   
   // Par
   import { calculateDowntime } from './modules/production-calculations.js';
   ```

4. **Tester**
   ```bash
   npm run test:unit
   ```

5. **Commit**
   ```bash
   git add .
   git commit -m "refactor: Utiliser module centralisé calculateDowntime"
   ```

---

## 🆘 Support

Si vous avez des questions sur l'utilisation des modules :
1. Consultez ce README
2. Consultez les tests unitaires dans `/tests/unit/`
3. Consultez le code source des modules avec JSDoc

---

## 📝 Changelog

### v3.5.1 (2025-10-31)
- ✅ Création de ce guide
- ✅ Documentation des fonctions centralisées
- ✅ Ajout des bonnes pratiques

### v3.5.0 (2025-10-31)
- ✅ Module `production-calculations.js` consolidé
- ✅ Suppression des duplications dans `app.js`

---

**Dernier commit** : v3.5.1  
**Auteur** : Équipe Development  
**Date** : 2025-10-31
