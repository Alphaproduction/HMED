# UI Modules Documentation

User Interface modules responsible for rendering, displaying, and managing all visual components.

## 📂 Module Overview

| Module | Size | Status | Methods | Purpose |
|--------|------|--------|---------|---------|
| `table-renderer.js` | 8.0 KB | ✅ Skeleton | 0/15 extracted | Production data table rendering |
| `kpi-display.js` | 8.0 KB | ✅ Skeleton | 0/12 extracted | KPI metrics display and updates |
| `chart-manager.js` | 9.6 KB | ✅ Skeleton | 0/15 extracted | Chart.js visualization management |
| `modal-manager.js` | 10.7 KB | ✅ Skeleton | 0/16 extracted | Modal dialogs and popups |
| `time-indicator.js` | 9.2 KB | ✅ Skeleton | 0/12 extracted | Time, shift, and clock display |
| `notification-service.js` | 11.9 KB | ✅ Skeleton | 0/18 extracted | Toast notifications and alerts |

**Total**: 6 modules, 57.4 KB, 0/88 methods extracted

---

## 🎨 table-renderer.js

### Purpose
Handles all table rendering operations including:
- Row and cell creation/updates
- Sorting and filtering
- Selection and highlighting
- CSV export

### Key API

```javascript
// Initialize
const tableRenderer = new TableRenderer(containerElement, {
  editable: true,
  sortable: true,
  filterable: true
});

// Render data
tableRenderer.render(productionData);

// Update specific row
tableRenderer.updateRow(5, { production: 160, downtime: 0 });

// Sort table
tableRenderer.sortBy('production', 'desc');

// Filter rows
tableRenderer.filter({ team: 'A' });

// Export to CSV
const csv = tableRenderer.exportToCSV();
```

### Events Emitted
- `table:rendered` - Table fully rendered
- `table:row-clicked` - User clicks row
- `table:cell-edited` - Cell value edited
- `table:sorted` - Table sorted
- `table:filtered` - Table filtered

### Events Listened
- `data:loaded` - Re-render with new data
- `ui:theme-changed` - Update table styling

### Extraction Status
- ❌ Not started
- Target: Extract ~450 lines from app.js
- Priority: HIGH (Phase 3)

---

## 📊 kpi-display.js

### Purpose
Manages Key Performance Indicator display:
- Real-time KPI updates
- Animated value changes
- Threshold warnings
- Trend indicators

### Key API

```javascript
// Initialize
const kpiDisplay = new KPIDisplay(containerElement, {
  animated: true,
  thresholds: {
    trs: { warning: 85, error: 80 },
    downtime: { warning: 60, error: 120 }
  }
});

// Update all KPIs
kpiDisplay.updateAll({
  trs: 87.5,
  production: 2450,
  downtime: 45,
  efficiency: 92.3
});

// Update single KPI
kpiDisplay.update('trs', 89.2);

// Show trend
kpiDisplay.showTrend('trs', 'up', 2.5);

// Get current values
const kpis = kpiDisplay.getCurrentValues();
```

### Events Emitted
- `kpi:updated` - KPI values updated
- `kpi:threshold-exceeded` - KPI exceeds threshold

### Events Listened
- `data:loaded` - Recalculate KPIs
- `calculations:kpi-calculated` - Update specific KPI

### Extraction Status
- ❌ Not started
- Target: Extract ~120 lines from app.js
- Priority: HIGH (Phase 3)

---

## 📈 chart-manager.js

### Purpose
Manages Chart.js instances for data visualization:
- Chart creation and updates
- Multiple chart types support
- Dynamic data updates
- Image export

### Key API

```javascript
// Initialize
const chartManager = new ChartManager(canvasElement, {
  type: 'line',
  responsive: true
});

// Create chart
chartManager.create({
  labels: ['06:00', '07:00', '08:00'],
  datasets: [{
    label: 'Production',
    data: [150, 145, 160]
  }]
});

// Update chart
chartManager.update({ datasets: [newData] });

// Change chart type
chartManager.changeType('bar');

// Export as image
const imageUrl = chartManager.exportImage('png');
```

### Events Emitted
- `chart:rendered` - Chart rendered
- `chart:updated` - Chart data updated
- `chart:clicked` - User clicks chart

### Events Listened
- `data:loaded` - Update chart
- `ui:theme-changed` - Update colors

### Extraction Status
- ❌ Not started
- Target: Extract ~150 lines from app.js
- Priority: MEDIUM (Phase 3)

---

## 🪟 modal-manager.js

### Purpose
Centralized modal management:
- Modal lifecycle (open/close)
- Modal stacking
- Confirmation dialogs
- Alert/prompt modals

### Key API

```javascript
// Initialize
const modalManager = new ModalManager({
  closeOnEscape: true,
  closeOnBackdrop: true,
  stackable: false
});

// Register modal
modalManager.register('delete-confirm', modalElement, {
  onConfirm: () => console.log('Confirmed'),
  onCancel: () => console.log('Cancelled')
});

// Open modal
const result = await modalManager.open('delete-confirm', { itemId: 123 });

// Show confirmation
const confirmed = await modalManager.confirm({
  title: 'Supprimer?',
  message: 'Cette action est irréversible.',
  type: 'danger'
});

// Show alert
await modalManager.alert({
  title: 'Succès',
  message: 'Opération réussie!',
  type: 'success'
});

// Prompt for input
const name = await modalManager.prompt({
  title: 'Nom',
  message: 'Entrez le nom:',
  placeholder: 'Équipe A'
});
```

### Events Emitted
- `modal:opened` - Modal opened
- `modal:closed` - Modal closed
- `modal:confirmed` - User confirmed
- `modal:cancelled` - User cancelled

### Events Listened
- `ui:show-modal` - Show specific modal
- `ui:hide-modal` - Hide specific modal

### Extraction Status
- ❌ Not started
- Target: Extract ~200 lines from app.js
- Priority: MEDIUM (Phase 3)

---

## ⏰ time-indicator.js

### Purpose
Manages time, shift, and clock display:
- Real-time clock updates
- Current shift indicator
- Shift transitions
- Time-based events

### Key API

```javascript
// Initialize
const timeIndicator = new TimeIndicator(containerElement, {
  showSeconds: true,
  showShift: true,
  autoUpdate: true,
  shifts: {
    'A': { start: '06:00', end: '14:00', name: 'Matin' },
    'B': { start: '14:00', end: '22:00', name: 'Après-midi' },
    'C': { start: '22:00', end: '06:00', name: 'Nuit' }
  }
});

// Manual update
timeIndicator.update(new Date());

// Get current shift
const shift = timeIndicator.getCurrentShift();

// Get time remaining in shift
const remaining = timeIndicator.getShiftTimeRemaining();

// Pause/resume updates
timeIndicator.pause();
timeIndicator.resume();
```

### Events Emitted
- `time:updated` - Time display updated
- `time:shift-changed` - Shift changed
- `time:hour-changed` - Hour changed

### Events Listened
- `data:loaded` - Update based on data timestamp

### Extraction Status
- ❌ Not started
- Target: Extract ~80 lines from app.js
- Priority: LOW (Phase 3)

---

## 🔔 notification-service.js

### Purpose
User feedback and notification system:
- Toast notifications
- Auto-dismiss with timers
- Notification queuing
- Multiple types (success, error, warning, info)

### Key API

```javascript
// Initialize
const notificationService = new NotificationService({
  defaultDuration: 5000,
  maxStack: 5,
  position: 'top-right'
});

// Show notification
notificationService.show({
  message: 'Données sauvegardées!',
  type: 'success',
  duration: 3000
});

// Shorthand methods
notificationService.success('Opération réussie!');
notificationService.error('Erreur de chargement');
notificationService.warning('Mode cache activé');
notificationService.info('Synchronisation en cours...');

// Dismiss notification
notificationService.dismiss(notificationId);

// Dismiss all
notificationService.dismissAll();
```

### Events Emitted
- `notification:shown` - Notification displayed
- `notification:dismissed` - Notification dismissed
- `notification:clicked` - User clicks notification

### Events Listened
- `data:error` - Show error notification
- `data:saved` - Show success notification
- `sync:completed` - Show sync notification

### Extraction Status
- ❌ Not started
- Target: Extract ~60 lines from app.js
- Priority: MEDIUM (Phase 3)

---

## 🏗️ Development Principles

### 1. **No Business Logic**
UI modules should NEVER contain business logic:
- ❌ Calculating KPIs → Use `calculations/` modules
- ❌ Fetching data → Use `data/` modules
- ❌ Managing state → Use `core/state-manager`
- ✅ Rendering data
- ✅ Handling user interactions
- ✅ Emitting UI events

### 2. **Event-Driven Communication**
UI modules communicate via EventBus only:
```javascript
// ✅ CORRECT: Emit event
window.eventBus.emit('table:row-clicked', { rowIndex: 5 });

// ❌ WRONG: Direct method call
dataService.loadData(); // Don't do this from UI
```

### 3. **Pure Rendering Functions**
Rendering should be deterministic:
```javascript
// ✅ CORRECT: Same input → Same output
render(data) {
  return data.map(row => createRowElement(row));
}

// ❌ WRONG: Side effects in rendering
render(data) {
  this.fetchMoreData(); // Don't fetch during render
  return data.map(...);
}
```

### 4. **Proper Cleanup**
Always implement `destroy()` method:
```javascript
destroy() {
  // Remove event listeners
  window.eventBus.off('data:loaded', this._handleDataLoaded);
  
  // Clear DOM
  this.container.innerHTML = '';
  
  // Release references
  this.currentData = null;
}
```

---

## ✅ Test Plans

### Unit Tests (Jest)

Each UI module should have:
- ✅ **Initialization tests**: Constructor, options, defaults
- ✅ **Rendering tests**: DOM structure, classes, content
- ✅ **Interaction tests**: Clicks, edits, selections
- ✅ **Event tests**: Emits correct events, listens to events
- ✅ **Cleanup tests**: Proper `destroy()` behavior

Example test structure:
```javascript
describe('TableRenderer', () => {
  let tableRenderer;
  let container;
  
  beforeEach(() => {
    container = document.createElement('div');
    tableRenderer = new TableRenderer(container);
  });
  
  afterEach(() => {
    tableRenderer.destroy();
  });
  
  describe('render', () => {
    test('should render table with data', () => {
      const data = [{ hour: '06:00', production: 150 }];
      tableRenderer.render(data);
      expect(container.querySelector('table')).toBeTruthy();
    });
  });
});
```

### Integration Tests

Test UI modules with other modules:
- TableRenderer + DataService
- KPIDisplay + ProductionCalculations
- ChartManager + DataService

---

## 📊 Progress Tracking

| Phase | Status | Modules | Methods Extracted | Completion |
|-------|--------|---------|-------------------|------------|
| **Phase 1 (Skeleton)** | ✅ Complete | 6/6 | 0/88 | 100% |
| **Phase 3 (Extraction)** | ⏳ Pending | 0/6 | 0/88 | 0% |
| **Phase 5 (Testing)** | ⏳ Pending | 0/6 | 0/88 | 0% |

**Next Steps**:
1. ⏳ Wait for Phase 2 (DATA extraction) to complete
2. ⏳ Begin Phase 3 (UI extraction) - Prioritize table-renderer
3. ⏳ Write unit tests for each extracted module
4. ⏳ Integration testing with DATA modules

---

## 🤝 Contributing

When implementing UI modules:

1. **Read METHOD-MAPPING.md** - Check which methods to extract
2. **Follow JSDoc style** - Complete API documentation
3. **Use EventBus** - No direct dependencies between modules
4. **Write tests first** - TDD approach recommended
5. **Update this README** - Mark methods as extracted

---

**Created**: Phase 1  
**Last Updated**: Phase 1 Completion  
**Status**: All skeletons complete, ready for Phase 3 extraction
