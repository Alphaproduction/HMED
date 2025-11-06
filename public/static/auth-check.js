/**
 * 🔐 AUTH CHECK - Vérification d'Authentification
 * Vérifie que l'utilisateur est connecté avant d'accéder à l'application
 * Version: 1.4.45 - ES6 Module
 */

// 🔧 v1.4.45: Import ES6 pour garantir que logger est chargé
import { logger } from './logger.js';

(function() {
    'use strict';
    
    logger.debug('🔐 [Auth Check] Vérification de l\'authentification...');
    
    // 🔧 v3.3.1 DEV MODE: Bypass auth si URL contient ?dev=true
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('dev') === 'true') {
        logger.warn('🚧 [DEV MODE] Authentification bypassée (dev=true)');
        // Créer une session dev auto
        sessionStorage.setItem('authenticated', 'true');
        sessionStorage.setItem('username', 'DEV_USER');
        sessionStorage.setItem('role', 'admin');
        logger.info('✅ [DEV MODE] Session dev créée automatiquement');
        return;
    }
    
    // Vérifier si on est sur la page de login
    if (window.location.pathname === '/static/login.html' || window.location.pathname === '/login') {
        logger.info('✅ [Auth Check] Page de login - Pas de vérification nécessaire');
        return;
    }
    
    // Vérifier si l'utilisateur est authentifié
    const isAuthenticated = sessionStorage.getItem('authenticated') === 'true';
    const username = sessionStorage.getItem('username');
    const role = sessionStorage.getItem('role');
    
    if (!isAuthenticated) {
        logger.warn('⚠️ [Auth Check] Utilisateur NON authentifié - Redirection vers login');
        
        // Sauvegarder l'URL de destination
        sessionStorage.setItem('returnUrl', window.location.href);
        
        // Rediriger vers la page de login
        window.location.replace('/static/login.html');
        return;
    }
    
    logger.info('✅ [Auth Check] Utilisateur authentifié:', username, '-', role);
    
    // Ajouter un indicateur visuel de l'utilisateur connecté
    window.addEventListener('load', () => {
        // Attendre que le header soit chargé
        setTimeout(() => {
            const header = document.querySelector('header .container');
            if (header) {
                // Créer l'indicateur utilisateur
                const userIndicator = document.createElement('div');
                userIndicator.className = 'flex items-center gap-2 bg-white/10 px-4 py-2 rounded-lg backdrop-blur-sm';
                userIndicator.innerHTML = `
                    <i class="fas fa-user-circle text-xl"></i>
                    <div class="text-sm">
                        <div class="font-semibold">${username}</div>
                        <div class="text-xs text-blue-200">${role}</div>
                    </div>
                    <button onclick="logout()" class="ml-2 bg-red-500/20 hover:bg-red-500/30 px-3 py-1 rounded text-sm transition-all" title="Se déconnecter">
                        <i class="fas fa-sign-out-alt"></i>
                    </button>
                `;
                
                // Insérer avant les autres éléments du header
                const headerRight = header.querySelector('.flex.items-center.space-x-4');
                if (headerRight) {
                    headerRight.insertBefore(userIndicator, headerRight.firstChild);
                }
            }
        }, 1000);
    });
    
    // Fonction de déconnexion globale
    window.logout = function() {
        if (confirm('Voulez-vous vraiment vous déconnecter ?')) {
            logger.debug('🔓 [Auth Check] Déconnexion de l\'utilisateur:', username);
            
            // Effacer la session
            sessionStorage.removeItem('authenticated');
            sessionStorage.removeItem('username');
            sessionStorage.removeItem('role');
            sessionStorage.removeItem('returnUrl');
            
            // Rediriger vers login
            window.location.href = '/static/login.html';
        }
    };
    
    // Protection contre la navigation arrière après déconnexion
    window.addEventListener('pageshow', (event) => {
        if (event.persisted) {
            // Page chargée depuis le cache (bouton retour)
            const isStillAuthenticated = sessionStorage.getItem('authenticated') === 'true';
            if (!isStillAuthenticated) {
                logger.warn('⚠️ [Auth Check] Session expirée - Redirection');
                window.location.reload();
            }
        }
    });
    
    // Auto-déconnexion DÉSACTIVÉE pour production H-MED
    // La session reste active indéfiniment
    logger.info('✅ [Auth Check] Protection activée - Session persistante (pas de timeout)');
})();
