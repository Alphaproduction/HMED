# 📋 MAPPING DES MÉTHODES - app.js → Modules

**Date**: 2025-10-31  
**Version**: v3.5.1 → v4.0.0  
**Objectif**: Cartographie détaillée de toutes les méthodes à extraire

---

## 📊 STATISTIQUES

| Métrique | Valeur |
|----------|--------|
| **Lignes totales** | 14,280 lignes |
| **Taille fichier** | 568 KB |
| **Méthodes totales** | 463 méthodes |
| **Méthodes async** | 27 méthodes |
| **Classes** | 1 classe principale (ProductionDashboard) |

---

## 🗄️ DATA SERVICE (data/data-service.js)

**Responsabilité**: Gestion des données de production (CRUD)

### Méthodes à extraire (30+ méthodes)

| Méthode actuelle | Nouvelle signature | Priorité | Async |
|------------------|-------------------|----------|-------|
| `loadTableData()` | `fetchProductionData(date, team)` | 🔴 HIGH | ✅ |
| `saveData()` | `saveProductionEntry(data)` | 🔴 HIGH | ✅ |
| `deleteEntry()` | `deleteProductionEntry(id)` | 🔴 HIGH | ✅ |
| `loadMainTableData()` | `fetchMainTableData()` | 🔴 HIGH | ✅ |
| `getTableData()` | `getProductionData()` | 🟡 MED | ❌ |
| `getProductionDataForReport()` | `getReportData(filters)` | 🟡 MED | ❌ |
| `getActiveTable()` | `getActiveTableRef()` | 🟢 LOW | ❌ |
| `getActiveTableBody()` | `getActiveTableBodyRef()` | 🟢 LOW | ❌ |
| `findRowByHourTeam()` | `findRowByHourTeam(hour, team)` | 🟡 MED | ❌ |

**API Publique**:
```javascript
class DataService {
  async fetchProductionData(date, team = 'all')
  async saveProductionEntry(data)
  async updateProductionEntry(id, updates)
  async deleteProductionEntry(id)
  
  getProductionData()
  getReportData(filters)
  findRowByHourTeam(hour, team)
  
  // Events emitted:
  // - 'data:loaded'
  // - 'data:saved'
  // - 'data:updated'
  // - 'data:deleted'
}
```

**Taille estimée**: ~800-1000 lignes

---

## 🔄 SYNC SERVICE (data/sync-service.js)

**Responsabilité**: Synchronisation temps réel et queue management

### Méthodes à extraire (15-20 méthodes)

| Méthode actuelle | Nouvelle signature | Priorité | Async |
|------------------|-------------------|----------|-------|
| `startBackgroundSync()` | `startPolling(interval)` | 🔴 HIGH | ❌ |
| `stopBackgroundSync()` | `stopPolling()` | 🔴 HIGH | ❌ |
| `syncWithServer()` | `synchronize()` | 🔴 HIGH | ✅ |
| Queue Manager methods | `queueManager.*` | 🟡 MED | ✅ |

**API Publique**:
```javascript
class SyncService {
  startPolling(interval = 30000)
  stopPolling()
  async synchronize()
  forceSync()
  getStatus()
  
  // Events emitted:
  // - 'sync:started'
  // - 'sync:completed'
  // - 'sync:failed'
}
```

**Taille estimée**: ~400-600 lignes

---

## 💾 CACHE SERVICE (data/cache-service.js)

**Responsabilité**: Gestion du cache localStorage

### Méthodes à extraire (10-15 méthodes)

| Méthode actuelle | Nouvelle signature | Priorité | Async |
|------------------|-------------------|----------|-------|
| `saveToLocalCache()` | `set(key, value, ttl)` | 🔴 HIGH | ❌ |
| `restoreFromLocalCache()` | `get(key)` | 🔴 HIGH | ❌ |
| `cleanLocalCache()` | `clear(pattern)` | 🟡 MED | ❌ |
| `restoreAllAIBrainIcons()` | Déplacer vers UI | 🟢 LOW | ❌ |

**API Publique**:
```javascript
class CacheService {
  get(key, defaultValue = null)
  set(key, value, ttl = 3600000)
  delete(key)
  clear(pattern = null)
  has(key)
  
  // Events emitted:
  // - 'cache:set'
  // - 'cache:cleared'
}
```

**Taille estimée**: ~300-400 lignes

---

## 🎨 TABLE RENDERER (ui/table-renderer.js)

**Responsabilité**: Rendu et mise à jour du tableau de production

### Méthodes à extraire (80-100 méthodes) - PLUS GROS MODULE

| Méthode actuelle | Nouvelle signature | Priorité | Async |
|------------------|-------------------|----------|-------|
| `renderTable()` | `render(data)` | 🔴 HIGH | ❌ |
| `renderMainTableData()` | `renderMainTable(data)` | 🔴 HIGH | ❌ |
| `createTableRow()` | `renderRow(rowData)` | 🔴 HIGH | ❌ |
| `createTeamTableRow()` | `renderTeamRow(rowData)` | 🔴 HIGH | ❌ |
| `updateCell()` | `updateCell(id, field, value)` | 🔴 HIGH | ❌ |
| `updateRowDowntimeDisplay()` | `updateDowntimeDisplay(row)` | 🟡 MED | ❌ |
| `updateRowPerformance()` | `updatePerformance(row)` | 🟡 MED | ❌ |
| `addRowEventListeners()` | `attachEventListeners(row)` | 🔴 HIGH | ❌ |
| `clearTableVisually()` | `clear()` | 🟢 LOW | ❌ |
| `getSmartDowntimeDisplay()` | `formatDowntime(minutes)` | 🟡 MED | ❌ |
| `getLineStatusContent()` | `getStatusHTML(status)` | 🟡 MED | ❌ |
| `getColorClass()` | `getColorClass(status)` | 🟢 LOW | ❌ |

**Méthodes d'affichage**:
- `showProductionTableWidths()`
- `showProductionOnly()`
- `showAllDatasets()`
- `hideAllDatasets()`

**API Publique**:
```javascript
class TableRenderer {
  render(data)
  renderMainTable(data)
  renderRow(rowData, index)
  updateRow(rowId, data)
  updateCell(cellId, value)
  refresh()
  clear()
  
  // Événements
  attachEventListeners(row)
  
  // Events emitted:
  // - 'table:rendered'
  // - 'table:row:updated'
  // - 'table:cell:updated'
  // - 'table:cleared'
}
```

**Taille estimée**: ~1500-2000 lignes (le plus gros module)

---

## 📊 KPI DISPLAY (ui/kpi-display.js)

**Responsabilité**: Affichage des indicateurs de performance (TRS/TRG/TRQ)

### Méthodes à extraire (40-50 méthodes)

| Méthode actuelle | Nouvelle signature | Priorité | Async |
|------------------|-------------------|----------|-------|
| `updateKPIs()` | `update(data)` | 🔴 HIGH | ❌ |
| `updateKPIsFromTable()` | `updateFromTable()` | 🔴 HIGH | ❌ |
| `calculateTRSMetrics()` | Délégation production-calculations | 🔴 HIGH | ❌ |
| `calculateTRSData()` | Délégation production-calculations | 🔴 HIGH | ❌ |
| `calculateTRGData()` | Délégation production-calculations | 🔴 HIGH | ❌ |
| `updateTRSGauges()` | `updateGauges(metrics)` | 🟡 MED | ❌ |
| `syncTRSGaugesWithChart()` | `syncWithChart()` | 🟡 MED | ❌ |
| `showTRSOnly()` | `showTRSOnly()` | 🟢 LOW | ❌ |
| `getPerformanceBadge()` | `getBadgeHTML(performance)` | 🟡 MED | ❌ |
| `getPerformanceClass()` | `getPerformanceClass(value)` | 🟢 LOW | ❌ |
| `getPerformanceSummary()` | `getSummary()` | 🟡 MED | ❌ |

**Performance indicators**:
- `updateHourlyPerformances()`
- `updateHourlyPerformanceIndicators()`
- `calculateHourPerformance()`
- `applyPerformanceStatus()`
- `addPerformanceBadge()`

**API Publique**:
```javascript
class KPIDisplay {
  update(data)
  updateFromTable()
  updateGauges(metrics)
  syncWithChart()
  refresh()
  
  // Formatting
  getBadgeHTML(performance)
  getPerformanceClass(value)
  getSummary()
  
  // Events emitted:
  // - 'kpi:updated'
  // - 'kpi:refreshed'
}
```

**Taille estimée**: ~800-1000 lignes

---

## 📈 CHART MANAGER (ui/chart-manager.js)

**Responsabilité**: Gestion des graphiques (Chart.js)

### Méthodes à extraire (30-40 méthodes)

| Méthode actuelle | Nouvelle signature | Priorité | Async |
|------------------|-------------------|----------|-------|
| `initChart()` | `create(type, config)` | 🔴 HIGH | ❌ |
| `updateChart()` | `update(data)` | 🔴 HIGH | ❌ |
| `updateChartData()` | `updateData(datasets)` | 🔴 HIGH | ❌ |
| `updateChartFromTable()` | `updateFromTable()` | 🔴 HIGH | ❌ |
| `updateChartFromTableData()` | `updateFromData(data)` | 🔴 HIGH | ❌ |
| `updateChartFromTableDirect()` | `updateDirect(data)` | 🟡 MED | ❌ |
| `scheduleChartUpdate()` | `scheduleUpdate(delay)` | 🟡 MED | ❌ |
| `performChartUpdate()` | `performUpdate()` | 🟡 MED | ❌ |
| `performChartUpdateInstant()` | `performInstantUpdate()` | 🟡 MED | ❌ |
| `debugRefreshChart()` | `debug()` | 🟢 LOW | ❌ |
| `syncCheckboxesWithChart()` | `syncCheckboxes()` | 🟢 LOW | ❌ |

**API Publique**:
```javascript
class ChartManager {
  create(id, type, config)
  update(id, data)
  updateData(id, datasets)
  destroy(id)
  
  // Anti-oscillation
  scheduleUpdate(id, delay = 1000)
  performUpdate(id)
  
  // Sync
  syncCheckboxes()
  
  // Events emitted:
  // - 'chart:created'
  // - 'chart:updated'
  // - 'chart:destroyed'
}
```

**Taille estimée**: ~800-1000 lignes

---

## 🪟 MODAL MANAGER (ui/modal-manager.js)

**Responsabilité**: Gestion centralisée des modales

### Méthodes à extraire (15-20 méthodes)

| Méthode actuelle | Nouvelle signature | Priorité | Async |
|------------------|-------------------|----------|-------|
| `showEditModal()` | `openEdit(data)` | 🔴 HIGH | ❌ |
| `hideEditModal()` | `closeEdit()` | 🔴 HIGH | ❌ |
| `showConfigModal()` | `openConfig()` | 🟡 MED | ❌ |
| `showReportModal()` | `openReport()` | 🟡 MED | ❌ |
| `showAIModalWithSolutions()` | `openAISolutions(data)` | 🟡 MED | ❌ |
| `createAIDiagnosticModal()` | `createAIDiagnostic(data)` | 🟡 MED | ❌ |
| `closeAIModal()` | `closeAI()` | 🟡 MED | ❌ |
| `closeModal()` | `close(modalId)` | 🔴 HIGH | ❌ |
| `closeJustificationDetailsModal()` | `closeJustificationDetails()` | 🟡 MED | ❌ |

**API Publique**:
```javascript
class ModalManager {
  open(type, options = {})
  close(modalId)
  closeAll()
  isOpen(modalId)
  
  // Specific modals
  openEdit(data)
  openConfig()
  openReport()
  openAISolutions(data)
  
  // Events emitted:
  // - 'modal:opened'
  // - 'modal:closed'
}
```

**Taille estimée**: ~400-600 lignes

---

## 🔔 NOTIFICATION SERVICE (ui/notification-service.js)

**Responsabilité**: Notifications et alertes utilisateur

### Méthodes à extraire (15-20 méthodes)

| Méthode actuelle | Nouvelle signature | Priorité | Async |
|------------------|-------------------|----------|-------|
| `showQuickMessage()` | `show(message, type)` | 🔴 HIGH | ❌ |
| `showQuickSuccess()` | `success(message)` | 🔴 HIGH | ❌ |
| `showQuickWarning()` | `warning(message)` | 🔴 HIGH | ❌ |
| `showError()` | `error(message)` | 🔴 HIGH | ❌ |
| `showNotification()` | `notify(message, options)` | 🟡 MED | ❌ |
| `showCriticalAlert()` | `critical(message)` | 🟡 MED | ❌ |
| `showAIAlert()` | `aiAlert(message)` | 🟢 LOW | ❌ |
| `renderNotificationCard()` | `renderCard(data)` | 🟢 LOW | ❌ |

**API Publique**:
```javascript
class NotificationService {
  show(message, type = 'info', duration = 3000)
  success(message)
  warning(message)
  error(message)
  critical(message)
  
  // AI notifications
  aiAlert(message, solutions = [])
  
  // Events emitted:
  // - 'notification:shown'
  // - 'notification:dismissed'
}
```

**Taille estimée**: ~200-300 lignes

---

## ⏱️ DOWNTIME MANAGEMENT (features/downtime-management.js)

**Responsabilité**: Gestion des temps d'arrêt et justifications

### Méthodes à extraire (40-50 méthodes)

| Méthode actuelle | Nouvelle signature | Priorité | Async |
|------------------|-------------------|----------|-------|
| `calculateDowntime()` | Délégation production-calculations | 🔴 HIGH | ❌ |
| `openDowntimeJustification()` | `openJustification(hour, team)` | 🔴 HIGH | ❌ |
| `openDowntimeJustificationFromAlert()` | `openJustificationFromAlert(data)` | 🟡 MED | ❌ |
| `closeDowntimeJustification()` | `closeJustification()` | 🔴 HIGH | ❌ |
| `selectDowntimeCause()` | `selectCause(cause)` | 🟡 MED | ❌ |
| `getDowntimeCauses()` | `getCauses()` | 🟡 MED | ❌ |
| `updateDowntimeCell()` | `updateCell(cell, data)` | 🔴 HIGH | ❌ |
| `updateJustifiedDowntimes()` | `updateJustifications(data)` | 🟡 MED | ❌ |
| `recalculateAllDowntimes()` | `recalculateAll()` | 🟡 MED | ❌ |
| `scanAndBlinkDowntimes()` | `scanAndBlink()` | 🟢 LOW | ❌ |
| `displayJustificationDetails()` | `displayDetails(data)` | 🟡 MED | ❌ |
| `displayTopDowntimes()` | `displayTop(count)` | 🟢 LOW | ❌ |
| `generateTopDowntimesHTML()` | `generateTopHTML(data)` | 🟢 LOW | ❌ |
| `loadTopDowntimesFromTable()` | `loadTopFromTable()` | 🟢 LOW | ❌ |
| `updateTopDowntimes()` | `updateTop()` | 🟢 LOW | ❌ |
| `analyzeDowntimePatternsCosmetic()` | `analyzePatterns()` | 🟢 LOW | ❌ |

**API Publique**:
```javascript
class DowntimeManagement {
  // Justifications
  openJustification(hour, team)
  closeJustification()
  saveJustification(data)
  
  // Calculs
  calculate(data) // Délègue à production-calculations
  recalculateAll()
  
  // Affichage
  updateCell(cell, data)
  displayDetails(data)
  displayTop(count)
  
  // Analyse
  analyzePatterns()
  
  // Events emitted:
  // - 'downtime:calculated'
  // - 'downtime:justified'
  // - 'downtime:recalculated'
}
```

**Taille estimée**: ~800-1000 lignes

---

## 👥 TEAM MANAGEMENT (features/team-management.js)

**Responsabilité**: Gestion des équipes et filtrage

### Méthodes à extraire (15-20 méthodes)

| Méthode actuelle | Nouvelle signature | Priorité | Async |
|------------------|-------------------|----------|-------|
| `filterByTeam()` | `setActiveTeam(team)` | 🔴 HIGH | ❌ |
| `updateTeamStats()` | `calculateStats(team)` | 🔴 HIGH | ❌ |
| `updateSingleTeamStats()` | `calculateSingleStats(team)` | 🟡 MED | ❌ |
| `createTeamTableRow()` | Délégation table-renderer | 🟡 MED | ❌ |

**API Publique**:
```javascript
class TeamManagement {
  setActiveTeam(team)
  getActiveTeam()
  
  calculateStats(team)
  compareTeams()
  
  // Events emitted:
  // - 'team:changed'
  // - 'team:stats:updated'
}
```

**Taille estimée**: ~400-600 lignes

---

## 🤖 AI DIAGNOSTIC (features/ai-diagnostic.js)

**Responsabilité**: Chat diagnostic IA et analyse de contexte

### Méthodes à extraire (30-40 méthodes)

| Méthode actuelle | Nouvelle signature | Priorité | Async |
|------------------|-------------------|----------|-------|
| `openAIChat()` | `openChat(hour, team)` | 🔴 HIGH | ❌ |
| `closeChat()` | `closeChat()` | 🔴 HIGH | ❌ |
| `addChatMessage()` | `addMessage(message, role)` | 🔴 HIGH | ❌ |
| `clearChatMessages()` | `clearMessages()` | 🟡 MED | ❌ |
| `analyzeUserMessage()` | `analyzeMessage(message)` | 🟡 MED | ✅ |
| `analyzeInitialProblem()` | `analyzeProblem(data)` | 🟡 MED | ✅ |
| `showQuickAnswers()` | `showQuickAnswers()` | 🟢 LOW | ❌ |
| `showDetailedSolutions()` | `showDetailedSolutions(data)` | 🟡 MED | ❌ |
| `showIntelligentFallback()` | `showFallback()` | 🟢 LOW | ❌ |
| `getInstantSolution()` | `getInstantSolution(problem)` | 🟡 MED | ❌ |
| `cleanupDiagnosticListeners()` | `cleanup()` | 🟢 LOW | ❌ |
| `cleanupAIModals()` | `cleanupModals()` | 🟢 LOW | ❌ |

**Solutions IA** (OLD - à migrer vers ai-solutions.js):
- `_getSolutionsRemplissage_OLD()`
- `_getSolutionsBouchage_OLD()`
- `_getSolutionsConditionnement_OLD()`
- `_getSolutionsConvoyage_OLD()`
- `_getSolutionsEmballage_OLD()`
- `_getSolutionsEtiquetage_OLD()`
- `_getSolutionsMelange_OLD()`
- `_getSolutionsQualite_OLD()`
- `_getSolutionsArretsPlannifies_OLD()`
- `_getSolutionsGeneriques_OLD()`

**API Publique**:
```javascript
class AIDiagnostic {
  openChat(hour, team, context)
  closeChat()
  
  addMessage(message, role = 'user')
  clearMessages()
  
  async analyzeMessage(message)
  async analyzeProblem(data)
  
  getInstantSolution(problem)
  
  // Events emitted:
  // - 'ai:chat:opened'
  // - 'ai:chat:closed'
  // - 'ai:message:sent'
  // - 'ai:solution:generated'
}
```

**Taille estimée**: ~600-800 lignes

---

## 📄 AI REPORT (features/ai-report.js)

**Responsabilité**: Rapports IA et analyse de tendances

### Méthodes à extraire (20-30 méthodes)

| Méthode actuelle | Nouvelle signature | Priorité | Async |
|------------------|-------------------|----------|-------|
| `generateReport()` | `generate(date, team)` | 🔴 HIGH | ✅ |
| `showReportModal()` | Délégation modal-manager | 🟡 MED | ❌ |
| `calculateAdvancedStats()` | `calculateStats(data)` | 🟡 MED | ❌ |
| `calculateDetailedKPIs()` | `calculateKPIs(data)` | 🟡 MED | ❌ |
| `calculateInnovationOpportunities()` | `calculateOpportunities(data)` | 🟢 LOW | ❌ |

**API Publique**:
```javascript
class AIReport {
  async generate(date, team = 'all')
  export(format = 'pdf')
  schedule(interval)
  
  calculateStats(data)
  calculateOpportunities(data)
  
  // Events emitted:
  // - 'ai:report:generated'
  // - 'ai:report:exported'
}
```

**Taille estimée**: ~400-600 lignes

---

## 🏃 PRODUCTION TRACKING (features/production-tracking.js)

**Responsabilité**: Suivi de production en temps réel

### Méthodes à extraire (20-30 méthodes)

| Méthode actuelle | Nouvelle signature | Priorité | Async |
|------------------|-------------------|----------|-------|
| `calculatePerformance()` | Délégation production-calculations | 🔴 HIGH | ❌ |
| `calculateHourPerformance()` | Délégation production-calculations | 🔴 HIGH | ❌ |
| `calculateTimeStatus()` | `getTimeStatus()` | 🟡 MED | ❌ |
| `activateCurrentHour()` | `activateHour(hour)` | 🟡 MED | ❌ |
| `deactivateHour()` | `deactivateHour(hour)` | 🟡 MED | ❌ |
| `addProgressIndicator()` | `addProgress(hour)` | 🟢 LOW | ❌ |

**API Publique**:
```javascript
class ProductionTracking {
  getCurrentPerformance()
  getHourlyStats()
  predictEndOfDay()
  
  activateHour(hour)
  deactivateHour(hour)
  
  // Events emitted:
  // - 'production:performance:updated'
  // - 'production:hour:activated'
  // - 'production:alert'
}
```

**Taille estimée**: ~600-800 lignes

---

## ⏰ TIME INDICATOR (ui/time-indicator.js)

**Responsabilité**: Indicateur de temps style Street Fighter

### Méthodes à extraire (10-15 méthodes)

| Méthode actuelle | Nouvelle signature | Priorité | Async |
|------------------|-------------------|----------|-------|
| `startTimeProgress()` | `start()` | 🔴 HIGH | ❌ |
| `stopTimeProgress()` | `stop()` | 🔴 HIGH | ❌ |
| `updateTimeProgress()` | `update()` | 🟡 MED | ❌ |
| `addProgressIndicator()` | `addIndicator(element)` | 🟡 MED | ❌ |
| `debugTimeProgress()` | `debug()` | 🟢 LOW | ❌ |

**API Publique**:
```javascript
class TimeIndicator {
  start()
  stop()
  update()
  
  // Events emitted:
  // - 'time:progress:started'
  // - 'time:progress:updated'
}
```

**Taille estimée**: ~200-300 lignes

---

## 🗄️ BACKUP SERVICE (data/backup-service.js)

**Responsabilité**: Sauvegardes automatiques

### Méthodes à extraire (10-15 méthodes)

| Méthode actuelle | Nouvelle signature | Priorité | Async |
|------------------|-------------------|----------|-------|
| Backup manager existant | `createBackup()` | 🟡 MED | ❌ |
| `captureSnapshot()` | `snapshot()` | 🟡 MED | ❌ |
| `restoreSnapshot()` | `restore(backupId)` | 🟡 MED | ❌ |
| `cleanOldBackups()` | `cleanup()` | 🟢 LOW | ❌ |

**API Publique**:
```javascript
class BackupService {
  createBackup()
  restore(backupId)
  scheduleAutoBackup(interval)
  cleanup()
  
  // Events emitted:
  // - 'backup:created'
  // - 'backup:restored'
}
```

**Taille estimée**: ~200-300 lignes

---

## ↩️ HISTORY SERVICE (data/history-service.js)

**Responsabilité**: Gestion Undo/Redo

### Méthodes à extraire (10-15 méthodes)

| Méthode actuelle | Nouvelle signature | Priorité | Async |
|------------------|-------------------|----------|-------|
| History manager existant | `pushState(state)` | 🟡 MED | ❌ |
| `captureSnapshot()` | `snapshot()` | 🟡 MED | ❌ |
| `restoreSnapshot()` | `undo()` | 🟡 MED | ❌ |

**API Publique**:
```javascript
class HistoryService {
  pushState(state)
  undo()
  redo()
  canUndo()
  canRedo()
  clear()
  
  // Events emitted:
  // - 'history:state:pushed'
  // - 'history:undo'
  // - 'history:redo'
}
```

**Taille estimée**: ~200-300 lignes

---

## 🏗️ DASHBOARD CORE (core/dashboard-core.js)

**Responsabilité**: Classe ProductionDashboard allégée (orchestrateur)

### Méthodes conservées (20-30 méthodes)

| Méthode | Priorité | Description |
|---------|----------|-------------|
| `constructor()` | 🔴 HIGH | Initialisation |
| `init()` | 🔴 HIGH | Initialisation des modules |
| `loadInitialData()` | 🔴 HIGH | Chargement initial |
| `destroy()` | 🟡 MED | Nettoyage |
| `handleDataUpdate()` | 🟡 MED | Coordination des mises à jour |
| Event handlers | 🟡 MED | Gestion des événements globaux |

**API Publique**:
```javascript
class ProductionDashboard {
  constructor(options = {})
  
  async init()
  async loadInitialData()
  destroy()
  
  // Coordination
  handleDataUpdate(data)
  handleError(error)
  
  // Events emitted:
  // - 'dashboard:initialized'
  // - 'dashboard:ready'
  // - 'dashboard:error'
}
```

**Taille estimée**: ~500-800 lignes (DRASTIQUE réduction vs 14,280 lignes actuelles)

---

## 📋 RÉSUMÉ DES MODULES

| Module | Lignes estimées | Méthodes | Priorité | Statut |
|--------|----------------|----------|----------|--------|
| **data/data-service.js** | 800-1000 | ~30 | 🔴 HIGH | ⏳ Pending |
| **data/sync-service.js** | 400-600 | ~15 | 🔴 HIGH | ⏳ Pending |
| **data/cache-service.js** | 300-400 | ~10 | 🔴 HIGH | ⏳ Pending |
| **data/backup-service.js** | 200-300 | ~10 | 🟡 MED | ⏳ Pending |
| **data/history-service.js** | 200-300 | ~10 | 🟡 MED | ⏳ Pending |
| **ui/table-renderer.js** | 1500-2000 | ~80 | 🔴 HIGH | ⏳ Pending |
| **ui/kpi-display.js** | 800-1000 | ~40 | 🔴 HIGH | ⏳ Pending |
| **ui/chart-manager.js** | 800-1000 | ~30 | 🔴 HIGH | ⏳ Pending |
| **ui/modal-manager.js** | 400-600 | ~15 | 🟡 MED | ⏳ Pending |
| **ui/notification-service.js** | 200-300 | ~15 | 🟡 MED | ⏳ Pending |
| **ui/time-indicator.js** | 200-300 | ~10 | 🟢 LOW | ⏳ Pending |
| **features/downtime-management.js** | 800-1000 | ~40 | 🔴 HIGH | ⏳ Pending |
| **features/team-management.js** | 400-600 | ~15 | 🟡 MED | ⏳ Pending |
| **features/production-tracking.js** | 600-800 | ~20 | 🟡 MED | ⏳ Pending |
| **features/ai-diagnostic.js** | 600-800 | ~30 | 🟡 MED | ⏳ Pending |
| **features/ai-report.js** | 400-600 | ~20 | 🟢 LOW | ⏳ Pending |
| **core/dashboard-core.js** | 500-800 | ~25 | 🔴 HIGH | ⏳ Pending |
| **TOTAL** | **~10,000-13,000** | **~430** | - | - |

**Réduction attendue**: 14,280 lignes → ~3,000 lignes dans app.js (refactorisation de ~80%)

---

## 🎯 PRIORITÉS D'EXTRACTION

### Phase 1: DATA (Fondations)
1. 🔴 **data-service.js** - Base de toutes les opérations
2. 🔴 **sync-service.js** - Synchronisation critique
3. 🔴 **cache-service.js** - Performance

### Phase 2: UI (Affichage)
1. 🔴 **table-renderer.js** - Plus gros module, prioritaire
2. 🔴 **kpi-display.js** - Affichage critique
3. 🔴 **chart-manager.js** - Visualisation

### Phase 3: FEATURES (Métier)
1. 🔴 **downtime-management.js** - Fonctionnalité critique
2. 🟡 **team-management.js** - Filtrage important
3. 🟡 **production-tracking.js** - Suivi temps réel

### Phase 4: FINITION
1. 🟡 **modal-manager.js** - UX
2. 🟡 **notification-service.js** - Feedback utilisateur
3. 🟢 **ai-diagnostic.js** - Features avancées
4. 🟢 **ai-report.js** - Rapports

---

**Créé par**: Assistant IA  
**Date**: 2025-10-31  
**Statut**: 🔴 **PLANNING COMPLET**
