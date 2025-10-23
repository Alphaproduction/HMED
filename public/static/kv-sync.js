/**
 * 🔄 SYNCHRONISATION CLOUDFLARE KV - MULTI-PC
 * 
 * Ce module permet de synchroniser les données entre tous les PC
 * en utilisant Cloudflare KV au lieu de localStorage
 */

(function() {
  'use strict';

  // Configuration
  const KV_API_BASE = '/api/kv';
  const SYNC_INTERVAL = 30000; // Synchroniser toutes les 30 secondes
  const AUTO_SAVE_DELAY = 2000; // Sauvegarder 2 secondes après modification

  let autoSaveTimer = null;
  let lastSyncDate = null;
  let isSyncing = false;

  console.log('🔄 Module KV Sync chargé - Synchronisation multi-PC activée');

  /**
   * Sauvegarder toutes les données actuelles dans KV
   */
  async function saveToKV() {
    if (isSyncing) {
      console.log('⏳ Synchronisation déjà en cours, skip...');
      return;
    }

    // 🚨 SÉCURITÉ CRITIQUE: Ne jamais sauvegarder si un filtre d'équipe est actif
    const teamFilterValue = document.getElementById('teamFilter')?.value;
    if (teamFilterValue && teamFilterValue !== 'all') {
      console.warn(`⚠️ Sauvegarde KV bloquée : un filtre d'équipe ('${teamFilterValue}') est actif. La sauvegarde ne se fera que sur "Toutes les équipes".`);
      return; // Ne rien sauvegarder
    }

    try {
      isSyncing = true;
      
      // Récupérer la date actuelle
      const dateInput = document.getElementById('productionDate');
      if (!dateInput || !dateInput.value) {
        console.warn('⚠️ Aucune date sélectionnée, impossible de sauvegarder');
        isSyncing = false;
        return;
      }

      const currentDate = dateInput.value;
      
      // Collecter toutes les données depuis window.dashboard
      const productionData = window.dashboard?.getProductionDataForReport() || [];
      const securityReports = Array.from(window.securityReports?.values() || []);
      const reworkDetails = Array.from(window.reworkDetailedData?.values() || []);
      
      // 🆕 Collecter les justifications d'arrêts (Map -> Array)
      const justifiedDowntimes = window.dashboard?.justifiedDowntimes 
        ? Array.from(window.dashboard.justifiedDowntimes.entries()).map(([key, value]) => ({
            key: key,
            data: value
          }))
        : [];

      console.log(`💾 Sauvegarde KV pour ${currentDate}:`, {
        productionLines: productionData.length,
        securityReports: securityReports.length,
        reworkDetails: reworkDetails.length,
        justifiedDowntimes: justifiedDowntimes.length
      });

      // Envoyer au serveur
      const response = await fetch(`${KV_API_BASE}/save-all`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          date: currentDate,
          productionData: productionData,
          securityReports: securityReports,
          reworkDetails: reworkDetails,
          justifiedDowntimes: justifiedDowntimes
        })
      });

      const result = await response.json();

      if (result.success) {
        console.log('✅ Données sauvegardées dans KV:', result.timestamp);
        lastSyncDate = currentDate;
        
        // Afficher notification succès
        showSyncNotification('✅ Données sauvegardées', 'success');
      } else {
        console.error('❌ Erreur sauvegarde KV:', result.error);
        showSyncNotification('❌ Erreur sauvegarde', 'error');
      }

    } catch (error) {
      console.error('❌ Erreur lors de la sauvegarde KV:', error);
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
      console.warn('⚠️ Aucune date fournie pour charger');
      return null;
    }

    try {
      console.log(`📥 Chargement données KV pour ${date}...`);

      const response = await fetch(`${KV_API_BASE}/load/${date}`);
      const result = await response.json();

      if (result.success && result.data) {
        console.log('✅ Données chargées depuis KV:', {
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
          console.log('ℹ️ Aucune donnée sauvegardée pour cette date');
          return null;
        }
      } else {
        console.warn('⚠️ Échec chargement KV:', result.error);
        return null;
      }

    } catch (error) {
      console.error('❌ Erreur lors du chargement KV:', error);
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
      console.log('⏰ Sauvegarde automatique déclenchée');
      saveToKV();
    }, AUTO_SAVE_DELAY);
  }

  /**
   * Afficher une notification de synchronisation
   */
  function showSyncNotification(message, type = 'info') {
    // Vérifier si une div de notification existe déjà
    let notification = document.getElementById('kv-sync-notification');
    
    if (!notification) {
      notification = document.createElement('div');
      notification.id = 'kv-sync-notification';
      notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 12px 20px;
        border-radius: 8px;
        font-size: 14px;
        font-weight: 500;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        z-index: 10000;
        transition: opacity 0.3s ease;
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
      notification.style.backgroundColor = '#3b82f6';
      notification.style.color = 'white';
    }

    notification.textContent = message;
    notification.style.opacity = '1';

    // Masquer après 3 secondes
    setTimeout(() => {
      notification.style.opacity = '0';
    }, 3000);
  }

  /**
   * Synchronisation périodique automatique
   */
  function startAutoSync() {
    // Sauvegarder toutes les 30 secondes
    setInterval(async () => {
      const dateInput = document.getElementById('productionDate');
      if (dateInput && dateInput.value) {
        console.log('🔄 Sauvegarde automatique...');
        await saveToKV();
      }
    }, SYNC_INTERVAL);
  }

  /**
   * 🔄 NOUVEAU : Rafraîchir les données depuis le serveur (polling)
   */
  function startAutoRefresh() {
    setInterval(async () => {
      const dateInput = document.getElementById('productionDate');
      if (!dateInput || !dateInput.value) return;

      const currentDate = dateInput.value;
      
      try {
        // 🆕 Log silencieux (seulement en mode debug)
        // console.log('📥 Rafraîchissement automatique depuis KV...');
        
        const response = await fetch(`${KV_API_BASE}/load/${currentDate}`);
        const result = await response.json();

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
            console.log('🔄 Restauration justifications depuis KV:', result.data.justifiedDowntimes.length);
            if (window.dashboard && typeof window.dashboard.updateJustifiedDowntimes === 'function') {
              window.dashboard.updateJustifiedDowntimes(result.data.justifiedDowntimes);
            }
            hasUpdates = true;
          }
          
          // 🆕 Afficher notification uniquement si des mises à jour ont été faites
          if (hasUpdates) {
            showSyncNotification('🔄 Données mises à jour', 'info');
          }
        }
      } catch (error) {
        console.error('❌ Erreur rafraîchissement:', error);
      }
    }, 10000); // Rafraîchir toutes les 10 secondes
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
      console.log(`✅ [restoreDataToTable] ${updatedCount} champs mis à jour`);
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
      console.log('✅ Restauration justifications:', data.justifiedDowntimes.length);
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
        console.log('📅 Changement de date détecté, chargement immédiat...');
        
        // 🆕 Charger immédiatement les données pour la nouvelle date
        await loadInitialData();
      });
    }

    // Observer les changements d'input directement
    document.addEventListener('input', (e) => {
      if (e.target.matches('#mainProductionTable input, #mainProductionTable textarea')) {
        console.log('📝 Modification détectée, sauvegarde programmée');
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
      console.log('⏳ Attente de la date pour chargement initial...');
      return;
    }

    const currentDate = dateInput.value;
    console.log(`📥 Chargement initial KV pour ${currentDate}...`);
    
    try {
      const response = await fetch(`${KV_API_BASE}/load/${currentDate}`);
      const result = await response.json();

      if (result.success && result.data) {
        console.log('✅ Données initiales chargées depuis KV');
        
        // Restaurer les données dans le tableau
        if (result.data.productionData && result.data.productionData.length > 0) {
          restoreDataToTable(result.data);
        }
        
        // 🆕 Restaurer les justifications d'arrêts IMMÉDIATEMENT
        if (result.data.justifiedDowntimes) {
          console.log('✅ Restauration justifications initiales:', result.data.justifiedDowntimes.length);
          if (window.dashboard && typeof window.dashboard.updateJustifiedDowntimes === 'function') {
            window.dashboard.updateJustifiedDowntimes(result.data.justifiedDowntimes);
          }
        }
      }
    } catch (error) {
      console.error('❌ Erreur chargement initial:', error);
    }
  }

  /**
   * Initialisation du module
   */
  function init() {
    console.log('🚀 Initialisation KV Sync...');

    // Attendre que le DOM soit prêt
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        interceptProductionChanges();
        startAutoSync();
        startAutoRefresh(); // ← Démarrer le rafraîchissement automatique
        
        // 🆕 CHARGEMENT INITIAL: Charger immédiatement après DOM ready
        setTimeout(loadInitialData, 500); // Court délai pour s'assurer que dashboard est prêt
      });
    } else {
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
      loadInitialData: loadInitialData  // 🆕 Exposer pour reload manuel
    };

    console.log('✅ KV Sync initialisé - window.kvSync disponible');
  }

  // Démarrer
  init();

})();
