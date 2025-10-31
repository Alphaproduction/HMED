/**
 * @fileoverview Team Management Module
 * 
 * Manages production teams, shifts, and team-related operations.
 * Handles team switching, filtering, and team performance tracking.
 * 
 * @module features/team-management
 * @version 4.0.0
 * @since Phase 1
 * 
 * @requires core/event-bus
 * @requires core/state-manager
 * 
 * @fires team:changed - When active team changes
 * @fires team:created - When new team is created
 * @fires team:updated - When team is updated
 * @fires team:deleted - When team is deleted
 * 
 * @listens ui:team-selector-changed - Handle team selection from UI
 * @listens data:loaded - Filter data by current team
 */

class TeamManagement {
  /**
   * Creates a new TeamManagement instance
   * 
   * @param {Object} options - Management options
   * @param {Array<Object>} [options.teams] - Initial team definitions
   * @param {string} [options.defaultTeam='all'] - Default selected team
   * @param {boolean} [options.allowTeamCreation=true] - Allow creating new teams
   * 
   * @example
   * const teamManagement = new TeamManagement({
   *   teams: [
   *     { id: 'A', name: 'Équipe A', shift: 'Matin', color: '#4CAF50' },
   *     { id: 'B', name: 'Équipe B', shift: 'Après-midi', color: '#2196F3' },
   *     { id: 'C', name: 'Équipe C', shift: 'Nuit', color: '#9C27B0' }
   *   ],
   *   defaultTeam: 'all'
   * });
   */
  constructor(options = {}) {
    this.options = {
      teams: [
        { id: 'A', name: 'Équipe A', shift: 'Matin', color: '#4CAF50' },
        { id: 'B', name: 'Équipe B', shift: 'Après-midi', color: '#2196F3' },
        { id: 'C', name: 'Équipe C', shift: 'Nuit', color: '#9C27B0' }
      ],
      defaultTeam: 'all',
      allowTeamCreation: true,
      ...options
    };
    
    this.teams = new Map();
    this.currentTeam = this.options.defaultTeam;
    
    this._init();
  }

  /**
   * Initialize team management
   * @private
   */
  _init() {
    this._loadTeams();
    this._setupEventListeners();
    window.logger?.info('[TeamManagement] Initialized', { 
      teamCount: this.teams.size,
      currentTeam: this.currentTeam 
    });
  }

  /**
   * Load initial teams
   * @private
   */
  _loadTeams() {
    this.options.teams.forEach(team => {
      this.teams.set(team.id, team);
    });
  }

  /**
   * Setup event bus listeners
   * @private
   */
  _setupEventListeners() {
    window.eventBus?.on('ui:team-selector-changed', this._handleTeamSelectorChanged.bind(this));
    window.eventBus?.on('data:loaded', this._handleDataLoaded.bind(this));
  }

  /**
   * Get current active team
   * 
   * @returns {string} Current team ID
   * 
   * @example
   * const teamId = teamManagement.getCurrentTeam(); // 'A'
   */
  getCurrentTeam() {
    return this.currentTeam;
  }

  /**
   * Set active team
   * 
   * @param {string} teamId - Team ID to activate ('all' for all teams)
   * @returns {void}
   * 
   * @example
   * teamManagement.setCurrentTeam('A');
   */
  setCurrentTeam(teamId) {
    window.logger?.info('[TeamManagement] setCurrentTeam() called', { 
      from: this.currentTeam, 
      to: teamId 
    });
    
    if (teamId !== 'all' && !this.teams.has(teamId)) {
      window.logger?.error('[TeamManagement] Team not found:', teamId);
      return;
    }
    
    const previousTeam = this.currentTeam;
    this.currentTeam = teamId;
    
    // Update state manager
    if (window.stateManager) {
      window.stateManager.setState('currentTeam', teamId);
    }
    
    window.eventBus?.emit('team:changed', {
      previous: previousTeam,
      current: teamId,
      teamData: teamId !== 'all' ? this.teams.get(teamId) : null
    });
  }

  /**
   * Get all teams
   * 
   * @returns {Array<Object>} Array of team objects
   * 
   * @example
   * const teams = teamManagement.getAllTeams();
   * teams.forEach(team => console.log(team.name));
   */
  getAllTeams() {
    return Array.from(this.teams.values());
  }

  /**
   * Get team by ID
   * 
   * @param {string} teamId - Team ID
   * @returns {Object|null} Team object or null if not found
   * 
   * @example
   * const team = teamManagement.getTeam('A');
   * console.log(team.name); // 'Équipe A'
   */
  getTeam(teamId) {
    return this.teams.get(teamId) || null;
  }

  /**
   * Create new team
   * 
   * @param {Object} teamData - Team data
   * @param {string} teamData.id - Unique team ID
   * @param {string} teamData.name - Team name
   * @param {string} [teamData.shift] - Shift name
   * @param {string} [teamData.color] - Team color (hex)
   * @returns {Object} Created team
   * 
   * @example
   * const newTeam = teamManagement.createTeam({
   *   id: 'D',
   *   name: 'Équipe D',
   *   shift: 'Weekend',
   *   color: '#FF5722'
   * });
   */
  createTeam(teamData) {
    window.logger?.info('[TeamManagement] createTeam() called', { id: teamData.id });
    
    if (!this.options.allowTeamCreation) {
      throw new Error('Team creation is not allowed');
    }
    
    if (this.teams.has(teamData.id)) {
      throw new Error(`Team with ID '${teamData.id}' already exists`);
    }
    
    const team = {
      id: teamData.id,
      name: teamData.name,
      shift: teamData.shift || '',
      color: teamData.color || this._generateRandomColor(),
      createdAt: new Date().toISOString()
    };
    
    this.teams.set(team.id, team);
    
    window.eventBus?.emit('team:created', { team });
    
    return team;
  }

  /**
   * Update existing team
   * 
   * @param {string} teamId - Team ID
   * @param {Object} updates - Fields to update
   * @returns {Object} Updated team
   * 
   * @example
   * teamManagement.updateTeam('A', {
   *   name: 'Équipe Alpha',
   *   color: '#00FF00'
   * });
   */
  updateTeam(teamId, updates) {
    window.logger?.info('[TeamManagement] updateTeam() called', { teamId });
    
    const team = this.teams.get(teamId);
    if (!team) {
      throw new Error(`Team '${teamId}' not found`);
    }
    
    const updatedTeam = { ...team, ...updates, id: teamId }; // Prevent ID change
    this.teams.set(teamId, updatedTeam);
    
    window.eventBus?.emit('team:updated', { teamId, updates });
    
    return updatedTeam;
  }

  /**
   * Delete team
   * 
   * @param {string} teamId - Team ID to delete
   * @returns {boolean} Success status
   * 
   * @example
   * teamManagement.deleteTeam('D');
   */
  deleteTeam(teamId) {
    window.logger?.info('[TeamManagement] deleteTeam() called', { teamId });
    
    if (!this.teams.has(teamId)) {
      throw new Error(`Team '${teamId}' not found`);
    }
    
    // Switch to 'all' if deleting current team
    if (this.currentTeam === teamId) {
      this.setCurrentTeam('all');
    }
    
    this.teams.delete(teamId);
    
    window.eventBus?.emit('team:deleted', { teamId });
    
    return true;
  }

  /**
   * Get team statistics
   * 
   * @param {string} teamId - Team ID
   * @param {Object} filters - Filter criteria (date range, etc.)
   * @returns {Object} Team statistics
   * 
   * @example
   * const stats = teamManagement.getTeamStats('A', {
   *   startDate: '2024-01-01',
   *   endDate: '2024-01-31'
   * });
   * console.log(stats.totalProduction);
   */
  getTeamStats(teamId, filters = {}) {
    window.logger?.info('[TeamManagement] getTeamStats() called', { teamId });
    
    // TODO: Fetch team data from data-service
    // TODO: Calculate statistics:
    // - Total production
    // - Total downtime
    // - Average TRS
    // - Efficiency
    // - Comparison with other teams
    
    return {
      teamId,
      totalProduction: 0,
      totalDowntime: 0,
      averageTRS: 0,
      efficiency: 0
    };
  }

  /**
   * Compare teams performance
   * 
   * @param {Array<string>} teamIds - Team IDs to compare
   * @param {Object} filters - Filter criteria
   * @returns {Array<Object>} Comparison data
   * 
   * @example
   * const comparison = teamManagement.compareTeams(['A', 'B', 'C'], {
   *   date: '2024-01-15'
   * });
   */
  compareTeams(teamIds, filters = {}) {
    window.logger?.info('[TeamManagement] compareTeams() called', { 
      teamCount: teamIds.length 
    });
    
    // TODO: Get stats for each team
    // TODO: Calculate comparison metrics
    // TODO: Rank teams by performance
    
    return teamIds.map(teamId => ({
      teamId,
      team: this.teams.get(teamId),
      stats: this.getTeamStats(teamId, filters)
    }));
  }

  /**
   * Get team color
   * 
   * @param {string} teamId - Team ID
   * @returns {string} Team color (hex)
   * 
   * @example
   * const color = teamManagement.getTeamColor('A'); // '#4CAF50'
   */
  getTeamColor(teamId) {
    const team = this.teams.get(teamId);
    return team ? team.color : '#666666';
  }

  /**
   * Get team name
   * 
   * @param {string} teamId - Team ID
   * @returns {string} Team name
   * 
   * @example
   * const name = teamManagement.getTeamName('A'); // 'Équipe A'
   */
  getTeamName(teamId) {
    if (teamId === 'all') return 'Toutes les équipes';
    const team = this.teams.get(teamId);
    return team ? team.name : teamId;
  }

  /**
   * Filter data by team
   * 
   * @param {Array<Object>} data - Production data
   * @param {string} [teamId] - Team ID (uses current if not specified)
   * @returns {Array<Object>} Filtered data
   * 
   * @example
   * const teamData = teamManagement.filterByTeam(allData, 'A');
   */
  filterByTeam(data, teamId = null) {
    const targetTeam = teamId || this.currentTeam;
    
    if (targetTeam === 'all') {
      return data;
    }
    
    return data.filter(row => row.team === targetTeam);
  }

  /**
   * Generate random color for new team
   * @private
   */
  _generateRandomColor() {
    const colors = [
      '#F44336', '#E91E63', '#9C27B0', '#673AB7',
      '#3F51B5', '#2196F3', '#03A9F4', '#00BCD4',
      '#009688', '#4CAF50', '#8BC34A', '#CDDC39',
      '#FFC107', '#FF9800', '#FF5722', '#795548'
    ];
    return colors[Math.floor(Math.random() * colors.length)];
  }

  /**
   * Handle team selector changed event
   * @private
   */
  _handleTeamSelectorChanged({ teamId }) {
    this.setCurrentTeam(teamId);
  }

  /**
   * Handle data loaded event
   * @private
   */
  _handleDataLoaded({ data }) {
    // TODO: Optionally filter data by current team
    // TODO: Emit filtered data event
  }

  /**
   * Export teams configuration
   * 
   * @returns {string} JSON configuration
   * 
   * @example
   * const config = teamManagement.exportTeamsConfig();
   * localStorage.setItem('teams', config);
   */
  exportTeamsConfig() {
    const teams = Array.from(this.teams.values());
    return JSON.stringify(teams, null, 2);
  }

  /**
   * Import teams configuration
   * 
   * @param {string} configJson - JSON configuration
   * @returns {void}
   * 
   * @example
   * const config = localStorage.getItem('teams');
   * teamManagement.importTeamsConfig(config);
   */
  importTeamsConfig(configJson) {
    try {
      const teams = JSON.parse(configJson);
      this.teams.clear();
      teams.forEach(team => this.teams.set(team.id, team));
      window.logger?.info('[TeamManagement] Imported teams:', { count: teams.length });
    } catch (error) {
      window.logger?.error('[TeamManagement] Import failed:', error);
    }
  }

  /**
   * Destroy team management and cleanup
   * 
   * @returns {void}
   */
  destroy() {
    window.logger?.info('[TeamManagement] destroy() called');
    
    this.teams.clear();
    
    // TODO: Remove event listeners
  }
}

// Export for use in other modules
window.TeamManagement = TeamManagement;
