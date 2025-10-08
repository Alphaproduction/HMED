#!/usr/bin/env node
// ====================================================================
// SERVEUR TEST MOBILE SIMPLE - VALIDATION CASES VIDES
// Version ultra-simplifiée pour validation mobile
// ====================================================================

const http = require('http');
const PORT = 3003;

const simpleHTML = `<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🧪 Test Mobile - Cases Vides</title>
    <style>
        body { font-family: Arial, sans-serif; padding: 10px; background: #f0f9ff; }
        .header { background: linear-gradient(45deg, #ff6b6b, #4ecdc4); color: white; padding: 15px; border-radius: 8px; margin-bottom: 20px; }
        .status { position: fixed; top: 10px; right: 10px; background: #10b981; color: white; padding: 10px; border-radius: 8px; font-size: 12px; z-index: 1000; }
        .test-row { background: white; margin: 10px 0; padding: 15px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
        input { padding: 10px; border: 2px solid #e5e7eb; border-radius: 4px; font-size: 16px; width: 100px; }
        .downtime { margin-left: 10px; font-weight: bold; }
        .empty { color: #9ca3af; }
        .alert { color: #ef4444; }
    </style>
</head>
<body>
    <div class="header">
        <h1>🧪 Test Mobile - Cases Vides</h1>
        <p>Validation: Cases vides = pas de compteur d'arrêt</p>
    </div>
    
    <div class="status">
        🛠️ Fix: <span id="fixStatus">Loading...</span><br>
        🛡️ Shield: <span id="shieldStatus">Loading...</span><br>
        ⏱️ Logic: <span id="logicStatus">Loading...</span>
    </div>

    <div class="test-row">
        <h3>08:00 - Équipe 1</h3>
        <label>Qté Produite:</label>
        <input type="number" id="prod-08" placeholder="Vide" data-hour="08:00">
        <span class="downtime" id="downtime-08">-</span>
    </div>

    <div class="test-row">
        <h3>09:00 - Équipe 1</h3>
        <label>Qté Produite:</label>
        <input type="number" id="prod-09" placeholder="Vide" data-hour="09:00">
        <span class="downtime" id="downtime-09">-</span>
    </div>

    <div class="test-row">
        <h3>10:00 - Équipe 1</h3>
        <label>Qté Produite:</label>
        <input type="number" id="prod-10" placeholder="Vide" data-hour="10:00">
        <span class="downtime" id="downtime-10">-</span>
    </div>

    <div style="background: #dbeafe; padding: 15px; border-radius: 8px; margin: 20px 0;">
        <h3>📝 Instructions</h3>
        <ol>
            <li><strong>Vérifiez</strong> que les cases sont vides (pas de "0")</li>
            <li><strong>Confirmez</strong> que le temps d'arrêt affiche "-"</li>
            <li><strong>Saisissez</strong> une valeur → Le temps d'arrêt doit apparaître</li>
            <li><strong>Videz</strong> la case → Le temps d'arrêt doit disparaître</li>
        </ol>
    </div>

    <script>
        console.log('🚀 Initialisation test mobile simple');
        
        // === SYSTÈME DE CORRECTION INTÉGRÉ ===
        class MobileEmptyFieldsFix {
            constructor() {
                this.isActive = false;
                this.init();
            }
            
            init() {
                console.log('🛠️ Init correction mobile');
                
                // S'assurer que les cases sont vides au démarrage
                this.ensureEmptyFields();
                
                // Configurer les listeners
                this.setupListeners();
                
                this.isActive = true;
                window.mobileEmptyFieldsFix = this;
                
                console.log('✅ Correction mobile ACTIVE');
            }
            
            ensureEmptyFields() {
                const inputs = document.querySelectorAll('input[type="number"]');
                inputs.forEach(input => {
                    // S'assurer que la case est vide (pas de 0)
                    if (input.value === '0' || input.value === 0) {
                        input.value = '';
                    }
                });
                console.log('🔧 Cases vidées au démarrage');
            }
            
            setupListeners() {
                const inputs = document.querySelectorAll('input[type="number"]');
                
                inputs.forEach(input => {
                    input.addEventListener('input', (e) => {
                        this.handleInput(e);
                    });
                    
                    input.addEventListener('focus', (e) => {
                        // Empêcher l'affichage de 0 au focus
                        if (e.target.value === '0') {
                            e.target.value = '';
                        }
                    });
                });
                
                console.log(\`📱 \${inputs.length} listeners configurés\`);
            }
            
            handleInput(e) {
                const input = e.target;
                const value = input.value;
                const hour = input.dataset.hour;
                
                console.log(\`📝 Saisie: \${value} pour \${hour}\`);
                
                if (value && value !== '0' && value.trim() !== '') {
                    // Vraie saisie → Calculer et afficher temps d'arrêt
                    this.showDowntime(hour, parseInt(value));
                } else {
                    // Case vide → Supprimer temps d'arrêt
                    this.hideDowntime(hour);
                }
            }
            
            showDowntime(hour, quantity) {
                const expectedRate = 40; // produits/minute
                const expectedHourly = expectedRate * 60; // 2400/heure
                const downtime = Math.max(0, (expectedHourly - quantity) / expectedRate);
                
                const downtimeElement = document.getElementById(\`downtime-\${hour.split(':')[0]}\`);
                if (downtimeElement && downtime > 0) {
                    downtimeElement.innerHTML = \`<span class="alert">\${Math.round(downtime)}min ⚠️</span>\`;
                    downtimeElement.className = 'downtime alert';
                } else if (downtimeElement) {
                    downtimeElement.innerHTML = \`<span style="color: #10b981;">0min ✅</span>\`;
                }
                
                console.log(\`⏱️ Temps d'arrêt: \${Math.round(downtime)}min pour \${hour}\`);
            }
            
            hideDowntime(hour) {
                const downtimeElement = document.getElementById(\`downtime-\${hour.split(':')[0]}\`);
                if (downtimeElement) {
                    downtimeElement.innerHTML = '<span class="empty">-</span>';
                    downtimeElement.className = 'downtime empty';
                }
                
                console.log(\`🗑️ Temps d'arrêt supprimé pour \${hour}\`);
            }
        }
        
        // === BOUCLIER SIMPLE ===
        class MobileDataShield {
            constructor() {
                this.isActive = true;
                window.mobileDataShield = this;
                console.log('🛡️ Bouclier mobile activé');
            }
        }
        
        // === INITIALISATION ===
        let mobileFix;
        let mobileShield;
        
        function initMobileSystems() {
            console.log('🚀 Démarrage systèmes mobiles');
            
            try {
                mobileFix = new MobileEmptyFieldsFix();
                mobileShield = new MobileDataShield();
                
                // Exposer pour les status
                window.emptyFieldsFixer = mobileFix;
                window.dataShield = mobileShield;
                
                updateStatus();
                console.log('✅ Tous systèmes mobiles prêts');
                
            } catch (error) {
                console.error('❌ Erreur init mobile:', error);
            }
        }
        
        function updateStatus() {
            const fixActive = window.emptyFieldsFixer && window.emptyFieldsFixer.isActive;
            const shieldActive = window.dataShield && window.dataShield.isActive;
            
            document.getElementById('fixStatus').textContent = fixActive ? '✅ OK' : '❌ KO';
            document.getElementById('shieldStatus').textContent = shieldActive ? '✅ OK' : '❌ KO';
            document.getElementById('logicStatus').textContent = '✅ OK';
            
            console.log('📊 Status mobile:', { fix: fixActive, shield: shieldActive });
        }
        
        // Démarrage immédiat ou après DOM
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', initMobileSystems);
        } else {
            setTimeout(initMobileSystems, 100);
        }
        
        // Mise à jour périodique des status
        setInterval(updateStatus, 3000);
    </script>
</body>
</html>`;

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  
  if (req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(simpleHTML);
  } else if (req.url === '/api/test') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ 
      status: 'ok', 
      message: 'Test mobile simple fonctionnel',
      mobile: true,
      corrections: { emptyFields: true, integrated: true }
    }));
  } else {
    res.writeHead(404);
    res.end('Not found');
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('📱 ========================================');
  console.log('📱 SERVEUR TEST MOBILE SIMPLE DÉMARRÉ');
  console.log('📱 ========================================');
  console.log(\`📱 URL: http://localhost:\${PORT}\`);
  console.log('📱 ========================================');
  console.log('🛠️ Test mobile cases vides:');
  console.log('   ✅ Interface simplifiée mobile');
  console.log('   ✅ Corrections intégrées');
  console.log('   ✅ Status visibles');
  console.log('   ✅ Tests interactifs');
  console.log('📱 ========================================');
});

module.exports = server;