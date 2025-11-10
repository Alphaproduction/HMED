#!/usr/bin/env python3
"""
Remplace complètement updatePriorityAlerts() par la version v4.0.158
"""

def replace_function():
    # Lire le fichier
    with open('public/static/app.js', 'r', encoding='utf-8') as f:
        lines = f.readlines()
    
    # Trouver le début de updatePriorityAlerts (ligne 9599)
    start_line = None
    for i, line in enumerate(lines):
        if 'async updatePriorityAlerts(productionData = null) {' in line:
            start_line = i
            break
    
    if start_line is None:
        print("❌ Fonction updatePriorityAlerts non trouvée")
        return
    
    print(f"📍 Fonction trouvée à la ligne {start_line + 1}")
    
    # Trouver la fin (prochaine fonction membre ou fin de classe)
    end_line = None
    indent_count = 0
    for i in range(start_line, len(lines)):
        line = lines[i]
        if i == start_line:
            indent_count = 1
            continue
        
        # Compter les accolades
        indent_count += line.count('{') - line.count('}')
        
        # Si on revient au niveau 0 et ligne suivante est une nouvelle fonction
        if indent_count == 0:
            end_line = i + 1
            break
    
    if end_line is None:
        print("❌ Fin de fonction non trouvée")
        return
    
    print(f"📍 Fin de fonction à la ligne {end_line}")
    print(f"📏 Fonction actuelle: {end_line - start_line} lignes")
    
    # Nouvelle fonction propre et simple
    new_function = '''  async updatePriorityAlerts(freshData = null) {
    const alertsContainer = document.querySelector('#priorityAlertsContainer');
    if (!alertsContainer) return;
    
    // 🔥 v4.0.158: MUTEX
    if (this._updateAlertsLock) {
      console.log('[MUTEX] updatePriorityAlerts déjà en cours, SKIP');
      return;
    }
    this._updateAlertsLock = true;
    
    try {
      console.log(`🚀 [v4.0.158 updatePriorityAlerts] Démarrage avec ${freshData ? 'freshData' : 'fallback DOM'}`);
      
      // ═══════════════════════════════════════════════════════════════
      // VALIDATION: freshData doit être fourni
      // ═══════════════════════════════════════════════════════════════
      if (!freshData || !Array.isArray(freshData) || freshData.length === 0) {
        console.warn('⚠️ [updatePriorityAlerts] freshData vide, SKIP alertes');
        alertsContainer.innerHTML = '<div class="p-3 text-yellow-300">Aucune donnée disponible pour les alertes</div>';
        return;
      }
      
      // ═══════════════════════════════════════════════════════════════
      // TRAITEMENT DES ALERTES avec freshData
      // ═══════════════════════════════════════════════════════════════
      const alerts = [];
      let totalDowntime = 0;
      let activeDowntimes = 0;
      
      freshData.forEach(row => {
        const hour = row.hour;
        const team = row.team;
        
        if (!hour || !team) return;
        
        // Ignorer lignes non saisies (qty=0 sans commentaire ni justification)
        if (row.quantityProduced === 0 && !row.operatorComment && !row.hasJustification) {
          console.log(`⏭️ [Alerte] SKIP non saisi: ${hour} T${team}`);
          return;
        }
        
        const downtime = row.downtime || 0;
        
        // Ignorer downtimes < 5 min
        if (downtime < 5) {
          console.log(`⏭️ [Alerte] ${hour} T${team}: downtime ${downtime.toFixed(1)}min < 5min, SKIP`);
          return;
        }
        
        totalDowntime += downtime;
        activeDowntimes++;
        
        // Vérifier justification
        const isJustified = row.hasJustification;
        
        if (!isJustified) {
          // 🔴 Arrêt NON justifié
          alerts.push({
            type: 'critical',
            icon: 'fas fa-exclamation-triangle',
            message: `Arrêt non justifié - ${hour} Équipe ${team} (${Math.round(downtime)}min)`,
            needsJustification: true,
            isJustified: false,
            hour,
            team,
            downtime: Math.round(downtime),
            justifications: []
          });
          console.log(`🔴 [Alerte NON JUSTIFIÉE] ${hour} T${team}: ${Math.round(downtime)}min`);
          
        } else {
          // 🟢 Arrêt justifié
          alerts.push({
            type: 'success',
            icon: 'fas fa-check-circle',
            message: `Arrêt justifié - ${hour} Équipe ${team} (${Math.round(downtime)}min)`,
            needsJustification: true,
            isJustified: true,
            hour,
            team,
            downtime: Math.round(downtime),
            justifications: row.justifications || []
          });
          console.log(`🟢 [Alerte JUSTIFIÉE] ${hour} T${team}: ${Math.round(downtime)}min`);
        }
      });
      
      // Alertes globales
      if (activeDowntimes === 0) {
        alerts.push({
          type: 'success',
          icon: 'fas fa-check-circle',
          message: 'Aucune alerte critique'
        });
      }
      
      if (totalDowntime > 60) {
        alerts.push({
          type: 'warning',
          icon: 'fas fa-clock',
          message: `Temps d\\'arrêt total élevé (${Math.round(totalDowntime)}min)`
        });
      }
      
      // ═══════════════════════════════════════════════════════════════
      // AFFICHAGE HTML
      // ═══════════════════════════════════════════════════════════════
      let html = '<div class="space-y-2">';
      
      alerts.forEach(alert => {
        const colorClass = {
          'critical': 'bg-red-500/10 border-red-500 text-red-300',
          'warning': 'bg-yellow-500/10 border-yellow-500 text-yellow-300',
          'success': 'bg-green-500/10 border-green-500 text-green-300'
        }[alert.type] || 'bg-gray-500/10 border-gray-500 text-gray-300';
        
        html += `
          <div class="flex items-start gap-3 p-3 rounded-lg border ${colorClass}">
            <i class="${alert.icon} mt-1"></i>
            <div class="flex-1">
              <p class="text-sm font-medium">${alert.message}</p>
              ${alert.justifications && alert.justifications.length > 0 ? `
                <div class="mt-2 text-xs opacity-80">
                  ${alert.justifications.map(j => `• ${j.category}: ${j.reason} (${j.duration}min)`).join('<br>')}
                </div>
              ` : ''}
            </div>
          </div>
        `;
      });
      
      html += '</div>';
      alertsContainer.innerHTML = html;
      
      console.log(`✅ [v4.0.158 updatePriorityAlerts] ${alerts.length} alertes générées`);
      
    } finally {
      this._updateAlertsLock = false;
    }
  }
'''
    
    # Remplacer
    new_lines = lines[:start_line] + [new_function + '\n'] + lines[end_line:]
    
    # Écrire
    with open('public/static/app.js', 'w', encoding='utf-8') as f:
        f.writelines(new_lines)
    
    print(f"✅ Fonction remplacée")
    print(f"📏 Ancienne: {end_line - start_line} lignes")
    print(f"📏 Nouvelle: {len(new_function.split(chr(10)))} lignes")
    print(f"📊 Réduction: {end_line - start_line - len(new_function.split(chr(10)))} lignes")

if __name__ == '__main__':
    replace_function()
