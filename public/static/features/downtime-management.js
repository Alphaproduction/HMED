/**
 * @fileoverview Downtime Management Module
 * 
 * Manages downtime tracking, recording, and analysis.
 * Handles downtime entry creation, validation, and reporting.
 * 
 * @module features/downtime-management
 * @version 4.0.0
 * @since Phase 1
 * 
 * @requires core/event-bus
 * @requires data/data-service
 * @requires calculations/production-calculations
 * 
 * @fires downtime:recorded - When downtime is recorded
 * @fires downtime:updated - When downtime entry is updated
 * @fires downtime:deleted - When downtime entry is deleted
 * @fires downtime:threshold-exceeded - When downtime exceeds threshold
 * 
 * @listens data:loaded - Analyze downtime in loaded data
 * @listens table:cell-edited - Validate downtime edits
 */

class DowntimeManagement {
  /**
   * Creates a new DowntimeManagement instance
   * 
   * @param {Object} options - Management options
   * @param {number} [options.maxDowntimePerHour=60] - Max downtime per hour (minutes)
   * @param {number} [options.warningThreshold=30] - Warning threshold (minutes)
   * @param {boolean} [options.requireReason=true] - Require reason for downtime
   * @param {Array<string>} [options.downtimeReasons] - Predefined downtime reasons
   * 
   * @example
   * const downtimeManagement = new DowntimeManagement({
   *   maxDowntimePerHour: 60,
   *   warningThreshold: 30,
   *   requireReason: true,
   *   downtimeReasons: ['Panne machine', 'Changement outil', 'Pause', 'Attente matière']
   * });
   */
  constructor(options = {}) {
    this.options = {
      maxDowntimePerHour: 60,
      warningThreshold: 30,
      requireReason: true,
      downtimeReasons: [
        'Panne machine',
        'Changement outil',
        'Maintenance préventive',
        'Attente matière première',
        'Attente opérateur',
        'Problème qualité',
        'Pause réglementaire',
        'Autre'
      ],
      ...options
    };
    
    this.currentDowntime = [];
    this.downtimeHistory = [];
    
    this._init();
  }

  /**
   * Initialize downtime management
   * @private
   */
  _init() {
    this._setupEventListeners();
    window.logger?.info('[DowntimeManagement] Initialized');
  }

  /**
   * Setup event bus listeners
   * @private
   */
  _setupEventListeners() {
    window.eventBus?.on('data:loaded', this._handleDataLoaded.bind(this));
    window.eventBus?.on('table:cell-edited', this._handleCellEdited.bind(this));
  }

  /**
   * Record new downtime entry
   * 
   * @param {Object} downtimeData - Downtime entry data
   * @param {string} downtimeData.date - Date (YYYY-MM-DD)
   * @param {string} downtimeData.hour - Hour (HH:mm)
   * @param {string} downtimeData.team - Team identifier
   * @param {number} downtimeData.duration - Duration in minutes
   * @param {string} [downtimeData.reason] - Reason for downtime
   * @param {string} [downtimeData.details] - Additional details
   * @returns {Promise<Object>} Created downtime entry
   * 
   * @example
   * const downtime = await downtimeManagement.recordDowntime({
   *   date: '2024-01-15',
   *   hour: '08:00',
   *   team: 'A',
   *   duration: 15,
   *   reason: 'Changement outil',
   *   details: 'Changement foret cassé'
   * });
   */
  async recordDowntime(downtimeData) {
    window.logger?.info('[DowntimeManagement] recordDowntime() called', { 
      hour: downtimeData.hour, 
      duration: downtimeData.duration 
    });
    
    // Validate downtime data
    const validation = this._validateDowntime(downtimeData);
    if (!validation.valid) {
      throw new Error(`Validation error: ${validation.errors.join(', ')}`);
    }
    
    // TODO: Save downtime entry via data-service
    // TODO: Update production data with downtime
    // TODO: Recalculate KPIs
    
    // Check threshold
    if (downtimeData.duration >= this.options.warningThreshold) {
      window.eventBus?.emit('downtime:threshold-exceeded', {
        downtime: downtimeData,
        threshold: this.options.warningThreshold
      });
    }
    
    window.eventBus?.emit('downtime:recorded', { downtime: downtimeData });
    
    return downtimeData;
  }

  /**
   * Update existing downtime entry
   * 
   * @param {string|number} downtimeId - Downtime entry ID
   * @param {Object} updates - Fields to update
   * @returns {Promise<Object>} Updated downtime entry
   * 
   * @example
   * await downtimeManagement.updateDowntime(123, {
   *   duration: 20,
   *   reason: 'Panne machine'
   * });
   */
  async updateDowntime(downtimeId, updates) {
    window.logger?.info('[DowntimeManagement] updateDowntime() called', { downtimeId });
    
    // TODO: Validate updates
    // TODO: Update via data-service
    // TODO: Recalculate KPIs
    
    window.eventBus?.emit('downtime:updated', { id: downtimeId, updates });
    
    return { id: downtimeId, ...updates };
  }

  /**
   * Delete downtime entry
   * 
   * @param {string|number} downtimeId - Downtime entry ID
   * @returns {Promise<boolean>} Success status
   * 
   * @example
   * await downtimeManagement.deleteDowntime(123);
   */
  async deleteDowntime(downtimeId) {
    window.logger?.info('[DowntimeManagement] deleteDowntime() called', { downtimeId });
    
    // TODO: Delete via data-service
    // TODO: Recalculate KPIs
    
    window.eventBus?.emit('downtime:deleted', { id: downtimeId });
    
    return true;
  }

  /**
   * Validate downtime data
   * 
   * @param {Object} downtimeData - Data to validate
   * @returns {Object} Validation result { valid, errors }
   * @private
   * 
   * @example
   * const validation = _validateDowntime({ duration: 15, reason: 'Pause' });
   * if (!validation.valid) console.error(validation.errors);
   */
  _validateDowntime(downtimeData) {
    const errors = [];
    
    // Check duration
    if (!downtimeData.duration || downtimeData.duration < 0) {
      errors.push('Duration must be positive');
    }
    
    if (downtimeData.duration > this.options.maxDowntimePerHour) {
      errors.push(`Duration cannot exceed ${this.options.maxDowntimePerHour} minutes`);
    }
    
    // Check reason if required
    if (this.options.requireReason && !downtimeData.reason) {
      errors.push('Reason is required');
    }
    
    // Check required fields
    if (!downtimeData.date) errors.push('Date is required');
    if (!downtimeData.hour) errors.push('Hour is required');
    if (!downtimeData.team) errors.push('Team is required');
    
    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Get downtime for specific period
   * 
   * @param {Object} filters - Filter criteria
   * @param {string} [filters.date] - Specific date
   * @param {string} [filters.team] - Specific team
   * @param {string} [filters.startDate] - Start of date range
   * @param {string} [filters.endDate] - End of date range
   * @returns {Array<Object>} Downtime entries
   * 
   * @example
   * const downtimes = downtimeManagement.getDowntime({
   *   date: '2024-01-15',
   *   team: 'A'
   * });
   */
  getDowntime(filters = {}) {
    window.logger?.info('[DowntimeManagement] getDowntime() called', { filters });
    
    // TODO: Fetch downtime entries from data-service
    // TODO: Apply filters
    // TODO: Sort by date/time
    
    return this.currentDowntime;
  }

  /**
   * Calculate total downtime for period
   * 
   * @param {Object} filters - Filter criteria
   * @returns {Object} Downtime statistics
   * 
   * @example
   * const stats = downtimeManagement.calculateDowntimeStats({ date: '2024-01-15' });
   * console.log(stats.total); // Total minutes
   */
  calculateDowntimeStats(filters = {}) {
    window.logger?.info('[DowntimeManagement] calculateDowntimeStats() called');
    
    const downtimes = this.getDowntime(filters);
    
    const stats = {
      total: 0,
      count: downtimes.length,
      average: 0,
      byReason: {},
      byTeam: {}
    };
    
    // TODO: Calculate statistics
    // - Total downtime minutes
    // - Average downtime per entry
    // - Breakdown by reason
    // - Breakdown by team
    
    return stats;
  }

  /**
   * Get downtime by reason
   * 
   * @param {string} reason - Downtime reason
   * @param {Object} [filters] - Additional filters
   * @returns {Array<Object>} Downtime entries
   * 
   * @example
   * const pannes = downtimeManagement.getDowntimeByReason('Panne machine');
   */
  getDowntimeByReason(reason, filters = {}) {
    window.logger?.info('[DowntimeManagement] getDowntimeByReason() called', { reason });
    
    return this.getDowntime({ ...filters, reason });
  }

  /**
   * Get top downtime reasons
   * 
   * @param {number} [limit=5] - Number of top reasons
   * @param {Object} [filters] - Filter criteria
   * @returns {Array<Object>} Top reasons with counts and totals
   * 
   * @example
   * const topReasons = downtimeManagement.getTopReasons(3);
   * // [{ reason: 'Panne machine', count: 15, total: 450 }, ...]
   */
  getTopReasons(limit = 5, filters = {}) {
    window.logger?.info('[DowntimeManagement] getTopReasons() called', { limit });
    
    // TODO: Aggregate downtime by reason
    // TODO: Sort by total duration
    // TODO: Return top N
    
    return [];
  }

  /**
   * Export downtime report
   * 
   * @param {Object} filters - Filter criteria
   * @param {string} [format='csv'] - Export format (csv, json)
   * @returns {string} Exported data
   * 
   * @example
   * const csv = downtimeManagement.exportDowntimeReport({ date: '2024-01-15' }, 'csv');
   */
  exportDowntimeReport(filters = {}, format = 'csv') {
    window.logger?.info('[DowntimeManagement] exportDowntimeReport() called', { format });
    
    const downtimes = this.getDowntime(filters);
    
    if (format === 'csv') {
      // TODO: Convert to CSV
      return '';
    } else if (format === 'json') {
      return JSON.stringify(downtimes, null, 2);
    }
    
    return '';
  }

  /**
   * Get available downtime reasons
   * 
   * @returns {Array<string>} List of reasons
   */
  getDowntimeReasons() {
    return [...this.options.downtimeReasons];
  }

  /**
   * Add custom downtime reason
   * 
   * @param {string} reason - New reason
   * @returns {void}
   * 
   * @example
   * downtimeManagement.addDowntimeReason('Formation');
   */
  addDowntimeReason(reason) {
    if (!this.options.downtimeReasons.includes(reason)) {
      this.options.downtimeReasons.push(reason);
      window.logger?.info('[DowntimeManagement] Added reason:', reason);
    }
  }

  /**
   * Handle data loaded event
   * @private
   */
  _handleDataLoaded({ data }) {
    // TODO: Extract and analyze downtime from data
    // TODO: Update currentDowntime array
  }

  /**
   * Handle cell edited event
   * @private
   */
  _handleCellEdited({ rowIndex, columnName, value }) {
    if (columnName === 'downtime') {
      // TODO: Validate downtime value
      // TODO: Check thresholds
    }
  }

  /**
   * Destroy downtime management and cleanup
   * 
   * @returns {void}
   */
  destroy() {
    window.logger?.info('[DowntimeManagement] destroy() called');
    
    // TODO: Remove event listeners
    // TODO: Clear data
  }
}

// Export for use in other modules
window.DowntimeManagement = DowntimeManagement;
