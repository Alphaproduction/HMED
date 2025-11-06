/**
 * Auth Manager Module
 * 
 * Gestion de l'authentification et des sessions utilisateur
 * - Vérification authentification
 * - Mode développement (bypass)
 * - Gestion session
 * - UI indicateur utilisateur
 * - Déconnexion
 * 
 * @version 2.0.0 (migration ES6 depuis auth-check.js v1.4.44)
 * @date 2025-01-06
 */

const logger = window.logger;

/**
 * Configuration
 */
const CONFIG = {
  loginPath: '/static/login.html',
  loginPathAlt: '/login',
  devModeParam: 'dev',
  devModeValue: 'true',
  sessionKeys: {
    authenticated: 'authenticated',
    username: 'username',
    role: 'role',
    returnUrl: 'returnUrl'
  }
};

/**
 * État de l'authentification
 */
const authState = {
  isAuthenticated: false,
  username: null,
  role: null,
  devMode: false
};

/**
 * Vérifier si on est en mode développement
 */
function checkDevMode() {
  const urlParams = new URLSearchParams(window.location.search);
  return urlParams.get(CONFIG.devModeParam) === CONFIG.devModeValue;
}

/**
 * Activer le mode développement
 */
function enableDevMode() {
  logger.warn('🚧 [AuthManager] Mode développement activé (dev=true)');
  
  // Créer session dev auto
  sessionStorage.setItem(CONFIG.sessionKeys.authenticated, 'true');
  sessionStorage.setItem(CONFIG.sessionKeys.username, 'DEV_USER');
  sessionStorage.setItem(CONFIG.sessionKeys.role, 'admin');
  
  authState.isAuthenticated = true;
  authState.username = 'DEV_USER';
  authState.role = 'admin';
  authState.devMode = true;
  
  logger.info('✅ [AuthManager] Session dev créée automatiquement');
}

/**
 * Vérifier si on est sur la page de login
 */
function isLoginPage() {
  const path = window.location.pathname;
  return path === CONFIG.loginPath || path === CONFIG.loginPathAlt;
}

/**
 * Charger les informations de session
 */
function loadSession() {
  const authenticated = sessionStorage.getItem(CONFIG.sessionKeys.authenticated) === 'true';
  const username = sessionStorage.getItem(CONFIG.sessionKeys.username);
  const role = sessionStorage.getItem(CONFIG.sessionKeys.role);
  
  authState.isAuthenticated = authenticated;
  authState.username = username;
  authState.role = role;
  
  return { authenticated, username, role };
}

/**
 * Rediriger vers la page de login
 */
function redirectToLogin() {
  logger.warn('⚠️ [AuthManager] Utilisateur NON authentifié - Redirection vers login');
  
  // Sauvegarder l'URL de destination
  sessionStorage.setItem(CONFIG.sessionKeys.returnUrl, window.location.href);
  
  // Rediriger
  window.location.replace(CONFIG.loginPath);
}

/**
 * Créer l'indicateur utilisateur dans le header
 */
function createUserIndicator() {
  const { username, role } = authState;
  
  // Attendre que le header soit chargé
  setTimeout(() => {
    const header = document.querySelector('header .container');
    if (!header) {
      logger.debug('[AuthManager] Header non trouvé pour indicateur utilisateur');
      return;
    }
    
    // Créer l'indicateur
    const userIndicator = document.createElement('div');
    userIndicator.id = 'user-indicator';
    userIndicator.className = 'flex items-center gap-2 bg-white/10 px-4 py-2 rounded-lg backdrop-blur-sm';
    userIndicator.innerHTML = `
      <i class="fas fa-user-circle text-xl"></i>
      <div class="text-sm">
        <div class="font-semibold">${username}</div>
        <div class="text-xs text-blue-200">${role}</div>
      </div>
      <button onclick="window.authManager.logout()" class="ml-2 bg-red-500/20 hover:bg-red-500/30 px-3 py-1 rounded text-sm transition-all" title="Se déconnecter">
        <i class="fas fa-sign-out-alt"></i>
      </button>
    `;
    
    // Insérer dans le header
    const headerRight = header.querySelector('.flex.items-center.space-x-4');
    if (headerRight) {
      headerRight.insertBefore(userIndicator, headerRight.firstChild);
      logger.debug('✅ [AuthManager] Indicateur utilisateur ajouté');
    }
  }, 1000);
}

/**
 * Déconnecter l'utilisateur
 */
export function logout() {
  const { username } = authState;
  
  if (!confirm('Voulez-vous vraiment vous déconnecter ?')) {
    return;
  }
  
  logger.debug('🔓 [AuthManager] Déconnexion de l\'utilisateur:', username);
  
  // Effacer la session
  sessionStorage.removeItem(CONFIG.sessionKeys.authenticated);
  sessionStorage.removeItem(CONFIG.sessionKeys.username);
  sessionStorage.removeItem(CONFIG.sessionKeys.role);
  sessionStorage.removeItem(CONFIG.sessionKeys.returnUrl);
  
  // Reset state
  authState.isAuthenticated = false;
  authState.username = null;
  authState.role = null;
  authState.devMode = false;
  
  // Rediriger vers login
  window.location.href = CONFIG.loginPath;
}

/**
 * Protéger contre la navigation arrière
 */
function setupPageShowProtection() {
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      // Page chargée depuis le cache (bouton retour)
      const isStillAuthenticated = sessionStorage.getItem(CONFIG.sessionKeys.authenticated) === 'true';
      if (!isStillAuthenticated) {
        logger.warn('⚠️ [AuthManager] Session expirée - Rechargement');
        window.location.reload();
      }
    }
  });
}

/**
 * Vérifier l'authentification
 */
export function checkAuthentication() {
  logger.debug('🔐 [AuthManager] Vérification de l\'authentification...');
  
  // Mode développement
  if (checkDevMode()) {
    enableDevMode();
    return true;
  }
  
  // Page de login
  if (isLoginPage()) {
    logger.info('✅ [AuthManager] Page de login - Pas de vérification nécessaire');
    return true;
  }
  
  // Charger la session
  const session = loadSession();
  
  if (!session.authenticated) {
    redirectToLogin();
    return false;
  }
  
  logger.info('✅ [AuthManager] Utilisateur authentifié:', session.username, '-', session.role);
  
  // Créer l'indicateur utilisateur
  if (document.readyState === 'loading') {
    window.addEventListener('load', createUserIndicator);
  } else {
    createUserIndicator();
  }
  
  // Protection navigation arrière
  setupPageShowProtection();
  
  logger.info('✅ [AuthManager] Protection activée - Session persistante (pas de timeout)');
  
  return true;
}

/**
 * Obtenir les informations de l'utilisateur
 */
export function getCurrentUser() {
  return {
    isAuthenticated: authState.isAuthenticated,
    username: authState.username,
    role: authState.role,
    devMode: authState.devMode
  };
}

/**
 * Vérifier si l'utilisateur a un rôle spécifique
 */
export function hasRole(requiredRole) {
  return authState.role === requiredRole;
}

/**
 * Vérifier si l'utilisateur a l'un des rôles spécifiés
 */
export function hasAnyRole(roles) {
  return roles.includes(authState.role);
}

/**
 * Initialiser le gestionnaire d'authentification
 */
export function initAuthManager() {
  logger.info('🚀 [AuthManager] Initialisation...');
  
  // Vérifier l'authentification
  const authenticated = checkAuthentication();
  
  // Exposer l'API
  window.authManager = authManagerAPI;
  
  // Exposer logout globalement pour compatibilité
  window.logout = logout;
  
  if (authenticated) {
    logger.success('✅ [AuthManager] Initialisé avec succès');
  }
  
  return authenticated;
}

/**
 * API publique
 */
export const authManagerAPI = {
  init: initAuthManager,
  check: checkAuthentication,
  logout,
  getCurrentUser,
  hasRole,
  hasAnyRole,
  isDevMode: () => authState.devMode,
  version: '2.0.0'
};

// Auto-init si window existe
if (typeof window !== 'undefined') {
  window.authManagerAPI = authManagerAPI;
}
