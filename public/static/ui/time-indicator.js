/**
 * @fileoverview Time Indicator Module
 * 
 * Displays current time, shift information, and time-based visual indicators.
 * Manages real-time clock updates and shift transitions.
 * 
 * @module ui/time-indicator
 * @version 4.0.0
 * @since Phase 1
 * 
 * @requires core/event-bus
 * 
 * @fires time:updated - When time display is updated
 * @fires time:shift-changed - When shift changes
 * @fires time:hour-changed - When hour changes
 * 
 * @listens data:loaded - Update indicator based on data timestamp
 */

class TimeIndicator {
  /**
   * Creates a new TimeIndicator instance
   * 
   * @param {HTMLElement} containerElement - DOM element for time display
   * @param {Object} options - Display options
   * @param {boolean} [options.showSeconds=true] - Show seconds in time
   * @param {boolean} [options.showShift=true] - Show current shift
   * @param {boolean} [options.autoUpdate=true] - Auto-update every second
   * @param {string} [options.format='HH:mm:ss'] - Time format
   * @param {Object} [options.shifts] - Shift definitions
   * 
   * @example
   * const timeIndicator = new TimeIndicator(document.getElementById('time-display'), {
   *   showSeconds: true,
   *   showShift: true,
   *   autoUpdate: true,
   *   shifts: {
   *     'A': { start: '06:00', end: '14:00' },
   *     'B': { start: '14:00', end: '22:00' },
   *     'C': { start: '22:00', end: '06:00' }
   *   }
   * });
   */
  constructor(containerElement, options = {}) {
    this.container = containerElement;
    this.options = {
      showSeconds: true,
      showShift: true,
      autoUpdate: true,
      format: 'HH:mm:ss',
      shifts: {
        'A': { start: '06:00', end: '14:00', name: 'Matin' },
        'B': { start: '14:00', end: '22:00', name: 'Après-midi' },
        'C': { start: '22:00', end: '06:00', name: 'Nuit' }
      },
      ...options
    };
    
    this.updateInterval = null;
    this.currentTime = new Date();
    this.currentShift = null;
    this.lastHour = null;
    
    this._init();
  }

  /**
   * Initialize time indicator
   * @private
   */
  _init() {
    this._setupEventListeners();
    this._createDisplayElements();
    this._startAutoUpdate();
    this.update();
    
    window.logger?.info('[TimeIndicator] Initialized');
  }

  /**
   * Setup event bus listeners
   * @private
   */
  _setupEventListeners() {
    window.eventBus?.on('data:loaded', this._handleDataLoaded.bind(this));
  }

  /**
   * Create time display elements in DOM
   * @private
   */
  _createDisplayElements() {
    // TODO: Create DOM structure for:
    // - Time display (HH:mm:ss)
    // - Date display
    // - Shift indicator
    // - Status indicators (day/night icon, etc.)
  }

  /**
   * Start automatic time updates
   * @private
   */
  _startAutoUpdate() {
    if (!this.options.autoUpdate) return;
    
    this.updateInterval = setInterval(() => {
      this.update();
    }, 1000);
  }

  /**
   * Update time display
   * 
   * @param {Date} [time] - Specific time to display (defaults to now)
   * @returns {void}
   * 
   * @example
   * timeIndicator.update(); // Update to current time
   * timeIndicator.update(new Date('2024-01-15T14:30:00')); // Specific time
   */
  update(time = null) {
    this.currentTime = time || new Date();
    
    const formattedTime = this._formatTime(this.currentTime);
    const currentHour = this.currentTime.getHours();
    const shift = this._getCurrentShift(this.currentTime);
    
    // TODO: Update time display element
    // TODO: Update date display if shown
    
    // Check for shift change
    if (shift !== this.currentShift) {
      this._handleShiftChange(shift);
    }
    
    // Check for hour change
    if (currentHour !== this.lastHour) {
      this._handleHourChange(currentHour);
    }
    
    this.currentShift = shift;
    this.lastHour = currentHour;
    
    window.eventBus?.emit('time:updated', { 
      time: this.currentTime,
      formatted: formattedTime,
      shift: shift
    });
  }

  /**
   * Format time according to options
   * 
   * @param {Date} date - Date to format
   * @returns {string} Formatted time string
   * @private
   * 
   * @example
   * _formatTime(new Date()) // "14:30:45"
   */
  _formatTime(date) {
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');
    
    let formatted = `${hours}:${minutes}`;
    if (this.options.showSeconds) {
      formatted += `:${seconds}`;
    }
    
    return formatted;
  }

  /**
   * Get current shift based on time
   * 
   * @param {Date} date - Date to check
   * @returns {string|null} Shift identifier (A, B, C) or null
   * @private
   * 
   * @example
   * _getCurrentShift(new Date('2024-01-15T08:00:00')) // "A"
   */
  _getCurrentShift(date) {
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const timeValue = hours * 60 + minutes;
    
    for (const [shiftId, shift] of Object.entries(this.options.shifts)) {
      const [startHour, startMin] = shift.start.split(':').map(Number);
      const [endHour, endMin] = shift.end.split(':').map(Number);
      
      const startValue = startHour * 60 + startMin;
      let endValue = endHour * 60 + endMin;
      
      // Handle overnight shifts (e.g., 22:00 to 06:00)
      if (endValue < startValue) {
        if (timeValue >= startValue || timeValue < endValue) {
          return shiftId;
        }
      } else {
        if (timeValue >= startValue && timeValue < endValue) {
          return shiftId;
        }
      }
    }
    
    return null;
  }

  /**
   * Handle shift change
   * @private
   */
  _handleShiftChange(newShift) {
    window.logger?.info('[TimeIndicator] Shift changed:', { from: this.currentShift, to: newShift });
    
    // TODO: Update shift display
    // TODO: Apply shift-specific styling
    
    window.eventBus?.emit('time:shift-changed', {
      previous: this.currentShift,
      current: newShift,
      shiftName: this.options.shifts[newShift]?.name
    });
  }

  /**
   * Handle hour change
   * @private
   */
  _handleHourChange(newHour) {
    window.logger?.info('[TimeIndicator] Hour changed:', { from: this.lastHour, to: newHour });
    
    window.eventBus?.emit('time:hour-changed', {
      previous: this.lastHour,
      current: newHour
    });
  }

  /**
   * Get current shift information
   * 
   * @returns {Object|null} Shift information
   * 
   * @example
   * const shift = timeIndicator.getCurrentShift();
   * console.log(shift); // { id: 'A', name: 'Matin', start: '06:00', end: '14:00' }
   */
  getCurrentShift() {
    if (!this.currentShift) return null;
    
    return {
      id: this.currentShift,
      ...this.options.shifts[this.currentShift]
    };
  }

  /**
   * Get time remaining in current shift
   * 
   * @returns {Object} Time remaining { hours, minutes }
   * 
   * @example
   * const remaining = timeIndicator.getShiftTimeRemaining();
   * console.log(`${remaining.hours}h ${remaining.minutes}m restantes`);
   */
  getShiftTimeRemaining() {
    const shift = this.getCurrentShift();
    if (!shift) return { hours: 0, minutes: 0 };
    
    const [endHour, endMin] = shift.end.split(':').map(Number);
    const currentHours = this.currentTime.getHours();
    const currentMinutes = this.currentTime.getMinutes();
    
    let remainingMinutes = (endHour * 60 + endMin) - (currentHours * 60 + currentMinutes);
    
    // Handle overnight shifts
    if (remainingMinutes < 0) {
      remainingMinutes += 24 * 60;
    }
    
    return {
      hours: Math.floor(remainingMinutes / 60),
      minutes: remainingMinutes % 60
    };
  }

  /**
   * Show specific time without changing auto-update
   * 
   * @param {Date} date - Date to display
   * @returns {void}
   * 
   * @example
   * timeIndicator.showTime(new Date('2024-01-15T10:30:00'));
   */
  showTime(date) {
    this.update(date);
  }

  /**
   * Set shift definitions
   * 
   * @param {Object} shifts - New shift definitions
   * @returns {void}
   * 
   * @example
   * timeIndicator.setShifts({
   *   'Morning': { start: '07:00', end: '15:00', name: 'Matin' },
   *   'Evening': { start: '15:00', end: '23:00', name: 'Soir' }
   * });
   */
  setShifts(shifts) {
    window.logger?.info('[TimeIndicator] setShifts() called');
    
    this.options.shifts = shifts;
    this.update(); // Recalculate shift
  }

  /**
   * Pause auto-update
   * 
   * @returns {void}
   */
  pause() {
    window.logger?.info('[TimeIndicator] pause() called');
    
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
    }
  }

  /**
   * Resume auto-update
   * 
   * @returns {void}
   */
  resume() {
    window.logger?.info('[TimeIndicator] resume() called');
    
    if (!this.updateInterval) {
      this._startAutoUpdate();
    }
  }

  /**
   * Handle data loaded event
   * @private
   */
  _handleDataLoaded({ data, timestamp }) {
    // TODO: Optionally update indicator based on data timestamp
  }

  /**
   * Destroy time indicator and cleanup
   * 
   * @returns {void}
   */
  destroy() {
    window.logger?.info('[TimeIndicator] destroy() called');
    
    this.pause();
    
    // TODO: Remove event listeners
    // TODO: Clear DOM
    // TODO: Release references
  }
}

// Export for use in other modules
window.TimeIndicator = TimeIndicator;
