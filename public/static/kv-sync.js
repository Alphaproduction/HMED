/**
 * 🔄 SYNCHRONISATION CLOUDFLARE KV - MULTI-PC
 * 
 * Ce module permet de synchroniser les données entre tous les PC
 * en utilisant Cloudflare KV au lieu de localStorage
 */

// 🛡️ v3.5.0: Import API Client pour gestion d'erreurs robuste
import { apiClient, ApiError } from './utils/api-client.js';

(function() {
  'use strict';

  // Configuration - OPTIMISÉ POUR TEMPS RÉEL
  const KV_API_BASE = '/api/kv';
  const SYNC_INTERVAL = 5000; // ⚡ Synchroniser toutes les 5 secondes (temps réel)
  const AUTO_SAVE_DELAY = 3000; // 🔧 v3.6.0: Sauvegarder 3 secondes après dernière modification (éviter synchro excessive)
  const REFRESH_INTERVAL = 3000; // ⚡ Rafraîchir toutes les 3 secondes (temps réel)

  let autoSaveTimer = null;
  let lastSyncDate = null;
  let isSyncing = false;

  logger.info('🔄 Module KV Sync chargé - Synchronisation multi-PC activée');

  /**
   * 🔄 NOUVELLE FONCTION: Lire les données de production directement depuis le tableau HTML
   */
  function getProductionDataFromTable() {
    const tbody = document.getElementById('productionTableBody');
    if (!tbody) return [];

    const rows = tbody.querySelectorAll('tr[data-hour]');
    const data = [];

    rows.forEach(row => {
      const hour = row.dataset.hour;
      const team = parseInt(row.dataset.team);
      
      const qtyProducedInput = row.querySelector('[data-field="quantity_produced"]');
      const qtyCompliantInput = row.querySelector('[data-field="quantity_compliant"]');
      const commentInput = row.querySelector('[data-field="comment"]');
      const fabricationOrderInput = row.querySelector('[data-field="fabrication_order"]');
      const batchNumberInput = row.querySelector('[data-field="batch_number"]');

      data.push({
        hour: hour,
        team: team,
        quantityProduced: parseInt(qtyProducedInput?.value) || 0,
        quantityCompliant: parseInt(qtyCompliantInput?.value) || 0,
        comment: commentInput?.value || '',
        fabricationOrder: fabricationOrderInput?.value || '',
        batchNumber: batchNumberInput?.value || ''
      });
    });

    return data;
  }

  /**
   * 🔄 SAUVEGARDE AVEC FUSION (Fetch-Merge-Save)
   * Cette fonction charge les données complètes de KV, fusionne les modifications locales, puis sauvegarde
   */
  async function saveToKV(forceSave = false) {
    if (isSyncing) {
      logger.debug('⏳ Synchronisation déjà en cours, skip...');
      return;
    }

    try {
      isSyncing = true;
      
      // Récupérer la date actuelle
      const dateInput = document.getElementById('productionDate');
      if (!dateInput || !dateInput.value) {
        logger.error('⚠️ Aucune date sélectionnée, impossible de sauvegarder');
        isSyncing = false;
        return;
      }

      const currentDate = dateInput.value;
      
      // 🔄 ÉTAPE 1: CHARGER les données complètes existantes depuis KV
      logger.debug(`📥 [Fusion] Chargement données KV existantes pour ${currentDate}...`);
      
      // 🛡️ v3.5.0: Utiliser apiClient avec retry automatique
      const kvResult = await apiClient.get(`${KV_API_BASE}/load/${currentDate}`);
      
      let fullData = kvResult.data || {};
      let existingProductionData = fullData.productionData || [];
      logger.info(`💾 [Fusion] ${existingProductionData.length} lignes existantes dans KV`);
      
      // 🔄 ÉTAPE 2: LIRE les lignes actuellement visibles dans le tableau HTML
      const currentTableLines = getProductionDataFromTable();
      logger.debug(`📋 [Fusion] ${currentTableLines.length} lignes lues depuis le tableau HTML`);
      
      // 🔄 ÉTAPE 3: 🆕 FUSION "FILTRER & CONCATÉNER" (Sécurisée contre doublons)
      // 3a. Créer une liste des clés pour les lignes visibles
      const visibleKeys = new Set(currentTableLines.map(line => {
        // Normaliser: utiliser 'team' et 'team_number' pour compatibilité
        const team = line.team_number || line.team;
        return `${line.hour}_${team}`;
      }));
      logger.debug(`🔑 [Fusion] ${visibleKeys.size} clés visibles:`, Array.from(visibleKeys).join(', '));
      
      // 3b. Filtrer les données KV pour EXCLURE les lignes que nous allons mettre à jour
      const filteredKVData = existingProductionData.filter(item => {
        const team = item.team_number || item.team;
        const itemKey = `${item.hour}_${team}`;
        const shouldKeep = !visibleKeys.has(itemKey);
        if (!shouldKeep) {
          logger.error(`❌ [Fusion] Exclusion de ${itemKey} (sera remplacée)`);
        }
        return shouldKeep;
      });
      logger.info(`📦 [Fusion] ${filteredKVData.length} lignes KV préservées (non-visibles)`);
      
      // 3c. Fusionner: données KV filtrées + nouvelles données visibles
      const mergedProductionData = [...filteredKVData, ...currentTableLines];
      logger.debug(`🔀 [Fusion] ${mergedProductionData.length} lignes après fusion (${filteredKVData.length} KV + ${currentTableLines.length} visibles)`);
      
      // Vérification anti-doublon
      const uniqueKeys = new Set(mergedProductionData.map(item => {
        const team = item.team_number || item.team;
        return `${item.hour}_${team}`;
      }));
      if (uniqueKeys.size !== mergedProductionData.length) {
        logger.error(`⚠️ [Fusion] DOUBLON DÉTECTÉ! ${mergedProductionData.length} lignes mais ${uniqueKeys.size} clés uniques`);
      } else {
        logger.info(`✅ [Fusion] Vérification OK: Aucun doublon (${uniqueKeys.size} clés uniques)`);
      }
      
      // 🔄 ÉTAPE 4: Collecter les autres données (justifications, rapports, etc.)
      const securityReports = fullData.securityReports || Array.from(window.securityReports?.values() || []);
      const reworkDetails = fullData.reworkDetails || Array.from(window.reworkDetailedData?.values() || []);
      
      // Collecter les justifications d'arrêts
      let justifiedDowntimes = fullData.justifiedDowntimes || [];
      if (window.dashboard?.justifiedDowntimes) {
        justifiedDowntimes = Array.from(window.dashboard.justifiedDowntimes.entries()).map(([key, value]) => ({
          key: key,
          data: value
        }));
      }

      logger.info(`💾 [Fusion] Sauvegarde KV pour ${currentDate}:`, {
        productionLines: mergedProductionData.length,
        securityReports: securityReports.length,
        reworkDetails: reworkDetails.length,
        justifiedDowntimes: justifiedDowntimes.length,
        mode: forceSave ? 'Forçage (changement filtre)' : 'Auto'
      });

      // 🔄 Indiquer synchronisation en cours
      updateSyncIndicator('syncing');

      // 🔄 ÉTAPE 5: SAUVEGARDER l'ensemble complet et fusionné
      // 🛡️ v3.5.0: Utiliser apiClient avec retry automatique
      const result = await apiClient.post(`${KV_API_BASE}/save-all`, {
        date: currentDate,
        productionData: mergedProductionData,
        securityReports: securityReports,
        reworkDetails: reworkDetails,
        justifiedDowntimes: justifiedDowntimes
      });

      if (result.success) {
        logger.info(`✅ Données fusionnées et sauvegardées (via ${forceSave ? 'Filtre' : 'Auto'}):`, result.timestamp);
        lastSyncDate = currentDate;
        
        // Indiquer synchronisation réussie
        updateSyncIndicator('synced');
        
        // Afficher notification succès discrète
        showSyncNotification('✅ Sauvegardé', 'success');
      } else {
        logger.error('❌ Erreur sauvegarde KV:', result.error);
        updateSyncIndicator('error');
        showSyncNotification('❌ Erreur sauvegarde', 'error');
      }

    } catch (error) {
      logger.error('❌ Erreur lors de la sauvegarde avec fusion KV:', error);
      showSyncNotification('❌ Erreur réseau', 'error');
    } finally {
      isSyncing = false;
    }
  }

  /**
   * Charger les données depuis KV
   */
  async function loadFromKV(date) {
    if (!date) {
      logger.warn('⚠️ Aucune date fournie pour charger');
      return null;
    }

    try {
      logger.debug(`📥 Chargement données KV pour ${date}...`);

      // 🛡️ v3.5.0: Utiliser apiClient avec retry automatique
      const result = await apiClient.get(`${KV_API_BASE}/load/${date}`);

      if (result.success && result.data) {
        logger.info('✅ Données chargées depuis KV:', {
          fromCache: result.fromCache,
          productionLines: result.data.productionData?.length || 0,
          securityReports: result.data.securityReports?.length || 0,
          reworkDetails: result.data.reworkDetails?.length || 0,
          justifiedDowntimes: result.data.justifiedDowntimes?.length || 0,
          lastUpdate: result.data.lastUpdate
        });

        // Restaurer les données dans window
        if (result.data.productionData && result.data.productionData.length > 0) {
          // Les données seront injectées par le dashboard
          return result.data;
        } else {
          logger.debug('ℹ️ Aucune donnée sauvegardée pour cette date');
          return null;
        }
      } else {
        logger.warn('⚠️ Échec chargement KV:', result.error);
        return null;
      }

    } catch (error) {
      logger.error('❌ Erreur lors du chargement KV:', error);
      return null;
    }
  }

  /**
   * Déclencher une sauvegarde automatique après un délai
   */
  function triggerAutoSave() {
    // Annuler le timer précédent
    if (autoSaveTimer) {
      clearTimeout(autoSaveTimer);
    }

    // Programmer la sauvegarde
    autoSaveTimer = setTimeout(() => {
      logger.debug('⏰ Sauvegarde automatique déclenchée');
      saveToKV();
    }, AUTO_SAVE_DELAY);
  }

  /**
   * ⚡ NOUVEAU : Indicateur visuel de synchronisation en temps réel
   */
  function updateSyncIndicator(status = 'synced') {
    let indicator = document.getElementById('realtime-sync-indicator');
    
    if (!indicator) {
      // Créer l'indicateur dans le header
      indicator = document.createElement('div');
      indicator.id = 'realtime-sync-indicator';
      indicator.style.cssText = `
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 6px 12px;
        border-radius: 6px;
        font-size: 12px;
        font-weight: 500;
        transition: all 0.3s ease;
      `;
      
      // Insérer dans le header à côté de l'horloge
      const header = document.querySelector('header .flex.items-center.space-x-4');
      if (header) {
        header.insertBefore(indicator, header.firstChild);
      }
    }
    
    // Mettre à jour le style selon le statut
    if (status === 'syncing') {
      indicator.style.backgroundColor = 'rgba(59, 130, 246, 0.2)';
      indicator.style.color = '#3b82f6';
      indicator.innerHTML = `
        <i class="fas fa-sync fa-spin"></i>
        <span>Synchronisation...</span>
      `;
    } else if (status === 'synced') {
      indicator.style.backgroundColor = 'rgba(16, 185, 129, 0.2)';
      indicator.style.color = '#10b981';
      indicator.innerHTML = `
        <i class="fas fa-check-circle"></i>
        <span>Temps Réel</span>
      `;
    } else if (status === 'error') {
      indicator.style.backgroundColor = 'rgba(239, 68, 68, 0.2)';
      indicator.style.color = '#ef4444';
      indicator.innerHTML = `
        <i class="fas fa-exclamation-triangle"></i>
        <span>Erreur Sync</span>
      `;
    }
  }

  /**
   * Afficher une notification de synchronisation - VERSION DISCRÈTE
   */
  function showSyncNotification(message, type = 'info') {
    // Vérifier si une div de notification existe déjà
    let notification = document.getElementById('kv-sync-notification');
    
    if (!notification) {
      notification = document.createElement('div');
      notification.id = 'kv-sync-notification';
      notification.style.cssText = `
        position: fixed;
        bottom: 20px;
        right: 20px;
        padding: 8px 16px;
        border-radius: 6px;
        font-size: 12px;
        font-weight: 500;
        box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        z-index: 10000;
        transition: opacity 0.3s ease;
        opacity: 0;
      `;
      document.body.appendChild(notification);
    }

    // Définir le style selon le type
    if (type === 'success') {
      notification.style.backgroundColor = '#10b981';
      notification.style.color = 'white';
    } else if (type === 'error') {
      notification.style.backgroundColor = '#ef4444';
      notification.style.color = 'white';
    } else {
      // Notification info plus discrète pour synchronisation temps réel
      notification.style.backgroundColor = '#e0f2fe';
      notification.style.color = '#0369a1';
      notification.style.border = '1px solid #7dd3fc';
    }

    notification.textContent = message;
    notification.style.opacity = '0.9';

    // Masquer après 2 secondes (plus rapide pour temps réel)
    setTimeout(() => {
      notification.style.opacity = '0';
    }, 2000);
  }

  /**
   * Synchronisation périodique automatique - TEMPS RÉEL
   */
  function startAutoSync() {
    // ⚡ Sauvegarder toutes les 5 secondes pour synchronisation temps réel multi-PC
    setInterval(async () => {
      const dateInput = document.getElementById('productionDate');
      if (dateInput && dateInput.value) {
        logger.info('🔄 [Temps Réel] Sauvegarde automatique...');
        await saveToKV();
      }
    }, SYNC_INTERVAL);
  }

  /**
   * 🔄 TEMPS RÉEL : Rafraîchir les données depuis le serveur (polling rapide)
   */
  function startAutoRefresh() {
    setInterval(async () => {
      const dateInput = document.getElementById('productionDate');
      if (!dateInput || !dateInput.value) return;

      const currentDate = dateInput.value;
      
      try {
        // 🆕 Log silencieux (seulement en mode debug)
        // console.log('📥 Rafraîchissement automatique depuis KV...');
        
        // 🛡️ v3.5.0: Utiliser apiClient avec retry automatique
        const result = await apiClient.get(`${KV_API_BASE}/load/${currentDate}`);

        if (result.success && result.data) {
          let hasUpdates = false;
          
          // Vérifier s'il y a des données à mettre à jour
          if (result.data.productionData && result.data.productionData.length > 0) {
            // 🆕 Ne log que si des données ont changé (géré dans restoreDataToTable)
            restoreDataToTable(result.data);
            hasUpdates = true;
          }
          
          // 🆕 Restaurer les justifications d'arrêts même si pas de production
          if (result.data.justifiedDowntimes && result.data.justifiedDowntimes.length > 0) {
            logger.info('🔄 Restauration justifications depuis KV:', result.data.justifiedDowntimes.length);
            if (window.dashboard && typeof window.dashboard.updateJustifiedDowntimes === 'function') {
              window.dashboard.updateJustifiedDowntimes(result.data.justifiedDowntimes);
            }
            hasUpdates = true;
          }
          
          // 🆕 Mettre à jour l'indicateur de synchronisation
          updateSyncIndicator('synced');
          
          // 🆕 Afficher notification discrète uniquement si des mises à jour ont été faites
          if (hasUpdates) {
            showSyncNotification('🔄 Synchronisé', 'info');
          }
        }
      } catch (error) {
        logger.error('❌ Erreur rafraîchissement:', error);
        updateSyncIndicator('error');
      }
      } catch (error) {
        logger.error('❌ Erreur rafraîchissement:', error);
      }
    }, REFRESH_INTERVAL); // ⚡ Rafraîchir toutes les 3 secondes pour temps réel
  }

  /**
   * 🔄 NOUVEAU : Restaurer les données dans le tableau
   */
  function restoreDataToTable(data) {
    if (!data || !data.productionData) return;

    let updatedCount = 0; // Compteur de modifications

    // Restaurer les données de production
    data.productionData.forEach(row => {
      // Trouver les inputs correspondants par heure et équipe
      const tbody = document.getElementById('productionTableBody');
      if (!tbody) return;

      const rows = tbody.querySelectorAll('tr');
      rows.forEach(tr => {
        const hourCell = tr.querySelector('[data-field="hour"]');
        const teamCell = tr.querySelector('[data-field="team"]');
        
        if (hourCell && teamCell) {
          const rowHour = hourCell.textContent.trim();
          const rowTeam = parseInt(teamCell.textContent.trim());

          if (rowHour === row.hour && rowTeam === row.team) {
            // Mettre à jour les inputs de cette ligne UNIQUEMENT si différents
            const qtyProducedInput = tr.querySelector('[data-field="quantity_produced"]');
            const qtyCompliantInput = tr.querySelector('[data-field="quantity_compliant"]');
            const commentInput = tr.querySelector('[data-field="comment"]');

            if (qtyProducedInput && qtyProducedInput.value !== String(row.quantityProduced || 0)) {
              qtyProducedInput.value = row.quantityProduced || 0;
              updatedCount++;
            }
            if (qtyCompliantInput && qtyCompliantInput.value !== String(row.quantityCompliant || 0)) {
              qtyCompliantInput.value = row.quantityCompliant || 0;
              updatedCount++;
            }
            if (commentInput && commentInput.value !== (row.comment || '')) {
              commentInput.value = row.comment || '';
              updatedCount++;
            }
          }
        }
      });
    });
    
    // 🆕 Log uniquement si des données ont été réellement modifiées
    if (updatedCount > 0) {
      logger.info(`✅ [restoreDataToTable] ${updatedCount} champs mis à jour`);
    }

    // Restaurer les rapports de sécurité
    if (data.securityReports && data.securityReports.length > 0) {
      window.securityReports = new Map(data.securityReports.map(r => [r.id || Date.now(), r]));
    }

    // Restaurer les détails de reprise
    if (data.reworkDetails && data.reworkDetails.length > 0) {
      window.reworkDetailedData = new Map(data.reworkDetails.map(r => [r.id || Date.now(), r]));
    }
    
    // 🆕 Restaurer les justifications d'arrêts
    if (data.justifiedDowntimes && data.justifiedDowntimes.length > 0) {
      logger.info('✅ Restauration justifications:', data.justifiedDowntimes.length);
      if (window.dashboard && typeof window.dashboard.updateJustifiedDowntimes === 'function') {
        window.dashboard.updateJustifiedDowntimes(data.justifiedDowntimes);
      }
    }

    // Déclencher la mise à jour du dashboard si disponible
    // DÉSACTIVÉ: Cause des erreurs avec updateKPIs qui nécessite des données spécifiques
    // La mise à jour visuelle des inputs est suffisante pour le temps réel
    // if (window.dashboard && typeof window.dashboard.updateKPIs === 'function') {
    //   window.dashboard.updateKPIs();
    // }
  }

  /**
   * Intercepter les événements de modification du tableau
   */
  function interceptProductionChanges() {
    // Observer changement de date
    const dateInput = document.getElementById('productionDate');
    if (dateInput) {
      dateInput.addEventListener('change', async () => {
        logger.debug('📅 Changement de date détecté, chargement immédiat...');
        
        // 🆕 Charger immédiatement les données pour la nouvelle date
        await loadInitialData();
      });
    }

    // Observer les changements d'input directement
    document.addEventListener('input', (e) => {
      if (e.target.matches('#mainProductionTable input, #mainProductionTable textarea')) {
        logger.debug('📝 Modification détectée, sauvegarde programmée');
        triggerAutoSave();
      }
    });
  }

  /**
   * 🆕 CHARGEMENT INITIAL: Charger immédiatement les données au démarrage
   */
  async function loadInitialData() {
    const dateInput = document.getElementById('productionDate');
    if (!dateInput || !dateInput.value) {
      logger.debug('⏳ Attente de la date pour chargement initial...');
      return;
    }

    const currentDate = dateInput.value;
    logger.debug(`📥 Chargement initial KV pour ${currentDate}...`);
    
    try {
      // 🛡️ v3.5.0: Utiliser apiClient avec retry automatique
      const result = await apiClient.get(`${KV_API_BASE}/load/${currentDate}`);

      if (result.success && result.data) {
        logger.info('✅ Données initiales chargées depuis KV');
        
        // Restaurer les données dans le tableau
        if (result.data.productionData && result.data.productionData.length > 0) {
          restoreDataToTable(result.data);
        }
        
        // 🆕 Restaurer les justifications d'arrêts IMMÉDIATEMENT
        if (result.data.justifiedDowntimes) {
          logger.info('✅ Restauration justifications initiales:', result.data.justifiedDowntimes.length);
          if (window.dashboard && typeof window.dashboard.updateJustifiedDowntimes === 'function') {
            window.dashboard.updateJustifiedDowntimes(result.data.justifiedDowntimes);
          }
        }
      }
    } catch (error) {
      logger.error('❌ Erreur chargement initial:', error);
    }
  }

  /**
   * Initialisation du module
   */
  function init() {
    logger.info('🚀 Initialisation KV Sync TEMPS RÉEL...');

    // Attendre que le DOM soit prêt
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        // ⚡ Initialiser l'indicateur visuel
        updateSyncIndicator('synced');
        
        interceptProductionChanges();
        startAutoSync();
        startAutoRefresh(); // ← Démarrer le rafraîchissement automatique
        
        // 🆕 CHARGEMENT INITIAL: Charger immédiatement après DOM ready
        setTimeout(loadInitialData, 500); // Court délai pour s'assurer que dashboard est prêt
      });
    } else {
      // ⚡ Initialiser l'indicateur visuel
      updateSyncIndicator('synced');
      
      interceptProductionChanges();
      startAutoSync();
      startAutoRefresh(); // ← Démarrer le rafraîchissement automatique
      
      // 🆕 CHARGEMENT INITIAL: Charger immédiatement
      setTimeout(loadInitialData, 500);
    }

    // Exposer les fonctions globalement
    window.kvSync = {
      saveToKV: saveToKV,
      loadFromKV: loadFromKV,
      triggerAutoSave: triggerAutoSave,
      loadInitialData: loadInitialData,  // 🆕 Exposer pour reload manuel
      updateSyncIndicator: updateSyncIndicator  // ⚡ Exposer l'indicateur
    };

    logger.info('✅ KV Sync TEMPS RÉEL initialisé - Synchronisation toutes les 3-5s');
  }

  // Démarrer
  init();

})();
