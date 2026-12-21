/**
 * AUTH CHECK - Verification de la session serveur
 * Aucune identite, aucun mot de passe et aucun bypass dev cote client.
 * La source de verite est GET /api/auth/me (cookie HttpOnly hmed_session).
 * Version: 2.0.0 - remediation 2026-12
 */
import { logger } from './logger.js';

const LOGIN_PATH = '/static/login.html';

function redirectToLogin() {
  sessionStorage.setItem('returnUrl', window.location.href);
  window.location.replace(LOGIN_PATH);
}

function renderUserIndicator(user) {
  const header = document.querySelector('header .container');
  if (!header) return;
  const headerRight = header.querySelector('.flex.items-center.space-x-4');
  if (!headerRight || document.getElementById('user-indicator')) return;

  const indicator = document.createElement('div');
  indicator.id = 'user-indicator';
  indicator.className = 'flex items-center gap-2 bg-white/10 px-4 py-2 rounded-lg backdrop-blur-sm';

  const icon = document.createElement('i');
  icon.className = 'fas fa-user-circle text-xl';

  const labels = document.createElement('div');
  labels.className = 'text-sm';
  const nameEl = document.createElement('div');
  nameEl.className = 'font-semibold';
  nameEl.textContent = user.sub || '';
  const roleEl = document.createElement('div');
  roleEl.className = 'text-xs text-blue-200';
  roleEl.textContent = user.role || '';
  labels.appendChild(nameEl);
  labels.appendChild(roleEl);

  const logoutBtn = document.createElement('button');
  logoutBtn.type = 'button';
  logoutBtn.className = 'ml-2 bg-red-500/20 hover:bg-red-500/30 px-3 py-1 rounded text-sm transition-all';
  logoutBtn.title = 'Se deconnecter';
  const logoutIcon = document.createElement('i');
  logoutIcon.className = 'fas fa-sign-out-alt';
  logoutBtn.appendChild(logoutIcon);
  logoutBtn.addEventListener('click', () => window.logout());

  indicator.appendChild(icon);
  indicator.appendChild(labels);
  indicator.appendChild(logoutBtn);
  headerRight.insertBefore(indicator, headerRight.firstChild);
}

(async function () {
  'use strict';

  if (window.location.pathname === LOGIN_PATH || window.location.pathname === '/login') {
    return;
  }

  try {
    const response = await fetch('/api/auth/me', {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
    });

    if (!response.ok) {
      logger.warn('[Auth Check] Session absente ou invalide - redirection vers login');
      redirectToLogin();
      return;
    }

    const data = await response.json();
    if (!data || data.authenticated !== true || !data.user) {
      redirectToLogin();
      return;
    }

    logger.info('[Auth Check] Session serveur valide:', data.user.role);

    const mount = () => renderUserIndicator(data.user);
    if (document.readyState === 'loading') {
      window.addEventListener('DOMContentLoaded', mount);
    } else {
      mount();
    }
  } catch (error) {
    logger.error('[Auth Check] Verification serveur impossible:', error);
    redirectToLogin();
  }

  window.logout = async function () {
    if (!confirm('Voulez-vous vraiment vous deconnecter ?')) return;
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
    } catch (error) {
      logger.error('[Auth Check] Deconnexion serveur impossible:', error);
    }
    sessionStorage.removeItem('returnUrl');
    window.location.href = LOGIN_PATH;
  };
})();
