/**
 * @fileoverview Notification Service Module
 * 
 * Manages toast notifications, alerts, and user feedback messages.
 * Handles notification queuing, stacking, and auto-dismiss.
 * 
 * @module ui/notification-service
 * @version 4.0.0
 * @since Phase 1
 * 
 * @requires core/event-bus
 * 
 * @fires notification:shown - When notification is displayed
 * @fires notification:dismissed - When notification is dismissed
 * @fires notification:clicked - When user clicks notification
 * 
 * @listens data:error - Show error notification
 * @listens data:saved - Show success notification
 * @listens sync:completed - Show sync notification
 */

class NotificationService {
  /**
   * Creates a new NotificationService instance
   * 
   * @param {Object} options - Service options
   * @param {number} [options.defaultDuration=5000] - Default display duration (ms)
   * @param {number} [options.maxStack=5] - Max notifications to show
   * @param {string} [options.position='top-right'] - Position (top-right, top-left, bottom-right, bottom-left)
   * @param {boolean} [options.pauseOnHover=true] - Pause dismiss timer on hover
   * 
   * @example
   * const notificationService = new NotificationService({
   *   defaultDuration: 5000,
   *   maxStack: 5,
   *   position: 'top-right'
   * });
   */
  constructor(options = {}) {
    this.options = {
      defaultDuration: 5000,
      maxStack: 5,
      position: 'top-right',
      pauseOnHover: true,
      ...options
    };
    
    this.notifications = []; // Active notifications
    this.queue = []; // Queued notifications
    this.container = null;
    
    this._init();
  }

  /**
   * Initialize notification service
   * @private
   */
  _init() {
    this._createContainer();
    this._setupEventListeners();
    window.logger?.info('[NotificationService] Initialized');
  }

  /**
   * Create notification container in DOM
   * @private
   */
  _createContainer() {
    this.container = document.createElement('div');
    this.container.className = `notification-container notification-${this.options.position}`;
    this.container.setAttribute('aria-live', 'polite');
    this.container.setAttribute('aria-atomic', 'true');
    
    document.body.appendChild(this.container);
  }

  /**
   * Setup event bus listeners
   * @private
   */
  _setupEventListeners() {
    window.eventBus?.on('data:error', this._handleDataError.bind(this));
    window.eventBus?.on('data:saved', this._handleDataSaved.bind(this));
    window.eventBus?.on('sync:completed', this._handleSyncCompleted.bind(this));
  }

  /**
   * Show notification
   * 
   * @param {Object} options - Notification options
   * @param {string} options.message - Notification message
   * @param {('success'|'error'|'warning'|'info')} [options.type='info'] - Type
   * @param {number} [options.duration] - Display duration (ms), 0 for persistent
   * @param {string} [options.title] - Optional title
   * @param {Function} [options.onClick] - Click handler
   * @param {boolean} [options.closable=true] - Show close button
   * @returns {string} Notification ID
   * 
   * @example
   * notificationService.show({
   *   message: 'Données sauvegardées avec succès!',
   *   type: 'success',
   *   duration: 3000
   * });
   */
  show(options) {
    const notification = {
      id: this._generateId(),
      message: options.message,
      type: options.type || 'info',
      duration: options.duration !== undefined ? options.duration : this.options.defaultDuration,
      title: options.title || null,
      onClick: options.onClick || null,
      closable: options.closable !== false,
      timestamp: Date.now()
    };
    
    window.logger?.info('[NotificationService] show() called', { 
      type: notification.type, 
      message: notification.message.substring(0, 50)
    });
    
    // Add to queue if at max stack
    if (this.notifications.length >= this.options.maxStack) {
      this.queue.push(notification);
      return notification.id;
    }
    
    this._displayNotification(notification);
    
    return notification.id;
  }

  /**
   * Display notification element
   * @private
   */
  _displayNotification(notification) {
    // Create notification element
    const element = this._createNotificationElement(notification);
    
    // Add to container
    this.container.appendChild(element);
    
    // Trigger animation
    setTimeout(() => element.classList.add('show'), 10);
    
    // Add to active list
    this.notifications.push({ ...notification, element });
    
    // Setup auto-dismiss
    if (notification.duration > 0) {
      this._setupAutoDismiss(notification.id, notification.duration);
    }
    
    window.eventBus?.emit('notification:shown', { 
      id: notification.id, 
      type: notification.type 
    });
  }

  /**
   * Create notification DOM element
   * @private
   */
  _createNotificationElement(notification) {
    const element = document.createElement('div');
    element.className = `notification notification-${notification.type}`;
    element.setAttribute('role', 'alert');
    element.dataset.notificationId = notification.id;
    
    // TODO: Create notification structure:
    // - Icon based on type
    // - Title (if provided)
    // - Message
    // - Close button (if closable)
    // - Progress bar (if duration > 0)
    
    element.innerHTML = `
      <div class="notification-content">
        ${notification.title ? `<div class="notification-title">${notification.title}</div>` : ''}
        <div class="notification-message">${notification.message}</div>
      </div>
      ${notification.closable ? '<button class="notification-close">&times;</button>' : ''}
    `;
    
    // Attach handlers
    if (notification.onClick) {
      element.addEventListener('click', (e) => {
        if (!e.target.classList.contains('notification-close')) {
          notification.onClick();
          window.eventBus?.emit('notification:clicked', { id: notification.id });
        }
      });
    }
    
    if (notification.closable) {
      const closeBtn = element.querySelector('.notification-close');
      closeBtn?.addEventListener('click', () => this.dismiss(notification.id));
    }
    
    // Pause on hover
    if (this.options.pauseOnHover && notification.duration > 0) {
      element.addEventListener('mouseenter', () => this._pauseAutoDismiss(notification.id));
      element.addEventListener('mouseleave', () => this._resumeAutoDismiss(notification.id));
    }
    
    return element;
  }

  /**
   * Setup auto-dismiss timer
   * @private
   */
  _setupAutoDismiss(notificationId, duration) {
    const notification = this.notifications.find(n => n.id === notificationId);
    if (!notification) return;
    
    notification.dismissTimer = setTimeout(() => {
      this.dismiss(notificationId);
    }, duration);
  }

  /**
   * Pause auto-dismiss timer
   * @private
   */
  _pauseAutoDismiss(notificationId) {
    const notification = this.notifications.find(n => n.id === notificationId);
    if (!notification || !notification.dismissTimer) return;
    
    clearTimeout(notification.dismissTimer);
    notification.dismissTimer = null;
  }

  /**
   * Resume auto-dismiss timer
   * @private
   */
  _resumeAutoDismiss(notificationId) {
    const notification = this.notifications.find(n => n.id === notificationId);
    if (!notification || notification.duration === 0) return;
    
    const elapsed = Date.now() - notification.timestamp;
    const remaining = Math.max(0, notification.duration - elapsed);
    
    this._setupAutoDismiss(notificationId, remaining);
  }

  /**
   * Dismiss notification by ID
   * 
   * @param {string} notificationId - ID of notification to dismiss
   * @returns {void}
   * 
   * @example
   * const id = notificationService.show({ message: 'Test' });
   * notificationService.dismiss(id);
   */
  dismiss(notificationId) {
    const index = this.notifications.findIndex(n => n.id === notificationId);
    if (index === -1) return;
    
    const notification = this.notifications[index];
    
    window.logger?.info('[NotificationService] dismiss() called', { id: notificationId });
    
    // Clear timer
    if (notification.dismissTimer) {
      clearTimeout(notification.dismissTimer);
    }
    
    // Animate out
    notification.element.classList.remove('show');
    
    // Remove from DOM after animation
    setTimeout(() => {
      notification.element.remove();
      
      // Remove from active list
      this.notifications.splice(index, 1);
      
      // Show next queued notification
      if (this.queue.length > 0) {
        const next = this.queue.shift();
        this._displayNotification(next);
      }
      
      window.eventBus?.emit('notification:dismissed', { id: notificationId });
    }, 300);
  }

  /**
   * Dismiss all notifications
   * 
   * @returns {void}
   * 
   * @example
   * notificationService.dismissAll();
   */
  dismissAll() {
    window.logger?.info('[NotificationService] dismissAll() called');
    
    const ids = this.notifications.map(n => n.id);
    ids.forEach(id => this.dismiss(id));
    
    this.queue = [];
  }

  /**
   * Show success notification
   * 
   * @param {string} message - Success message
   * @param {Object} [options] - Additional options
   * @returns {string} Notification ID
   * 
   * @example
   * notificationService.success('Données sauvegardées!');
   */
  success(message, options = {}) {
    return this.show({ ...options, message, type: 'success' });
  }

  /**
   * Show error notification
   * 
   * @param {string} message - Error message
   * @param {Object} [options] - Additional options
   * @returns {string} Notification ID
   * 
   * @example
   * notificationService.error('Erreur de chargement');
   */
  error(message, options = {}) {
    return this.show({ 
      ...options, 
      message, 
      type: 'error',
      duration: options.duration || 0 // Errors persist by default
    });
  }

  /**
   * Show warning notification
   * 
   * @param {string} message - Warning message
   * @param {Object} [options] - Additional options
   * @returns {string} Notification ID
   * 
   * @example
   * notificationService.warning('Mode cache activé');
   */
  warning(message, options = {}) {
    return this.show({ ...options, message, type: 'warning' });
  }

  /**
   * Show info notification
   * 
   * @param {string} message - Info message
   * @param {Object} [options] - Additional options
   * @returns {string} Notification ID
   * 
   * @example
   * notificationService.info('Synchronisation en cours...');
   */
  info(message, options = {}) {
    return this.show({ ...options, message, type: 'info' });
  }

  /**
   * Generate unique notification ID
   * @private
   */
  _generateId() {
    return `notification-${Date.now()}-${Math.random().toString(36).substring(7)}`;
  }

  /**
   * Handle data error event
   * @private
   */
  _handleDataError({ error, fallback }) {
    if (fallback) {
      this.warning('Mode cache activé - Travail hors ligne');
    } else {
      this.error(`Erreur: ${error.message || 'Erreur inconnue'}`);
    }
  }

  /**
   * Handle data saved event
   * @private
   */
  _handleDataSaved({ id }) {
    this.success('Données sauvegardées avec succès!');
  }

  /**
   * Handle sync completed event
   * @private
   */
  _handleSyncCompleted({ syncedCount }) {
    if (syncedCount > 0) {
      this.info(`${syncedCount} entrée(s) synchronisée(s)`);
    }
  }

  /**
   * Get active notification count
   * 
   * @returns {number} Number of active notifications
   */
  getActiveCount() {
    return this.notifications.length;
  }

  /**
   * Get queued notification count
   * 
   * @returns {number} Number of queued notifications
   */
  getQueuedCount() {
    return this.queue.length;
  }

  /**
   * Destroy notification service and cleanup
   * 
   * @returns {void}
   */
  destroy() {
    window.logger?.info('[NotificationService] destroy() called');
    
    this.dismissAll();
    
    if (this.container) {
      this.container.remove();
      this.container = null;
    }
    
    // TODO: Remove event listeners
  }
}

// Export for use in other modules
window.NotificationService = NotificationService;
