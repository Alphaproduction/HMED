// Simulation exacte du code dashboard pour tester updatePriorityAlerts()

// Simuler la fonction calculateDowntime
function calculateDowntime(produced, hour) {
    const hourlyTarget = 2400;
    const theoreticalRate = hourlyTarget / 60;
    
    // Calculer pause pour cette heure
    let pauseMinutes = 0;
    if (hour === '12h-13h') pauseMinutes = 30;
    
    const netMinutes = 60 - pauseMinutes;
    const expectedProduction = Math.floor(netMinutes * theoreticalRate);
    
    if (produced >= expectedProduction) return 0;
    
    const shortfall = expectedProduction - produced;
    const downtime = shortfall / theoreticalRate;
    
    return downtime;
}

// Charger les données depuis l'API
async function testUpdatePriorityAlerts() {
    console.log('═'.repeat(80));
    console.log('🧪 SIMULATION EXACTE DU DASHBOARD v1.0.18');
    console.log('═'.repeat(80));
    console.log('');
    
    try {
        // 1. Charger données API (comme loadProductionData)
        console.log('1️⃣ Chargement données API...');
        const response = await fetch('/api/production/2025-11-03');
        const result = await response.json();
        
        if (!result.success || !Array.isArray(result.data)) {
            console.error('❌ Erreur: données invalides');
            return;
        }
        
        const mergedData = result.data;
        console.log(`✅ ${mergedData.length} lignes chargées`);
        console.log('');
        
        // 2. Simuler updatePriorityAlerts (EXACT comme dans app.js)
        console.log('2️⃣ Simulation updatePriorityAlerts()...');
        console.log(`🚀 [updatePriorityAlerts] DÉMARRAGE avec données passées`);
        
        let dataToProcess = [];
        
        if (mergedData && mergedData.length > 0) {
            console.log(`✅ [updatePriorityAlerts] Utilisation des données passées: ${mergedData.length} lignes`);
            console.log(`📋 [updatePriorityAlerts] Exemple première ligne:`, JSON.stringify(mergedData[0]));
            dataToProcess = mergedData;
        } else {
            console.error('❌ Aucune donnée à traiter');
            return;
        }
        
        const alerts = [];
        let totalDowntime = 0;
        let activeDowntimes = 0;
        let lowPerformance = 0;
        
        console.log(`📊 [updatePriorityAlerts] Traitement de ${dataToProcess.length} lignes`);
        console.log('');
        
        dataToProcess.forEach((row, index) => {
            const hour = row.hour;
            const team = row.team_number;
            
            if (!hour || !team) {
                console.warn(`⚠️ [Alerte] Ligne ${index}: sans hour/team ignorée`);
                return;
            }
            
            // Détecter "00" AVANT conversion
            const producedRaw = String(row.quantity_produced || '');
            const isDoubleZero = (producedRaw === '00' || producedRaw === "00");
            
            const produced = parseInt(producedRaw) || 0;
            
            // Utiliser downtime des DONNÉES si disponible
            let downtime = 0;
            console.log(`🔍 [Alerte] ${hour} Équipe ${team}: row.downtime_minutes = ${row.downtime_minutes} (type: ${typeof row.downtime_minutes})`);
            
            if (row.downtime_minutes !== undefined && row.downtime_minutes !== null) {
                downtime = row.downtime_minutes;
                console.log(`✅ [Alerte] ${hour} Équipe ${team}: Downtime depuis données API = ${downtime.toFixed(1)} min (produced=${produced}, raw="${producedRaw}")`);
            } else {
                downtime = calculateDowntime(isDoubleZero ? 0 : produced, hour);
                console.log(`⚠️ [Alerte] ${hour} Équipe ${team}: Downtime calculé = ${downtime.toFixed(1)} min (fallback)`);
            }
            
            // Filtrer par downtime >= 5
            if (downtime < 5) {
                console.log(`⏭️ [Alerte] ${hour} Équipe ${team}: Ignoré (downtime=${downtime.toFixed(1)} < 5 min)`);
                return;
            }
            
            totalDowntime += downtime;
            
            if (downtime >= 5) {
                activeDowntimes++;
                
                alerts.push({
                    type: 'critical',
                    icon: 'fas fa-exclamation-triangle',
                    message: `Arrêt non justifié - ${hour} Équipe ${team} (${Math.round(downtime)}min)`,
                    hour: hour,
                    team: parseInt(team),
                    downtime: Math.round(downtime)
                });
            }
        });
        
        console.log('');
        console.log(`📊 [updatePriorityAlerts] RÉSUMÉ:`);
        console.log(`   - Total downtime: ${totalDowntime.toFixed(1)} min`);
        console.log(`   - Active downtimes: ${activeDowntimes}`);
        console.log(`   - Low performance: ${lowPerformance}`);
        console.log(`   - Alerts générées: ${alerts.length}`);
        alerts.forEach((alert, i) => {
            console.log(`   - Alert ${i+1}: [${alert.type}] ${alert.message}`);
        });
        
        console.log('');
        console.log(`📊 [updatePriorityAlerts] FINAL: activeDowntimes=${activeDowntimes}, alerts.length=${alerts.length}`);
        
        console.log('');
        console.log('═'.repeat(80));
        console.log('📊 RÉSULTAT FINAL');
        console.log('═'.repeat(80));
        
        if (activeDowntimes === 0) {
            if (dataToProcess.length > 0) {
                console.error(`🚨🚨🚨 PROBLÈME: ${dataToProcess.length} lignes traitées mais 0 activeDowntimes`);
                console.error(`⚠️ Le dashboard afficherait: "DEBUG v1.0.18: ${dataToProcess.length} lignes traitées mais 0 alerte générée"`);
            } else {
                console.log(`✅ Le dashboard afficherait: "Aucune alerte critique"`);
            }
        } else {
            console.log(`✅ Le dashboard devrait afficher ${alerts.length} alertes`);
            console.log('');
            console.log('📋 Alertes qui devraient être visibles:');
            alerts.forEach((alert, i) => {
                console.log(`   ${i+1}. ${alert.message}`);
            });
        }
        
    } catch (error) {
        console.error('❌ ERREUR:', error.message);
        console.error(error.stack);
    }
}

// Lancer le test
testUpdatePriorityAlerts();
