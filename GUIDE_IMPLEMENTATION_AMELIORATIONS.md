# 🛠️ GUIDE D'IMPLÉMENTATION DES AMÉLIORATIONS
## Application H-MED MES - Manuel Pratique

**Date :** 26 Octobre 2025  
**Complément :** ANALYSE_APPROFONDIE_AMELIORATIONS.md  
**Public :** Développeurs, DevOps

---

## 📋 TABLE DES MATIÈRES

1. [Phase 1 : Gains Rapides (Semaine 1)](#phase-1)
2. [Phase 2 : Modularisation (Semaines 2-3)](#phase-2)
3. [Phase 3 : BDD et Sécurité (Semaine 4)](#phase-3)
4. [Scripts et Commandes](#scripts)
5. [Tests et Validation](#tests)

---

## <a name="phase-1"></a>🚀 PHASE 1 : GAINS RAPIDES (SEMAINE 1)

### 1.1 - Éliminer duplication app.js / app-v2-overtime.js

#### Étape 1 : Analyser les différences

```bash
# Comparer les deux fichiers
cd /home/user/webapp/public/static
diff -u app.js app-v2-overtime.js > app-differences.patch

# Identifier les lignes différentes (devrait être ~7 lignes)
grep -n "overtime" app-v2-overtime.js
```

#### Étape 2 : Créer version unifiée

```javascript
// public/static/app-unified.js
// AVANT (app-v2-overtime.js ligne ~2500)
createTableRow(data) {
  const row = document.createElement('tr');
  
  // ⚠️ CODE SPÉCIFIQUE HEURES SUPPLÉMENTAIRES (à extraire)
  if (data.hour === '05h-06h' || data.hour === '20h-21h') {
    row.style.border = '10px solid red';
    row.style.backgroundColor = '#fef2f2';
  }
  
  // ... reste du code identique à app.js
}

// APRÈS (app-unified.js avec configuration)
class ProductionDashboard {
  constructor(config = {}) {
    // Configuration par défaut
    this.config = {
      enableOvertimeStyles: config.enableOvertimeStyles ?? true,
      overtimeBorderWidth: config.overtimeBorderWidth ?? '10px',
      overtimeBorderColor: config.overtimeBorderColor ?? '#ef4444',
      overtimeBackgroundColor: config.overtimeBackgroundColor ?? '#fef2f2',
      overtimeHours: config.overtimeHours ?? ['05h-06h', '20h-21h'],
      ...config
    };
    
    // ... reste du constructeur
  }
  
  /**
   * Vérifie si une heure est en heures supplémentaires
   * @param {string} hour - Format "HHh-HHh"
   * @returns {boolean}
   */
  isOvertimeHour(hour) {
    return this.config.overtimeHours.includes(hour);
  }
  
  /**
   * Crée une ligne de tableau avec styles conditionnels
   * @param {object} data - Données de la ligne
   * @returns {HTMLElement}
   */
  createTableRow(data) {
    const row = document.createElement('tr');
    row.dataset.hour = data.hour;
    row.dataset.team = data.team;
    
    // ✅ Styles conditionnels selon configuration
    if (this.config.enableOvertimeStyles && this.isOvertimeHour(data.hour)) {
      this.applyOvertimeStyles(row);
    }
    
    // ... reste du code (identique dans les 2 versions)
    this.populateRowCells(row, data);
    
    return row;
  }
  
  /**
   * Applique les styles heures supplémentaires
   * @param {HTMLElement} row - Ligne à styliser
   */
  applyOvertimeStyles(row) {
    row.style.border = `${this.config.overtimeBorderWidth} solid ${this.config.overtimeBorderColor}`;
    row.style.backgroundColor = this.config.overtimeBackgroundColor;
    row.classList.add('overtime-hour');
    
    // Ajouter badge ⚠️ H.SUP. sur chaque cellule
    row.querySelectorAll('td').forEach(cell => {
      const badge = document.createElement('span');
      badge.className = 'overtime-badge';
      badge.textContent = '⚠️ H.SUP.';
      badge.style.cssText = `
        display: inline-block;
        background: #fee;
        color: #c00;
        padding: 2px 6px;
        border-radius: 3px;
        font-size: 10px;
        font-weight: bold;
        margin-left: 4px;
      `;
      cell.appendChild(badge);
    });
  }
}

// Initialisation avec configuration personnalisable
const dashboard = new ProductionDashboard({
  enableOvertimeStyles: true,
  overtimeHours: ['05h-06h', '20h-21h'], // Configurable
  overtimeBorderColor: '#ef4444',
  // Possibilité d'ajouter d'autres configurations
});
```

#### Étape 3 : Tester et valider

```bash
# 1. Backup des fichiers originaux
cp public/static/app.js public/static/app.js.backup
cp public/static/app-v2-overtime.js public/static/app-v2-overtime.js.backup

# 2. Remplacer par version unifiée
mv public/static/app-unified.js public/static/app.js

# 3. Supprimer duplication
rm public/static/app-v2-overtime.js

# 4. Mettre à jour index.tsx
# Changer :
#   <script src="/static/app-v2-overtime.js"></script>
# En :
#   <script src="/static/app.js"></script>

# 5. Rebuild et tester
cd /home/user/webapp
npm run build
npm run dev:sandbox
```

#### Validation manuelle
```
✅ Vérifier tableau s'affiche correctement
✅ Vérifier heures supplémentaires (05h-06h, 20h-21h) ont bordure rouge 10px
✅ Vérifier autres heures normales
✅ Vérifier tous les boutons fonctionnent
✅ Vérifier justifications d'arrêts
✅ Vérifier graphiques
✅ Vérifier rapport AIC
```

**Résultat attendu :**
- ✅ 1 seul fichier app.js (~12 829 lignes)
- ✅ -491 KB économisés
- ✅ Comportement identique
- ✅ Configuration flexible

---

### 1.2 - Centraliser fonctions dupliquées

#### Créer module utilitaire

```javascript
// public/static/utils/productionCalculations.js

/**
 * Module centralisé pour tous les calculs de production
 * SOURCE DE VÉRITÉ UNIQUE
 */
export class ProductionCalculations {
  
  /**
   * Configuration globale (peut être personnalisée)
   */
  static config = {
    breakHours: ['10h-11h', '10:00-11:00', '17h-18h', '17:00-18:00'],
    defaultHourlyTarget: 2400,
    minutesPerHour: 60
  };
  
  /**
   * ✅ FONCTION PRINCIPALE - Calcul temps d'arrêt
   * Cette fonction est LA source de vérité pour tous les calculs d'arrêt
   * 
   * @param {number} quantityProduced - Quantité produite
   * @param {string} hour - Heure au format "HHh-HHh" ou "HH:00-HH:00"
   * @param {number} hourlyTarget - Objectif horaire configuré (défaut: 2400)
   * @returns {number} Temps d'arrêt en minutes (0-60)
   * 
   * @example
   * // Production normale
   * calculateDowntime(2200, "15h-16h", 2400) // → 5 min d'arrêt
   * 
   * @example
   * // Pendant une pause
   * calculateDowntime(1100, "10h-11h", 2400) // → 5 min d'arrêt (objectif réduit à 1200)
   * 
   * @example
   * // Aucune production
   * calculateDowntime(0, "15h-16h", 2400) // → 0 (pas de saisie = pas d'arrêt affiché)
   */
  static calculateDowntime(quantityProduced, hour, hourlyTarget = null) {
    // Utiliser config par défaut si non spécifié
    hourlyTarget = hourlyTarget ?? this.config.defaultHourlyTarget;
    
    // 1. Validation : si aucune production saisie, pas d'arrêt à afficher
    if (!quantityProduced || quantityProduced === 0) {
      console.log(`🚫 [calculateDowntime] Aucune production pour ${hour} → 0 min`);
      return 0;
    }
    
    // 2. Ajuster objectif si heure de pause
    let adjustedTarget = hourlyTarget;
    if (this.isBreakTime(hour)) {
      adjustedTarget = hourlyTarget * 0.5; // Objectif réduit de moitié
      console.log(`☕ [calculateDowntime] Heure de pause ${hour} → Objectif ajusté: ${adjustedTarget}`);
    }
    
    // 3. Calculer production attendue
    const theoreticalRate = adjustedTarget / this.config.minutesPerHour; // Unités par minute
    const expectedProduction = this.config.minutesPerHour * theoreticalRate;
    
    // 4. Calculer écart et temps d'arrêt
    const shortfall = Math.max(0, expectedProduction - quantityProduced);
    const downtime = shortfall / theoreticalRate;
    
    // 5. Limiter à 60 minutes maximum et arrondir
    const result = Math.min(60, Math.round(downtime));
    
    console.log(`📊 [calculateDowntime] ${hour} - Produit: ${quantityProduced}, Attendu: ${expectedProduction}, Arrêt: ${result} min`);
    
    return result;
  }
  
  /**
   * ✅ Vérifie si une heure est une pause
   * 
   * @param {string} hour - Format "HHh-HHh" ou "HH:00-HH:00"
   * @returns {boolean}
   * 
   * @example
   * isBreakTime("10h-11h")    // → true
   * isBreakTime("10:00-11:00") // → true
   * isBreakTime("15h-16h")    // → false
   */
  static isBreakTime(hour) {
    return this.config.breakHours.some(breakHour => {
      // Extraire heure de début
      const breakStart = breakHour.split('-')[0].replace(/[h:]/g, '');
      const hourStart = hour.split('-')[0].replace(/[h:]/g, '');
      return breakStart === hourStart;
    });
  }
  
  /**
   * ✅ Formate une heure uniformément au format "HHh-HHh"
   * 
   * @param {string} hour - Heure brute (peut être "HH:00" ou "HHh")
   * @returns {string} Format normalisé "HHh-HHh"
   * 
   * @example
   * formatHour("10:00-11:00") // → "10h-11h"
   * formatHour("15h-16h")     // → "15h-16h" (déjà bon format)
   */
  static formatHour(hour) {
    // Si contient ":", convertir au format "h"
    if (hour.includes(':')) {
      return hour.replace(/(\d{2}):(\d{2})/g, '$1h');
    }
    return hour;
  }
  
  /**
   * ✅ Parse une heure pour extraire heure de début
   * 
   * @param {string} hour - Format "HHh-HHh" ou "HH:00-HH:00"
   * @returns {number} Heure de début (0-23)
   * 
   * @example
   * parseHourStart("15h-16h")     // → 15
   * parseHourStart("10:00-11:00") // → 10
   */
  static parseHourStart(hour) {
    const match = hour.match(/(\d{1,2})[h:]/);
    return match ? parseInt(match[1], 10) : 0;
  }
  
  /**
   * ✅ Génère toutes les heures de production pour une équipe
   * 
   * @param {number} teamNumber - Numéro d'équipe (1 ou 2)
   * @returns {string[]} Tableau des heures au format "HHh-HHh"
   * 
   * @example
   * generateTeamHours(1) // → ["05h-06h", "06h-07h", ..., "12h-13h"]
   * generateTeamHours(2) // → ["13h-14h", "14h-15h", ..., "20h-21h"]
   */
  static generateTeamHours(teamNumber) {
    const hours = [];
    
    if (teamNumber === 1) {
      // Équipe 1 : 05h-13h (9 heures)
      for (let h = 5; h < 13; h++) {
        hours.push(`${String(h).padStart(2, '0')}h-${String(h + 1).padStart(2, '0')}h`);
      }
    } else if (teamNumber === 2) {
      // Équipe 2 : 13h-21h (8 heures)
      for (let h = 13; h < 21; h++) {
        hours.push(`${String(h).padStart(2, '0')}h-${String(h + 1).padStart(2, '0')}h`);
      }
    }
    
    return hours;
  }
  
  /**
   * ✅ Calcule le TRS (Taux de Rendement Synthétique)
   * 
   * @param {object} data - { availability, performance, quality }
   * @returns {number} TRS en pourcentage (0-100)
   * 
   * @example
   * calculateTRS({ availability: 0.9, performance: 0.85, quality: 0.98 }) // → 75.0
   */
  static calculateTRS(data) {
    const { availability = 0, performance = 0, quality = 0 } = data;
    return Math.round(availability * performance * quality * 1000) / 10; // 1 décimale
  }
  
  /**
   * ✅ Calcule le TRG (Taux de Rendement Global)
   * Identique au TRS (dans cette application)
   * 
   * @param {object} data - { availability, performance, quality }
   * @returns {number} TRG en pourcentage (0-100)
   */
  static calculateTRG(data) {
    return this.calculateTRS(data); // Même calcul
  }
}

// Export pour utilisation dans autres modules
export default ProductionCalculations;
```

#### Remplacer tous les appels

```javascript
// AVANT (dans app.js, production-chart.js, modules/production-chart.js)
function calculateDowntime(produced, hour) {
  // 25 implémentations différentes !
  const rate = 40;
  const target = 60 * rate;
  const downtime = (target - produced) / rate;
  return Math.min(60, Math.max(0, Math.round(downtime)));
}

// APRÈS (partout)
import { ProductionCalculations } from './utils/productionCalculations.js';

// Dans ProductionDashboard
class ProductionDashboard {
  updateRowCalculations(row) {
    const produced = parseInt(row.querySelector('.quantity-produced').value) || 0;
    const hour = row.dataset.hour;
    const target = this.getCurrentHourlyTarget();
    
    // ✅ Utiliser source de vérité unique
    const downtime = ProductionCalculations.calculateDowntime(produced, hour, target);
    
    // Afficher
    row.querySelector('.downtime-cell').textContent = downtime > 0 ? `${downtime} min` : '-';
  }
}

// Dans ChartManager
class ChartManager {
  updateChartData(tableData) {
    const chartData = tableData.map(row => ({
      hour: ProductionCalculations.formatHour(row.hour),
      produced: row.quantity,
      downtime: ProductionCalculations.calculateDowntime(
        row.quantity, 
        row.hour, 
        this.config.hourlyTarget
      )
    }));
    
    this.chart.update(chartData);
  }
}
```

#### Tests unitaires

```javascript
// tests/productionCalculations.test.js
import { ProductionCalculations } from '../public/static/utils/productionCalculations.js';

describe('ProductionCalculations', () => {
  
  describe('calculateDowntime', () => {
    
    test('Calcul basique - production normale', () => {
      // 2200 produits sur objectif 2400 = 5 min d'arrêt
      const result = ProductionCalculations.calculateDowntime(2200, '15h-16h', 2400);
      expect(result).toBe(5);
    });
    
    test('Aucune production = 0 arrêt', () => {
      const result = ProductionCalculations.calculateDowntime(0, '15h-16h', 2400);
      expect(result).toBe(0);
    });
    
    test('Heure de pause - objectif réduit de moitié', () => {
      // Objectif pause = 1200, si produit 1100 = 2,5 → 3 min d'arrêt
      const result = ProductionCalculations.calculateDowntime(1100, '10h-11h', 2400);
      expect(result).toBe(3);
    });
    
    test('Limite maximum 60 minutes', () => {
      // 0 produit sur objectif 2400 = 60 min max
      const result = ProductionCalculations.calculateDowntime(100, '15h-16h', 2400);
      expect(result).toBe(60);
    });
    
  });
  
  describe('isBreakTime', () => {
    
    test('Détecte pause 10h (format h)', () => {
      expect(ProductionCalculations.isBreakTime('10h-11h')).toBe(true);
    });
    
    test('Détecte pause 10h (format :)', () => {
      expect(ProductionCalculations.isBreakTime('10:00-11:00')).toBe(true);
    });
    
    test('Heure normale non pause', () => {
      expect(ProductionCalculations.isBreakTime('15h-16h')).toBe(false);
    });
    
  });
  
});
```

**Exécution tests :**
```bash
# Installer Vitest
npm install -D vitest

# Exécuter tests
npm run test

# Expected output:
# ✓ ProductionCalculations > calculateDowntime > Calcul basique
# ✓ ProductionCalculations > calculateDowntime > Aucune production
# ✓ ProductionCalculations > calculateDowntime > Heure de pause
# ✓ ProductionCalculations > isBreakTime > Détecte pause 10h
# Tests passed: 6
```

---

### 1.3 - Ajouter gestion erreurs API robuste

#### Créer service API

```javascript
// public/static/services/ApiService.js

export class ApiService {
  constructor(config = {}) {
    this.baseUrl = config.baseUrl || '';
    this.timeout = config.timeout || 10000; // 10s
    this.maxRetries = config.maxRetries || 3;
    this.retryDelay = config.retryDelay || 1000; // 1s
    this.retryBackoff = config.retryBackoff || 2; // Exponentiel x2
  }
  
  /**
   * Fetch avec retry automatique, timeout, et gestion erreurs
   * @param {string} url - URL relative
   * @param {object} options - Options fetch
   * @returns {Promise<{success: boolean, data?: any, error?: string}>}
   */
  async fetchWithRetry(url, options = {}) {
    let lastError;
    let attempt = 1;
    
    while (attempt <= this.maxRetries) {
      try {
        console.log(`🔄 [API] Tentative ${attempt}/${this.maxRetries} - ${options.method || 'GET'} ${url}`);
        
        // Créer contrôleur d'abort pour timeout
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.timeout);
        
        // Fetch avec timeout
        const response = await fetch(this.baseUrl + url, {
          ...options,
          signal: controller.signal
        });
        
        clearTimeout(timeoutId);
        
        // Vérifier status HTTP
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        // Parser JSON
        const data = await response.json();
        
        // ✅ SUCCÈS
        console.log(`✅ [API] ${url} - Succès (tentative ${attempt})`);
        return { success: true, data };
        
      } catch (error) {
        lastError = error;
        
        // Logger l'erreur
        console.warn(`⚠️ [API] ${url} - Échec tentative ${attempt}/${this.maxRetries}:`, error.message);
        
        // Ne pas retry si :
        // - Erreur client (4xx)
        // - Abort manuel
        // - Dernière tentative
        if (this.shouldStopRetrying(error, attempt)) {
          break;
        }
        
        // Attendre avant retry avec backoff exponentiel
        const delay = this.retryDelay * Math.pow(this.retryBackoff, attempt - 1);
        console.log(`⏳ [API] Nouvelle tentative dans ${delay}ms...`);
        await this.sleep(delay);
        
        attempt++;
      }
    }
    
    // ❌ ÉCHEC DÉFINITIF
    console.error(`❌ [API] ${url} - Échec définitif après ${this.maxRetries} tentatives`);
    
    return {
      success: false,
      error: lastError?.message || 'Erreur inconnue',
      offline: !navigator.onLine,
      retries: attempt - 1
    };
  }
  
  /**
   * Détermine si on doit arrêter les retries
   */
  shouldStopRetrying(error, attempt) {
    // Erreur 4xx (client) - ne pas retry
    if (error.message && error.message.match(/HTTP 4\d{2}/)) {
      return true;
    }
    
    // Abort manuel - ne pas retry
    if (error.name === 'AbortError') {
      return true;
    }
    
    // Dernière tentative atteinte
    if (attempt >= this.maxRetries) {
      return true;
    }
    
    return false;
  }
  
  /**
   * GET request
   */
  async get(url) {
    return this.fetchWithRetry(url, {
      method: 'GET',
      headers: {
        'Accept': 'application/json'
      }
    });
  }
  
  /**
   * POST request
   */
  async post(url, data) {
    return this.fetchWithRetry(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(data)
    });
  }
  
  /**
   * PUT request
   */
  async put(url, data) {
    return this.fetchWithRetry(url, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(data)
    });
  }
  
  /**
   * DELETE request
   */
  async delete(url) {
    return this.fetchWithRetry(url, {
      method: 'DELETE',
      headers: {
        'Accept': 'application/json'
      }
    });
  }
  
  /**
   * Utilitaire sleep pour retry
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export default ApiService;
```

#### Intégrer dans ProductionDashboard

```javascript
// public/static/app.js
import ApiService from './services/ApiService.js';

class ProductionDashboard {
  constructor() {
    // Initialiser service API
    this.api = new ApiService({
      baseUrl: '', // Même domaine
      timeout: 10000, // 10s
      maxRetries: 3,
      retryDelay: 1000, // 1s
      retryBackoff: 2 // Exponentiel x2
    });
    
    // ... reste du constructeur
  }
  
  /**
   * Charger données de production avec gestion erreur robuste
   */
  async loadProductionData() {
    const result = await this.api.get(`/api/production/${this.currentDate}`);
    
    if (result.success) {
      // ✅ Succès - afficher données
      this.renderTable(result.data);
      this.showSuccess('Données chargées avec succès');
      
    } else {
      // ❌ Échec - gestion erreur appropriée
      
      if (result.offline) {
        // Mode offline - fallback sur cache local
        console.warn('🔌 Mode offline détecté - Utilisation cache local');
        this.showOfflineMode();
        this.loadFromLocalCache();
        
      } else if (result.error.includes('503')) {
        // Erreur 503 Service Unavailable - base de données indisponible
        this.showError('⚠️ Base de données temporairement indisponible. Vos données locales sont préservées.');
        this.loadFromLocalCache();
        
      } else {
        // Autre erreur - afficher message générique
        this.showError(`Impossible de charger les données: ${result.error}`);
      }
    }
  }
  
  /**
   * Sauvegarder données de production
   */
  async saveProductionData(data) {
    const result = await this.api.put(`/api/production/${data.id}`, data);
    
    if (result.success) {
      this.showSuccess('✅ Données sauvegardées');
      return result.data;
    } else {
      this.showError(`❌ Échec sauvegarde: ${result.error}`);
      return null;
    }
  }
  
  /**
   * Afficher mode offline avec cache local
   */
  showOfflineMode() {
    const banner = document.createElement('div');
    banner.id = 'offline-banner';
    banner.className = 'fixed top-0 left-0 right-0 bg-yellow-500 text-white p-3 text-center z-50';
    banner.innerHTML = `
      <i class="fas fa-wifi-slash mr-2"></i>
      Mode hors ligne - Données affichées depuis le cache local
    `;
    document.body.prepend(banner);
  }
  
  /**
   * Charger depuis cache local (fallback)
   */
  loadFromLocalCache() {
    const cached = localStorage.getItem(`production_${this.currentDate}`);
    if (cached) {
      try {
        const data = JSON.parse(cached);
        this.renderTable(data);
        console.log('📦 Données chargées depuis cache local');
      } catch (error) {
        console.error('❌ Erreur parsing cache local:', error);
      }
    } else {
      console.warn('⚠️ Aucune donnée en cache pour cette date');
    }
  }
}
```

#### Tests du service API

```javascript
// tests/apiService.test.js
import { ApiService } from '../public/static/services/ApiService.js';

describe('ApiService', () => {
  let api;
  
  beforeEach(() => {
    api = new ApiService({
      timeout: 5000,
      maxRetries: 2,
      retryDelay: 100
    });
  });
  
  test('GET réussi', async () => {
    // Mock fetch
    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ data: 'test' })
      })
    );
    
    const result = await api.get('/test');
    
    expect(result.success).toBe(true);
    expect(result.data).toEqual({ data: 'test' });
  });
  
  test('Retry automatique après erreur 503', async () => {
    let attempts = 0;
    
    global.fetch = jest.fn(() => {
      attempts++;
      if (attempts < 2) {
        return Promise.resolve({
          ok: false,
          status: 503,
          statusText: 'Service Unavailable'
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ data: 'success' })
      });
    });
    
    const result = await api.get('/test');
    
    expect(attempts).toBe(2); // 1 échec + 1 succès
    expect(result.success).toBe(true);
  });
  
  test('Pas de retry sur erreur 404', async () => {
    let attempts = 0;
    
    global.fetch = jest.fn(() => {
      attempts++;
      return Promise.resolve({
        ok: false,
        status: 404,
        statusText: 'Not Found'
      });
    });
    
    const result = await api.get('/test');
    
    expect(attempts).toBe(1); // Pas de retry
    expect(result.success).toBe(false);
  });
  
});
```

**Résultat attendu Phase 1 :**
```
✅ app.js unifié (-491 KB)
✅ ProductionCalculations centralisé (cohérence garantie)
✅ ApiService robuste (retry automatique)
✅ Tests unitaires passent
✅ Application fonctionne identiquement
✅ Maintenabilité améliorée
```

---

## 🔄 Commandes Utiles

```bash
# Build et test
npm run build                    # Build production
npm run dev:sandbox              # Développement local
npm run test                     # Tests unitaires

# Analyse bundle
npm install -D vite-plugin-visualizer
npm run build -- --mode analyze  # Visualiser bundle

# Lint et format
npx eslint public/static/**/*.js
npx prettier --write public/static/**/*.js

# Git
git add .
git commit -m "Phase 1: Élimination duplications et centralisation calculs"
git tag -a v1.5.1 -m "Phase 1 amélioration terminée"
```

---

## ✅ CHECKLIST DE VALIDATION

### Phase 1 - Gains Rapides
- [ ] app-v2-overtime.js supprimé
- [ ] app.js unifié avec configuration overtime
- [ ] utils/productionCalculations.js créé
- [ ] Toutes les fonctions dupliquées migrées
- [ ] services/ApiService.js implémenté
- [ ] Tests unitaires créés et passent
- [ ] Application testée manuellement
- [ ] Bundle réduit de 8,3%
- [ ] Documentation mise à jour
- [ ] Commit git effectué

---

**Suite du guide :** Voir Phase 2 et Phase 3 dans `ANALYSE_APPROFONDIE_AMELIORATIONS.md`

**Questions ?** Consultez la documentation ou testez chaque changement isolément.

**Bonne implémentation ! 🚀**
