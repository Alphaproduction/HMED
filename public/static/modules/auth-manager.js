/**
 * Auth Manager Module (legacy, non charge par le template)
 * Enveloppe cliente autour de la session serveur /api/auth/me.
 * Aucun bypass dev, aucun identifiant, aucune confiance sessionStorage.
 * @version 3.0.0 - remediation 2026-12
 */

const logger = (typeof window !== 'undefined' && window.logger) || console;

const state = {
  isAuthenticated: false,
  user: null,
};

async function fetchSession() {
  const response = await fetch('/api/auth/me', {
    method: 'GET',
    credentials: 'same-origin',
    cache: 'no-store',
  });
  if (!response.ok) return null;
  const data = await response.json();
  if (!data || data.authenticated !== true || !data.user) return null;
  return data.user;
}

export async function checkAuthentication() {
  const user = await fetchSession();
  state.isAuthenticated = Boolean(user);
  state.user = user;
  if (!user) {
    window.location.replace('/static/login.html');
    return false;
  }
  logger.info('[AuthManager] Session serveur valide:', user.role);
  return true;
}

export function logout() {
  return fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' })
    .catch((error) => logger.error('[AuthManager] Deconnexion serveur impossible:', error))
    .finally(() => {
      state.isAuthenticated = false;
      state.user = null;
      window.location.href = '/static/login.html';
    });
}

export function getCurrentUser() {
  return { ...state, user: state.user ? { ...state.user } : null };
}

export function hasRole(requiredRole) {
  return Boolean(state.user) && state.user.role === requiredRole;
}

export function hasAnyRole(roles) {
  return Boolean(state.user) && roles.includes(state.user.role);
}

export async function initAuthManager() {
  const authenticated = await checkAuthentication();
  window.authManager = authManagerAPI;
  return authenticated;
}

export const authManagerAPI = {
  init: initAuthManager,
  check: checkAuthentication,
  logout,
  getCurrentUser,
  hasRole,
  hasAnyRole,
  version: '3.0.0',
};

if (typeof window !== 'undefined') {
  window.authManagerAPI = authManagerAPI;
}
