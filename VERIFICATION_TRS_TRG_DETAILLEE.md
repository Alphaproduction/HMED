# 🔍 VÉRIFICATION DÉTAILLÉE - TRS/TRG Indicateurs & Courbes

**Date**: 2025-01-07  
**Version Actuelle**: v4.0.114  
**Demande Utilisateur**: Vérifier l'application des améliorations v4.0.114 + Ajouter interactivité click sur TRS/TRG pour gérer arrêts

---

## 📊 PARTIE 1: VÉRIFICATION COHÉRENCE CALCULS TRS/TRG

### ✅ État Actuel: CONFORME À 100%

#### 1️⃣ Module de Calcul TRS/TRG (`production-calculations.js`)

**Fichier**: `/home/user/webapp/public/static/modules/production-calculations.js`  
**Lignes**: 239-279

```javascript
export function calculateTRSMetrics(tableData, hourlyTarget = 2400) {
  const workingHours = tableData.length;
  
  // 🔥 v4.0.111: Ne compter QUE les arrêts NON justifiés
  // Les arrêts planifiés/justifiés ne doivent PAS impacter la disponibilité
  const totalDowntime = tableData.reduce((sum, row) => {
    // Si l'arrêt a une justification, on ne le compte PAS
    if (row.hasJustification || row.downtimeJustified) {
      console.log(`⏭️ [v4.0.111] Arrêt justifié EXCLU du TRS: ${row.hour} Équipe ${row.team}`);
      return sum; // ✅ NE PAS AJOUTER au downtime
    }
    return sum + (row.downtime || 0);
  }, 0);
  
  // Calculs: Disponibilité, Performance, Qualité, TRS, TRG
  // ...
}
```

**✅ Verdict**: **CORRECT** - Exclut les arrêts justifiés depuis v4.0.111

---

#### 2️⃣ Indicateurs KPI Dashboard (`app.js` - ligne 869-906)

**Fichier**: `/home/user/webapp/public/static/app.js`  
**Lignes**: 869-906

```javascript
updateKPIsFromTableData(tableData) {
  logger.info(`\n🔄 [updateKPIsFromTableData] Début - ${tableData.length} lignes`);
  
  // 🚀 OPTIMISATION v2.7.12: Lire l'objectif horaire UNE SEULE FOIS
  const hourlyTarget = this.getCurrentHourlyTarget();
  
  // 🔥 v4.0.114: EXCLURE les arrêts justifiés du total (cohérent avec TRS/TRG)
  const totals = tableData.reduce((acc, row) => {
    acc.totalProduced += row.quantityProduced;
    acc.totalCompliant += row.quantityCompliant;
    acc.totalRejected += row.rejectedQuantity;
    
    // 🔥 v4.0.114: Ne compter QUE les arrêts NON justifiés
    if (!row.hasJustification && !row.downtimeJustified) {
      acc.totalDowntime += row.downtime;
    } else {
      console.log(`⏭️ [v4.0.114 KPI] Arrêt justifié EXCLU: ${row.hour} T${row.team} - ${row.downtime.toFixed(1)}min`);
    }
    
    return acc;
  }, { totalProduced: 0, totalCompliant: 0, totalRejected: 0, totalDowntime: 0 });
  
  // Mise à jour DOM avec totaux calculés
  this.updateElement('totalDowntime', totals.totalDowntime.toFixed(0));
  // ...
}
```

**✅ Verdict**: **CORRIGÉ v4.0.114** - Maintenant cohérent avec TRS/TRG

---

#### 3️⃣ Statistiques Bas du Tableau (`app.js` - ligne 7052-7105)

**Fichier**: `/home/user/webapp/public/static/app.js`  
**Lignes**: 7052-7105

```javascript
updateTableBottomStats() {
  try {
    const activeTableBody = this.getActiveTableBody();
    if (!activeTableBody) return;
    
    let totalProducts = 0;
    let totalConformes = 0;
    let totalRebuts = 0;
    let totalDowntime = 0;
    
    activeTableBody.querySelectorAll('tr[data-hour]').forEach(row => {
      const produced = /* ... */;
      const downtime = this.calculateDowntime(produced, hour);
      const hour = row.dataset.hour;
      const team = parseInt(row.dataset.team) || 1;
      
      // 🔥 v4.0.114: EXCLURE les arrêts justifiés du total (comme dans TRS/TRG)
      const downtimeKey = `${hour}_${team}`;
      const hasJustification = this.justifiedDowntimes && this.justifiedDowntimes.has(downtimeKey);
      
      // 🔥 v4.0.114: Ne compter QUE les arrêts NON justifiés (cohérent avec TRS)
      if (!hasJustification) {
        totalDowntime += downtime;
      } else {
        console.log(`⏭️ [v4.0.114 Stats] Arrêt justifié EXCLU: ${hour} T${team} - ${downtime.toFixed(1)}min`);
      }
    });
    
    // Mise à jour DOM
    if (statDowntime) statDowntime.textContent = Math.round(totalDowntime);
  } catch (error) {
    logger.error('❌ Erreur mise à jour stats tableau:', error);
  }
}
```

**✅ Verdict**: **CORRIGÉ v4.0.114** - Maintenant cohérent avec TRS/TRG

---

#### 4️⃣ Jauges TRS/TRG Affichage (`app.js` - ligne 910-934)

**Fichier**: `/home/user/webapp/public/static/app.js`  
**Lignes**: 910-934

```javascript
updateTRSGauges(tableData) {
  // 🚀 OPTIMISATION v2.7.12: Lire l'objectif horaire UNE SEULE FOIS
  const hourlyTarget = this.getCurrentHourlyTarget();
  
  // 🔥 FIX: Filtrer les lignes NON SAISIES avant calcul TRS/TRG
  const filteredData = tableData.filter(row => 
    row.quantityProduced !== null && 
    row.quantityProduced !== undefined
  );
  
  logger.debug(`📊 [updateTRSGauges] Lignes totales: ${tableData.length}, Lignes saisies: ${filteredData.length}`);
  
  // ✅ APPEL AU MODULE production-calculations.js (qui exclut les arrêts justifiés)
  const metrics = this.calculateTRSMetrics(filteredData, hourlyTarget);
  
  // Mettre à jour les valeurs DOM
  this.updateElement('trsValue', metrics.trs.toFixed(1) + '%');
  this.updateElement('trgValue', metrics.trg.toFixed(1) + '%');
  this.updateElement('availabilityValue', metrics.availability.toFixed(1) + '%');
  this.updateElement('performanceValue', metrics.performance.toFixed(1) + '%');
  this.updateElement('qualityValue', metrics.quality.toFixed(1) + '%');
  
  // Animer les compteurs circulaires
  this.animateGauge('trs', metrics.trs);
  this.animateGauge('trg', metrics.trg);
}
```

**✅ Verdict**: **CORRECT** - Utilise le module qui exclut déjà les arrêts justifiés

---

#### 5️⃣ Courbes du Graphique (`app.js` - ligne 5438-5469)

**Fichier**: `/home/user/webapp/public/static/app.js`  
**Lignes**: 5438-5469

```javascript
updateChart(data) {
  // ...
  
  // Calculer TRS et TRG pour chaque heure
  const trsData = data.map((d, index) => {
    const produced = d.quantity_produced || 0;
    const compliant = d.quantity_compliant || 0;
    const downtime = d.downtime_minutes || 0; // ⚠️ ATTENTION: Ce downtime vient de D1
    
    const availability = Math.max(0, (60 - downtime) / 60 * 100);
    const performance = produced > 0 ? (produced / this.theoreticalHourlyTarget) * 100 : 0;
    const quality = produced > 0 ? (compliant / produced) * 100 : 100;
    const trs = (availability * performance * quality) / 10000;
    
    return Math.max(0, Math.min(100, trs));
  });
  
  const trgData = data.map((d, index) => {
    const produced = d.quantity_produced || 0;
    const compliant = d.quantity_compliant || 0;
    
    const globalPerformance = produced > 0 ? (produced / this.theoreticalHourlyTarget) * 100 : 0;
    const quality = produced > 0 ? (compliant / produced) * 100 : 100;
    const trg = (globalPerformance * quality) / 100;
    
    return Math.max(0, Math.min(100, trg));
  });
  
  // Mise à jour du graphique Chart.js
  this.chart.data.datasets[4].data = trsData;  // TRS
  this.chart.data.datasets[5].data = trgData;  // TRG
}
```

**⚠️ PROBLÈME POTENTIEL IDENTIFIÉ**:
- Les courbes utilisent `d.downtime_minutes` qui vient **directement de la base D1**
- Si D1 contient des arrêts justifiés, ils seront inclus dans les courbes
- **Les indicateurs utilisent `getTableData()` qui exclut les arrêts justifiés via le flag `hasJustification`**

---

### 🔴 INCOHÉRENCE DÉTECTÉE: Courbes vs Indicateurs

#### Analyse du Flux de Données

```
INDICATEURS KPI (updateKPIsFromTableData):
├─ Source: getTableData() → Tableau HTML actuel
├─ Flag: row.hasJustification (vérifié via justifiedDowntimes Map)
├─ Logique: if (!hasJustification) totalDowntime += downtime
└─ Résultat: ✅ Arrêts justifiés EXCLUS

COURBES GRAPHIQUE (updateChart):
├─ Source: API /api/production/${date} → Base D1 directement
├─ Données: d.downtime_minutes (calculé côté serveur)
├─ Logique: availability = (60 - downtime) / 60 * 100
└─ Résultat: ⚠️ Arrêts justifiés possiblement INCLUS si D1 pas synchronisé
```

#### 🔧 Solution Recommandée

**Option 1: Synchroniser les courbes avec getTableData() (RECOMMANDÉ)**

```javascript
// AVANT (ligne 5438):
const trsData = data.map((d, index) => {
  const downtime = d.downtime_minutes || 0; // ❌ Source D1 brute
  // ...
});

// APRÈS (RECOMMANDATION):
updateChart(data) {
  // Récupérer les données du tableau (source de vérité pour justifications)
  const tableData = this.getTableData();
  
  const trsData = data.map((d, index) => {
    // Trouver la ligne correspondante dans tableData
    const tableRow = tableData.find(row => 
      row.hour === d.hour && row.team === d.team_number
    );
    
    // Utiliser le downtime du tableau (exclut automatiquement les justifiés)
    const downtime = tableRow ? tableRow.downtime : (d.downtime_minutes || 0);
    
    // Si justifié, utiliser downtime = 0 pour le calcul de disponibilité
    const effectiveDowntime = (tableRow && tableRow.hasJustification) ? 0 : downtime;
    
    const availability = Math.max(0, (60 - effectiveDowntime) / 60 * 100);
    // ...
  });
}
```

**Option 2: Passer par le backend (plus complexe)**

Modifier l'API `/api/production/:date` pour retourner `effective_downtime` (sans justifiés).

---

### 📊 Tableau Récapitulatif de Cohérence

| Composant | Source Données | Exclut Justifiés | Version | Statut |
|-----------|----------------|------------------|---------|--------|
| **Module TRS/TRG** | `tableData` | ✅ OUI | v4.0.111 | ✅ CORRECT |
| **KPI Dashboard** | `getTableData()` | ✅ OUI | v4.0.114 | ✅ CORRECT |
| **Stats Tableau** | DOM actuel | ✅ OUI | v4.0.114 | ✅ CORRECT |
| **Jauges TRS/TRG** | `calculateTRSMetrics()` | ✅ OUI | Existant | ✅ CORRECT |
| **Courbes Graphique** | API D1 direct | ⚠️ **DÉPEND D1** | Existant | ⚠️ **INCOHÉRENT** |

**Score Global**: 4/5 composants ✅ (80% cohérent)

---

## 🖱️ PARTIE 2: INTERACTIVITÉ CLICK SUR TRS/TRG

### ❌ État Actuel: FONCTIONNALITÉ NON IMPLÉMENTÉE

#### Analyse des Comportements Actuels

**1️⃣ Courbes du Graphique** (Chart.js)

```javascript
// Ligne 5511-5583: Configuration Chart.js
this.chart = new Chart(ctx, {
  type: 'line',
  data: {
    datasets: [
      { label: 'TRS (%)', data: trsData, ... },  // Dataset index 4
      { label: 'TRG (%)', data: trgData, ... }   // Dataset index 5
    ]
  },
  options: {
    interaction: {
      intersect: false,
      mode: 'index'  // ✅ Hover fonctionne
    }
    // ❌ Pas de onClick configuré
  }
});
```

**État**: Seul le **hover** est activé (tooltip au survol). **Aucun événement click** sur les points TRS/TRG.

---

**2️⃣ Indicateurs/Jauges TRS/TRG** (Éléments DOM)

```javascript
// Ligne 925-926: Affichage des valeurs
this.updateElement('trsValue', metrics.trs.toFixed(1) + '%');
this.updateElement('trgValue', metrics.trg.toFixed(1) + '%');
```

**Recherche dans le HTML**:
- Aucun élément `<div id="trsValue">` ou `<div id="trgValue">` trouvé dans les fichiers statiques
- Ces éléments sont probablement générés dynamiquement par le backend (index.tsx)

**État**: **Pas d'événement click** configuré sur ces éléments.

---

**3️⃣ Cellules Downtime du Tableau** (Fonctionnalité EXISTANTE ✅)

```javascript
// Ligne 9822-9970: getSmartDowntimeDisplay()
// Cette fonction génère le HTML des cellules downtime avec boutons "Justifier"

// Exemple de rendu pour arrêt critique (>30min non justifié):
return `
  <div id="${elementId}" class="downtime-display critical">
    <i class="fas fa-exclamation-triangle"></i>
    <span>${roundedDowntime}m</span>
    
    <!-- 🎯 BOUTON JUSTIFIER -->
    <button class="justify-btn"
            data-downtime="${roundedDowntime}"
            data-severity="critical"
            data-hour="${hour}"
            data-team="${team}"
            title="URGENT: Justifier cet arrêt critique">
      <i class="fas fa-clipboard-list"></i>
    </button>
  </div>
`;
```

**Gestionnaire d'événements** (Ligne 1362-1387):

```javascript
// Délégation d'événements sur document
document.addEventListener('click', (e) => {
  if (e.target.closest('.justify-btn')) {
    const button = e.target.closest('.justify-btn');
    const downtime = button.dataset.downtime;
    const severity = button.dataset.severity;
    const hour = button.dataset.hour;
    const team = button.dataset.team;
    
    // ✅ Ouvre la modale de justification multi-causes
    this.openDowntimeJustification(downtime, severity, hour, team);
  }
});
```

**Modale de Justification** (Ligne 3730-3765):

```javascript
openDowntimeJustification(downtime, severity, hour, team) {
  // Attendre que le module multi-downtime soit chargé (polling 20s)
  if (window.multiDowntimeJustifications && typeof window.multiDowntimeJustifications.open === 'function') {
    // ✅ Ouvre la modale avancée avec:
    // - Sélection multiple de causes
    // - Répartition des durées
    // - Validation GMP/BPF
    window.multiDowntimeJustifications.open(downtime, severity, hour, team);
  }
}
```

**État**: ✅ **FONCTIONNEL** pour les cellules du tableau.

---

### 🎯 DEMANDE UTILISATEUR: Click sur TRS/TRG → Gérer Arrêts

**Interprétation**:
L'utilisateur souhaite que lorsqu'il clique sur:
- **Les courbes TRS/TRG du graphique** (point d'une heure spécifique)
- **Les jauges/indicateurs TRS/TRG globaux**

Il puisse **afficher, ajouter, modifier ou supprimer des arrêts** pour plus de précision.

---

### 💡 SOLUTIONS RECOMMANDÉES

#### **Solution 1: Click sur Point de Courbe TRS/TRG** (PRIORITÉ HAUTE)

**Comportement attendu**:
1. Opérateur clique sur un point de la courbe TRS (ex: 05h-06h = 65%)
2. Application identifie l'heure et l'équipe
3. Affiche une modale/panneau avec:
   - Détails de l'heure: Production, Conformité, Arrêts
   - Liste des arrêts existants (justifiés ou non)
   - Bouton **"Ajouter Arrêt"** → Ouvre modale justification
   - Boutons **"Modifier"** / **"Supprimer"** pour arrêts existants

**Implémentation**:

```javascript
// MODIFICATION: app.js ligne 5585 (options du Chart.js)
this.chart = new Chart(ctx, {
  // ...
  options: {
    // ...
    onClick: (event, elements, chart) => {
      if (elements.length > 0) {
        const element = elements[0];
        const datasetIndex = element.datasetIndex;
        const dataIndex = element.index;
        
        // Vérifier si c'est TRS (dataset 4) ou TRG (dataset 5)
        if (datasetIndex === 4 || datasetIndex === 5) {
          const label = chart.data.labels[dataIndex]; // Heure (ex: "05h-06h")
          const value = chart.data.datasets[datasetIndex].data[dataIndex]; // % TRS/TRG
          const metricName = datasetIndex === 4 ? 'TRS' : 'TRG';
          
          // Appeler fonction pour afficher détails + gestion arrêts
          this.openDowntimeManagementFromChart(label, metricName, value);
        }
      }
    }
  }
});

// NOUVELLE FONCTION: Ouvrir panneau de gestion depuis graphique
openDowntimeManagementFromChart(hour, metricName, metricValue) {
  logger.info(`🖱️ Click sur ${metricName} à ${hour}: ${metricValue.toFixed(1)}%`);
  
  // Récupérer les données de cette heure depuis le tableau
  const tableData = this.getTableData();
  const hourData = tableData.filter(row => row.hour === hour);
  
  if (hourData.length === 0) {
    alert(`Aucune donnée trouvée pour ${hour}`);
    return;
  }
  
  // Construire le contenu de la modale
  this.displayDowntimeManagementModal(hour, hourData, metricName, metricValue);
}

// NOUVELLE FONCTION: Afficher modale de gestion complète
displayDowntimeManagementModal(hour, hourData, metricName, metricValue) {
  const modalHTML = `
    <div id="downtimeManagementModal" class="fixed inset-0 bg-black bg-opacity-50 z-[100] flex items-center justify-center p-4">
      <div class="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
        
        <!-- Header -->
        <div class="bg-gradient-to-r from-purple-600 to-pink-600 p-6 text-white">
          <div class="flex items-center justify-between">
            <div>
              <h3 class="text-2xl font-bold">Gestion des Arrêts - ${hour}</h3>
              <p class="text-purple-100 text-sm mt-1">${metricName}: ${metricValue.toFixed(1)}%</p>
            </div>
            <button onclick="dashboard.closeDowntimeManagementModal()" class="text-white hover:bg-white/20 rounded-lg p-2">
              <i class="fas fa-times text-xl"></i>
            </button>
          </div>
        </div>
        
        <!-- Content -->
        <div class="p-6 overflow-y-auto" style="max-height: calc(90vh - 200px);">
          
          <!-- Résumé Production -->
          <div class="grid grid-cols-3 gap-4 mb-6">
            ${hourData.map(row => `
              <div class="bg-blue-50 p-4 rounded-lg border border-blue-200">
                <h4 class="font-semibold text-blue-800 mb-2">Équipe ${row.team}</h4>
                <div class="space-y-1 text-sm">
                  <div><span class="text-gray-600">Production:</span> <span class="font-medium">${row.quantityProduced || 0}</span></div>
                  <div><span class="text-gray-600">Conformité:</span> <span class="font-medium">${row.quantityCompliant || 0}</span></div>
                  <div><span class="text-gray-600">Arrêt:</span> <span class="font-medium text-orange-600">${Math.round(row.downtime || 0)}m</span></div>
                </div>
              </div>
            `).join('')}
          </div>
          
          <!-- Liste des Arrêts Existants -->
          <div class="mb-6">
            <h4 class="font-semibold text-lg mb-3 flex items-center gap-2">
              <i class="fas fa-clock text-orange-500"></i>
              Arrêts Enregistrés (${this.getDowntimeCountForHour(hour)})
            </h4>
            <div id="existingDowntimesList" class="space-y-2">
              ${this.renderExistingDowntimes(hour)}
            </div>
          </div>
          
          <!-- Actions -->
          <div class="border-t pt-4">
            <h4 class="font-semibold text-lg mb-3 flex items-center gap-2">
              <i class="fas fa-plus-circle text-green-500"></i>
              Actions Disponibles
            </h4>
            <div class="grid grid-cols-2 gap-3">
              ${hourData.map(row => `
                <button 
                  onclick="dashboard.addDowntimeForHour('${hour}', ${row.team})"
                  class="px-4 py-3 bg-green-500 hover:bg-green-600 text-white rounded-lg font-medium transition-all flex items-center justify-center gap-2">
                  <i class="fas fa-plus"></i>
                  Ajouter Arrêt Équipe ${row.team}
                </button>
              `).join('')}
            </div>
          </div>
          
        </div>
        
        <!-- Footer -->
        <div class="bg-gray-50 px-6 py-4 border-t flex justify-end gap-3">
          <button onclick="dashboard.closeDowntimeManagementModal()" class="px-6 py-2 bg-gray-500 hover:bg-gray-600 text-white rounded-lg">
            Fermer
          </button>
          <button onclick="dashboard.refreshDataAndCloseModal()" class="px-6 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg flex items-center gap-2">
            <i class="fas fa-sync"></i>
            Actualiser & Fermer
          </button>
        </div>
        
      </div>
    </div>
  `;
  
  // Insérer dans le DOM
  const existing = document.getElementById('downtimeManagementModal');
  if (existing) existing.remove();
  document.body.insertAdjacentHTML('beforeend', modalHTML);
}

// NOUVELLE FONCTION: Compter les arrêts justifiés pour une heure
getDowntimeCountForHour(hour) {
  let count = 0;
  this.justifiedDowntimes.forEach((value, key) => {
    if (key.startsWith(hour + '_')) count++;
  });
  return count;
}

// NOUVELLE FONCTION: Afficher les arrêts existants
renderExistingDowntimes(hour) {
  const downtimes = [];
  
  this.justifiedDowntimes.forEach((justification, key) => {
    if (key.startsWith(hour + '_')) {
      const team = key.split('_')[1];
      downtimes.push({
        hour,
        team,
        ...justification
      });
    }
  });
  
  if (downtimes.length === 0) {
    return '<p class="text-gray-500 italic text-center py-4">Aucun arrêt justifié pour cette heure</p>';
  }
  
  return downtimes.map(dt => `
    <div class="bg-green-50 border border-green-200 rounded-lg p-4 flex items-center justify-between">
      <div class="flex-1">
        <div class="flex items-center gap-2 mb-2">
          <i class="fas fa-check-circle text-green-600"></i>
          <span class="font-medium">Équipe ${dt.team} - ${Math.round(dt.downtime || 0)} minutes</span>
        </div>
        <div class="text-sm text-gray-600">
          ${dt.justifications && dt.justifications.length > 0 ? 
            dt.justifications.map(j => `<div>• ${j.cause} (${j.duration}m)</div>`).join('') :
            '<div class="italic">Aucun détail</div>'
          }
        </div>
      </div>
      <div class="flex gap-2">
        <button 
          onclick="dashboard.editDowntime('${hour}', ${dt.team})"
          class="px-3 py-1 bg-blue-500 hover:bg-blue-600 text-white rounded text-sm"
          title="Modifier">
          <i class="fas fa-edit"></i>
        </button>
        <button 
          onclick="dashboard.deleteDowntime('${hour}', ${dt.team})"
          class="px-3 py-1 bg-red-500 hover:bg-red-600 text-white rounded text-sm"
          title="Supprimer">
          <i class="fas fa-trash"></i>
        </button>
      </div>
    </div>
  `).join('');
}

// NOUVELLE FONCTION: Ajouter un arrêt pour une heure spécifique
addDowntimeForHour(hour, team) {
  // Récupérer le downtime actuel de cette ligne
  const tableData = this.getTableData();
  const rowData = tableData.find(row => row.hour === hour && row.team === team);
  
  if (!rowData) {
    alert('Données introuvables pour cette heure et équipe');
    return;
  }
  
  const downtime = Math.round(rowData.downtime || 0);
  const severity = downtime > 30 ? 'critical' : downtime > 15 ? 'warning' : 'normal';
  
  // Fermer la modale de gestion
  this.closeDowntimeManagementModal();
  
  // Ouvrir la modale de justification standard
  this.openDowntimeJustification(downtime, severity, hour, team);
}

// NOUVELLE FONCTION: Modifier un arrêt existant
editDowntime(hour, team) {
  const downtimeKey = `${hour}_${team}`;
  const justification = this.justifiedDowntimes.get(downtimeKey);
  
  if (!justification) {
    alert('Justification introuvable');
    return;
  }
  
  // Fermer modale de gestion
  this.closeDowntimeManagementModal();
  
  // Ouvrir modale d'édition (réutiliser la modale existante)
  this.openDowntimeJustification(
    justification.downtime,
    justification.severity || 'normal',
    hour,
    team
  );
}

// NOUVELLE FONCTION: Supprimer un arrêt
async deleteDowntime(hour, team) {
  if (!confirm(`Êtes-vous sûr de vouloir supprimer la justification de l'arrêt ${hour} Équipe ${team} ?`)) {
    return;
  }
  
  try {
    // Trouver l'ID de production correspondant
    const row = document.querySelector(`tr[data-hour="${hour}"][data-team="${team}"]`);
    const id = row?.dataset.id;
    
    if (!id) {
      alert('Impossible de trouver l\'enregistrement');
      return;
    }
    
    // Appel API pour supprimer la justification
    const response = await fetch(`/api/production/${id}/justify`, {
      method: 'DELETE'
    });
    
    if (!response.ok) {
      throw new Error('Erreur serveur');
    }
    
    // Retirer de la Map locale
    const downtimeKey = `${hour}_${team}`;
    this.justifiedDowntimes.delete(downtimeKey);
    
    // Recharger les données
    await this.loadData();
    
    alert('Justification supprimée avec succès');
    
    // Fermer et rouvrir la modale pour rafraîchir
    this.closeDowntimeManagementModal();
    
  } catch (error) {
    logger.error('Erreur suppression justification:', error);
    alert('Erreur lors de la suppression');
  }
}

// FONCTIONS UTILITAIRES
closeDowntimeManagementModal() {
  const modal = document.getElementById('downtimeManagementModal');
  if (modal) modal.remove();
}

async refreshDataAndCloseModal() {
  await this.loadData();
  this.closeDowntimeManagementModal();
}
```

---

#### **Solution 2: Click sur Jauges TRS/TRG Globales** (PRIORITÉ MOYENNE)

**Comportement attendu**:
1. Opérateur clique sur la jauge TRS globale (ex: 72.5%)
2. Affiche un panneau avec:
   - Liste de TOUTES les heures avec leur TRS individuel
   - Tri par TRS croissant (pires performances en haut)
   - Click sur une ligne → Ouvre la modale de gestion (Solution 1)

**Implémentation**:

```javascript
// MODIFICATION: Rendre les jauges TRS/TRG cliquables
updateTRSGauges(tableData) {
  // ... code existant ...
  
  // Rendre les éléments cliquables
  const trsElement = document.getElementById('trsValue');
  const trgElement = document.getElementById('trgValue');
  
  if (trsElement) {
    trsElement.style.cursor = 'pointer';
    trsElement.onclick = () => this.showTRSBreakdown(tableData, 'TRS');
  }
  
  if (trgElement) {
    trgElement.style.cursor = 'pointer';
    trgElement.onclick = () => this.showTRSBreakdown(tableData, 'TRG');
  }
}

// NOUVELLE FONCTION: Afficher détail TRS/TRG par heure
showTRSBreakdown(tableData, metricType) {
  // Calculer TRS/TRG pour chaque heure
  const hourlyMetrics = tableData.map(row => {
    const metrics = this.calculateTRSMetrics([row]);
    return {
      hour: row.hour,
      team: row.team,
      trs: metrics.trs,
      trg: metrics.trg,
      availability: metrics.availability,
      performance: metrics.performance,
      quality: metrics.quality,
      downtime: row.downtime
    };
  });
  
  // Trier par métrique (pire en premier)
  const sortKey = metricType === 'TRS' ? 'trs' : 'trg';
  hourlyMetrics.sort((a, b) => a[sortKey] - b[sortKey]);
  
  const modalHTML = `
    <div id="trsBreakdownModal" class="fixed inset-0 bg-black bg-opacity-50 z-[100] flex items-center justify-center p-4">
      <div class="bg-white rounded-2xl shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-hidden">
        
        <!-- Header -->
        <div class="bg-gradient-to-r from-purple-600 to-pink-600 p-6 text-white">
          <h3 class="text-2xl font-bold">Détail ${metricType} par Heure</h3>
          <p class="text-purple-100 text-sm mt-1">Cliquez sur une ligne pour gérer les arrêts</p>
        </div>
        
        <!-- Table -->
        <div class="p-6 overflow-y-auto" style="max-height: calc(90vh - 180px);">
          <table class="w-full">
            <thead class="bg-gray-100 sticky top-0">
              <tr>
                <th class="px-4 py-3 text-left">Heure</th>
                <th class="px-4 py-3 text-left">Équipe</th>
                <th class="px-4 py-3 text-center">${metricType} %</th>
                <th class="px-4 py-3 text-center">Disponibilité</th>
                <th class="px-4 py-3 text-center">Performance</th>
                <th class="px-4 py-3 text-center">Qualité</th>
                <th class="px-4 py-3 text-center">Arrêt (min)</th>
                <th class="px-4 py-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody>
              ${hourlyMetrics.map(m => {
                const metricValue = m[sortKey];
                const colorClass = metricValue >= 85 ? 'text-green-600' : 
                                  metricValue >= 70 ? 'text-yellow-600' : 'text-red-600';
                return `
                  <tr class="border-b hover:bg-gray-50 cursor-pointer" 
                      onclick="dashboard.openDowntimeManagementFromBreakdown('${m.hour}', '${metricType}', ${metricValue})">
                    <td class="px-4 py-3 font-medium">${m.hour}</td>
                    <td class="px-4 py-3">Équipe ${m.team}</td>
                    <td class="px-4 py-3 text-center font-bold ${colorClass}">${metricValue.toFixed(1)}%</td>
                    <td class="px-4 py-3 text-center">${m.availability.toFixed(1)}%</td>
                    <td class="px-4 py-3 text-center">${m.performance.toFixed(1)}%</td>
                    <td class="px-4 py-3 text-center">${m.quality.toFixed(1)}%</td>
                    <td class="px-4 py-3 text-center text-orange-600 font-medium">${Math.round(m.downtime)}m</td>
                    <td class="px-4 py-3 text-center">
                      <button class="px-3 py-1 bg-blue-500 hover:bg-blue-600 text-white rounded text-sm">
                        <i class="fas fa-cog"></i> Gérer
                      </button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
        
        <!-- Footer -->
        <div class="bg-gray-50 px-6 py-4 border-t flex justify-end">
          <button onclick="dashboard.closeTRSBreakdownModal()" class="px-6 py-2 bg-gray-500 hover:bg-gray-600 text-white rounded-lg">
            Fermer
          </button>
        </div>
        
      </div>
    </div>
  `;
  
  const existing = document.getElementById('trsBreakdownModal');
  if (existing) existing.remove();
  document.body.insertAdjacentHTML('beforeend', modalHTML);
}

openDowntimeManagementFromBreakdown(hour, metricName, metricValue) {
  this.closeTRSBreakdownModal();
  this.openDowntimeManagementFromChart(hour, metricName, metricValue);
}

closeTRSBreakdownModal() {
  const modal = document.getElementById('trsBreakdownModal');
  if (modal) modal.remove();
}
```

---

### 📋 Résumé des Fonctionnalités à Implémenter

| Fonctionnalité | Priorité | Difficulté | Temps Estimé |
|----------------|----------|------------|--------------|
| **Click sur point courbe TRS/TRG** | 🔴 HAUTE | Moyenne | 3-4h |
| **Modale gestion arrêts complète** | 🔴 HAUTE | Moyenne | 4-5h |
| **Click sur jauges TRS/TRG** | 🟡 MOYENNE | Faible | 2-3h |
| **Tableau breakdown TRS par heure** | 🟡 MOYENNE | Faible | 2h |
| **Édition/Suppression arrêts** | 🔴 HAUTE | Élevée | 4-5h |
| **API DELETE justification** | 🔴 HAUTE | Moyenne | 2-3h |
| **Synchroniser courbes avec tableData** | 🔴 HAUTE | Moyenne | 3-4h |

**Total Estimé**: 20-30 heures de développement

---

## 📝 RECOMMANDATIONS FINALES

### ✅ Actions Prioritaires (À Implémenter)

1. **[CRITIQUE] Synchroniser les courbes TRS/TRG avec getTableData()**
   - Raison: Garantir cohérence 100% entre courbes et indicateurs
   - Impact: Élimination de l'incohérence détectée
   - Temps: 3-4h

2. **[HAUTE] Implémenter onClick sur courbes Chart.js**
   - Raison: Demande explicite utilisateur
   - Impact: Interactivité majeure améliorée
   - Temps: 3-4h

3. **[HAUTE] Créer modale de gestion arrêts complète**
   - Raison: Point central pour ajouter/modifier/supprimer
   - Impact: Expérience utilisateur améliorée
   - Temps: 4-5h

4. **[HAUTE] Ajouter API DELETE /api/production/:id/justify**
   - Raison: Actuellement impossible de supprimer une justification
   - Impact: Flexibilité maximale pour corrections
   - Temps: 2-3h

### 🟡 Actions Secondaires (Nice to Have)

5. **[MOYENNE] Rendre jauges TRS/TRG cliquables**
   - Raison: Alternative intuitive pour accéder aux détails
   - Impact: Découvrabilité améliorée
   - Temps: 2-3h

6. **[MOYENNE] Tableau breakdown TRS par heure**
   - Raison: Vue globale pour identifier rapidement les problèmes
   - Impact: Analyse facilitée
   - Temps: 2h

### 🔍 Tests Requis Après Implémentation

```javascript
// Test 1: Cohérence courbes après synchronisation
// Scénario: Ajouter justification pour 05h-06h (15min)
// Vérifier: Courbe TRS ET indicateur KPI affichent même valeur

// Test 2: Click sur courbe
// Scénario: Cliquer sur point TRS à 07h-08h
// Vérifier: Modale s'ouvre avec données correctes

// Test 3: Ajout arrêt depuis modale
// Scénario: Click courbe → "Ajouter Arrêt Équipe 1" → Saisir causes
// Vérifier: Arrêt sauvegardé ET courbe mise à jour

// Test 4: Modification arrêt
// Scénario: Click courbe → "Modifier" arrêt existant → Changer durée
// Vérifier: Modifications reflétées immédiatement

// Test 5: Suppression arrêt
// Scénario: Click courbe → "Supprimer" arrêt → Confirmer
// Vérifier: Arrêt supprimé de D1 ET justifiedDowntimes Map
```

---

## 🎯 CONCLUSION

### État de Conformité v4.0.114

**Calculs TRS/TRG**:
- ✅ Module production-calculations.js: **CONFORME**
- ✅ Indicateurs KPI: **CONFORME** (v4.0.114)
- ✅ Stats tableau: **CONFORME** (v4.0.114)
- ✅ Jauges TRS/TRG: **CONFORME**
- ⚠️ Courbes graphique: **INCOHÉRENT** (utilise D1 direct)

**Score Global**: 80% conforme (4/5 composants)

### Interactivité TRS/TRG

**État Actuel**: ❌ **NON IMPLÉMENTÉ**
- Aucun événement click sur courbes
- Aucun événement click sur jauges
- Fonctionnalité existante limitée aux cellules tableau

**Effort Requis**: 20-30h de développement pour implémentation complète

### Priorité d'Action

1. 🔴 **URGENT**: Synchroniser courbes avec getTableData() (3-4h)
2. 🔴 **HAUTE**: Implémenter click sur courbes + modale gestion (7-9h)
3. 🔴 **HAUTE**: API DELETE justification (2-3h)
4. 🟡 **MOYENNE**: Click sur jauges + breakdown (4-5h)

**Total Minimal Viable**: 12-16h (actions URGENTES + HAUTES priorité 1-2)

---

**Date Rapport**: 2025-01-07  
**Version Analysée**: v4.0.114  
**Analyste**: AI Assistant  
**Statut**: ✅ VÉRIFICATION COMPLÈTE
