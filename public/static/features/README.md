# FEATURES Modules Documentation

Feature modules implementing specific business logic and workflows for production management.

## 📂 Module Overview

| Module | Size | Status | Methods | Purpose |
|--------|------|--------|---------|---------|
| `downtime-management.js` | 10.9 KB | ✅ Skeleton | 0/18 extracted | Downtime tracking and analysis |
| `team-management.js` | 11.3 KB | ✅ Skeleton | 0/20 extracted | Team operations and comparisons |
| `production-tracking.js` | 12.4 KB | ✅ Skeleton | 0/22 extracted | Production monitoring and targets |
| `ai-diagnostic.js` | 12.0 KB | ✅ Skeleton | 0/15 extracted | AI-powered diagnostics |
| `ai-report.js` | 13.6 KB | ✅ Skeleton | 0/16 extracted | AI report generation |

**Total**: 5 modules, 60.2 KB, 0/91 methods extracted

---

## ⏸️ downtime-management.js

### Purpose
Comprehensive downtime management system:
- Record and validate downtime entries
- Categorize by reason
- Calculate downtime statistics
- Threshold monitoring and alerts

### Key API

```javascript
// Initialize
const downtimeManagement = new DowntimeManagement({
  maxDowntimePerHour: 60,
  warningThreshold: 30,
  requireReason: true,
  downtimeReasons: ['Panne machine', 'Changement outil', 'Pause', 'Attente matière']
});

// Record downtime
const downtime = await downtimeManagement.recordDowntime({
  date: '2024-01-15',
  hour: '08:00',
  team: 'A',
  duration: 15,
  reason: 'Changement outil',
  details: 'Changement foret cassé'
});

// Update downtime
await downtimeManagement.updateDowntime(123, {
  duration: 20,
  reason: 'Panne machine'
});

// Get downtime statistics
const stats = downtimeManagement.calculateDowntimeStats({ date: '2024-01-15' });

// Get top reasons
const topReasons = downtimeManagement.getTopReasons(5);

// Export report
const csv = downtimeManagement.exportDowntimeReport({ date: '2024-01-15' }, 'csv');
```

### Events Emitted
- `downtime:recorded` - Downtime recorded
- `downtime:updated` - Downtime updated
- `downtime:deleted` - Downtime deleted
- `downtime:threshold-exceeded` - Exceeds threshold

### Events Listened
- `data:loaded` - Analyze downtime in data
- `table:cell-edited` - Validate downtime edits

### Validation Rules
- Duration must be positive and ≤ `maxDowntimePerHour`
- Reason required if `requireReason` is true
- Date, hour, team are mandatory fields

### Extraction Status
- ❌ Not started
- Target: Extract ~250 lines from app.js
- Priority: HIGH (Phase 4)

---

## 👥 team-management.js

### Purpose
Team lifecycle and performance management:
- CRUD operations for teams
- Team switching and filtering
- Performance comparisons
- Configuration import/export

### Key API

```javascript
// Initialize
const teamManagement = new TeamManagement({
  teams: [
    { id: 'A', name: 'Équipe A', shift: 'Matin', color: '#4CAF50' },
    { id: 'B', name: 'Équipe B', shift: 'Après-midi', color: '#2196F3' },
    { id: 'C', name: 'Équipe C', shift: 'Nuit', color: '#9C27B0' }
  ],
  defaultTeam: 'all'
});

// Set current team
teamManagement.setCurrentTeam('A');

// Get team info
const team = teamManagement.getTeam('A');
const allTeams = teamManagement.getAllTeams();

// Create new team
const newTeam = teamManagement.createTeam({
  id: 'D',
  name: 'Équipe D',
  shift: 'Weekend',
  color: '#FF5722'
});

// Update team
teamManagement.updateTeam('A', { name: 'Équipe Alpha' });

// Get statistics
const stats = teamManagement.getTeamStats('A', {
  startDate: '2024-01-01',
  endDate: '2024-01-31'
});

// Compare teams
const comparison = teamManagement.compareTeams(['A', 'B', 'C'], { date: '2024-01-15' });

// Filter data by team
const teamData = teamManagement.filterByTeam(allData, 'A');

// Export/import configuration
const config = teamManagement.exportTeamsConfig();
teamManagement.importTeamsConfig(config);
```

### Events Emitted
- `team:changed` - Active team changed
- `team:created` - New team created
- `team:updated` - Team updated
- `team:deleted` - Team deleted

### Events Listened
- `ui:team-selector-changed` - Handle team selection
- `data:loaded` - Filter data by current team

### Extraction Status
- ❌ Not started
- Target: Extract ~150 lines from app.js
- Priority: MEDIUM (Phase 4)

---

## 📈 production-tracking.js

### Purpose
Real-time production monitoring and target tracking:
- Track production progress vs targets
- Calculate achievement percentages
- Detect behind/ahead of schedule
- Milestone tracking
- Trend analysis

### Key API

```javascript
// Initialize
const productionTracking = new ProductionTracking({
  dailyTarget: 3840,
  hourlyTarget: 160,
  trackMilestones: true,
  milestones: [1000, 2000, 3000, 3840]
});

// Update targets
productionTracking.updateTarget({ daily: 4000, hourly: 166 });

// Get current production
const total = productionTracking.getCurrentProduction({ date: '2024-01-15' });

// Get target achievement
const achievement = productionTracking.getTargetAchievement('daily');
console.log(`${achievement.toFixed(1)}% de l'objectif atteint`);

// Track hour
productionTracking.trackHour({
  hour: '08:00',
  team: 'A',
  production: 155
});

// Get trend analysis
const trend = productionTracking.getProductionTrend(8);
console.log(trend.direction); // 'increasing', 'decreasing', 'stable'

// Estimate completion
const estimate = productionTracking.estimateCompletion();
console.log(`Objectif atteint vers ${estimate.time}`);

// Get statistics
const stats = productionTracking.getStatistics();

// Export history
const csv = productionTracking.exportHistory('csv');
```

### Events Emitted
- `production:target-updated` - Target changed
- `production:milestone-reached` - Milestone achieved
- `production:behind-schedule` - Behind schedule
- `production:ahead-schedule` - Ahead of schedule

### Events Listened
- `data:loaded` - Track production from data
- `data:saved` - Update tracking

### Calculation Logic
- **Expected Progress**: Based on shift time (06:00-22:00, 16 hours)
- **Achievement**: (Current / Target) × 100
- **Trend**: Linear regression on recent hours
- **Estimation**: Remaining / Average Rate

### Extraction Status
- ❌ Not started
- Target: Extract ~180 lines from app.js
- Priority: HIGH (Phase 4)

---

## 🤖 ai-diagnostic.js

### Purpose
AI-powered production diagnostics and anomaly detection:
- Statistical analysis of production data
- Anomaly detection using z-scores
- Rule-based and AI-powered recommendations
- Health scoring

### Key API

```javascript
// Initialize
const aiDiagnostic = new AIDiagnostic({
  autoAnalyze: true,
  anomalyThreshold: 2.0,
  apiEndpoint: '/api/ai/diagnostic'
});

// Run analysis
const analysis = await aiDiagnostic.analyze(productionData, {
  includeAnomalies: true,
  generateRecommendations: true
});

console.log(analysis.score); // Health score 0-100
console.log(analysis.status); // 'excellent', 'good', 'acceptable', 'concerning', 'critical'

// Get latest analysis
const latest = aiDiagnostic.getLatestAnalysis();

// Get detected anomalies
const anomalies = aiDiagnostic.getAnomalies();

// Get recommendations
const critical = aiDiagnostic.getRecommendations('critical');

// Get history
const history = aiDiagnostic.getHistory(10);

// Export report
const report = aiDiagnostic.exportReport('json');
```

### Events Emitted
- `ai:diagnostic-started` - Analysis started
- `ai:diagnostic-completed` - Analysis complete
- `ai:anomaly-detected` - Anomaly found
- `ai:recommendation-generated` - Recommendation generated

### Events Listened
- `data:loaded` - Auto-analyze if enabled
- `production:behind-schedule` - Analyze issues

### Anomaly Detection
Uses **Z-Score** method:
```
z = (value - mean) / stdDev
```
- **Threshold 2.0**: Medium severity (95% confidence)
- **Threshold 2.5**: High severity (99% confidence)
- **Threshold 3.0**: Critical severity (99.7% confidence)

Types detected:
- `low_production` - Significantly below average
- `high_production` - Significantly above average (can indicate data errors)

### Recommendation Categories
- `downtime` - High downtime detected
- `anomaly` - Statistical anomalies found
- `trend` - Production trend issues

### Extraction Status
- ❌ Not started
- Target: Extract ~200 lines from app.js
- Priority: MEDIUM (Phase 4)

---

## 📝 ai-report.js

### Purpose
Comprehensive AI-powered report generation:
- Multi-format reports (HTML, PDF, Markdown, JSON)
- Executive summaries
- Detailed analysis and trends
- Recommendations integration
- Chart embedding

### Key API

```javascript
// Initialize
const aiReport = new AIReport({
  apiEndpoint: '/api/ai/report',
  includeCharts: true,
  sections: ['summary', 'analysis', 'recommendations', 'details']
});

// Generate report
const report = await aiReport.generate({
  date: '2024-01-15',
  team: 'all',
  format: 'html'
});

// Get current report
const current = aiReport.getCurrentReport();

// Get report history
const history = aiReport.getHistory(5);

// Export to file
aiReport.exportToFile(report, 'rapport-2024-01-15.html');
```

### Report Structure

#### 1. Metadata
- Title, date, team
- Generation timestamp
- Version information

#### 2. Summary
- Total production
- Target achievement percentage
- Total downtime
- Status indicator
- Key highlights

#### 3. Analysis
- Diagnostic score
- Detected anomalies
- Production trends
- Comparison with historical data

#### 4. Recommendations
- AI-generated recommendations
- Prioritized actions
- Root cause analysis

#### 5. Details
- Hourly breakdown
- Team summaries
- Downtime analysis

#### 6. Charts (if enabled)
- Production timeline
- Team comparison
- Downtime distribution

### Output Formats

**HTML**: Styled report ready for viewing/printing
```javascript
const report = await aiReport.generate({ format: 'html' });
```

**PDF**: PDF document (via HTML conversion)
```javascript
const report = await aiReport.generate({ format: 'pdf' });
```

**Markdown**: Plain text markdown format
```javascript
const report = await aiReport.generate({ format: 'markdown' });
```

**JSON**: Raw structured data
```javascript
const report = await aiReport.generate({ format: 'json' });
```

### Events Emitted
- `report:generation-started` - Generation started
- `report:generation-completed` - Report ready
- `report:generation-failed` - Generation failed
- `report:exported` - Report exported to file

### Events Listened
- `ui:generate-report-clicked` - Trigger generation

### Extraction Status
- ❌ Not started
- Target: Extract ~220 lines from app.js
- Priority: LOW (Phase 4)

---

## 🏗️ Development Principles

### 1. **Business Logic Only**
FEATURES modules contain business rules and workflows:
- ✅ Validation logic
- ✅ Calculations and aggregations
- ✅ State transformations
- ✅ External API calls
- ❌ DOM manipulation → Use UI modules
- ❌ Direct database access → Use DATA modules

### 2. **Stateless When Possible**
Prefer stateless functions:
```javascript
// ✅ CORRECT: Stateless
calculateDowntimeStats(data) {
  return data.reduce(...);
}

// ⚠️ Use state only when necessary
class DowntimeManagement {
  constructor() {
    this.currentDowntime = []; // State for caching
  }
}
```

### 3. **Async Operations**
Handle async operations properly:
```javascript
// ✅ CORRECT: Async/await
async recordDowntime(data) {
  try {
    const result = await dataService.save(data);
    window.eventBus.emit('downtime:recorded', { result });
    return result;
  } catch (error) {
    window.eventBus.emit('downtime:error', { error });
    throw error;
  }
}
```

### 4. **Error Handling**
Always handle and emit errors:
```javascript
try {
  // Operation
} catch (error) {
  window.logger.error('[ModuleName] Operation failed:', error);
  window.eventBus.emit('module:error', { error });
  throw error; // Re-throw for caller to handle
}
```

---

## ✅ Test Plans

### Unit Tests (Jest)

Each FEATURES module should have:
- ✅ **Initialization tests**: Constructor, options
- ✅ **CRUD tests**: Create, Read, Update, Delete operations
- ✅ **Validation tests**: Input validation, error handling
- ✅ **Calculation tests**: Business logic, aggregations
- ✅ **Event tests**: Proper event emission
- ✅ **Integration tests**: Works with DATA/CORE modules

Example test structure:
```javascript
describe('DowntimeManagement', () => {
  let downtimeManagement;
  
  beforeEach(() => {
    downtimeManagement = new DowntimeManagement();
  });
  
  describe('recordDowntime', () => {
    test('should record valid downtime', async () => {
      const data = {
        date: '2024-01-15',
        hour: '08:00',
        team: 'A',
        duration: 15,
        reason: 'Panne machine'
      };
      
      const result = await downtimeManagement.recordDowntime(data);
      expect(result).toBeDefined();
      expect(window.eventBus.emit).toHaveBeenCalledWith(
        'downtime:recorded',
        expect.anything()
      );
    });
    
    test('should reject invalid duration', async () => {
      const data = { duration: -5 };
      await expect(downtimeManagement.recordDowntime(data))
        .rejects.toThrow('Validation error');
    });
  });
});
```

---

## 📊 Progress Tracking

| Phase | Status | Modules | Methods Extracted | Completion |
|-------|--------|---------|-------------------|------------|
| **Phase 1 (Skeleton)** | ✅ Complete | 5/5 | 0/91 | 100% |
| **Phase 4 (Extraction)** | ⏳ Pending | 0/5 | 0/91 | 0% |
| **Phase 5 (Testing)** | ⏳ Pending | 0/5 | 0/91 | 0% |

**Next Steps**:
1. ⏳ Complete Phase 2 (DATA) and Phase 3 (UI) first
2. ⏳ Begin Phase 4 (FEATURES extraction)
3. ⏳ Prioritize: downtime-management, production-tracking
4. ⏳ Write comprehensive unit tests
5. ⏳ Integration testing with DATA/UI modules

---

## 🤝 Contributing

When implementing FEATURES modules:

1. **Read METHOD-MAPPING.md** - Check which methods to extract
2. **Follow business rules** - Implement validation logic
3. **Use DATA modules** - Never access database directly
4. **Emit events** - Keep modules decoupled
5. **Write tests** - High coverage for business logic (>85%)
6. **Update this README** - Mark methods as extracted

---

**Created**: Phase 1  
**Last Updated**: Phase 1 Completion  
**Status**: All skeletons complete, ready for Phase 4 extraction
