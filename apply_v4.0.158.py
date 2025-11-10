#!/usr/bin/env python3
"""
Script d'application automatique de la reconstruction v4.0.158
Applique EXACTEMENT les modifications du fichier loadProductionData_v4.0.158_RECONSTRUCTION.js
"""

import re

def apply_reconstruction():
    # Lire le fichier actuel
    with open('public/static/app.js', 'r', encoding='utf-8') as f:
        content = f.read()
    
    print("📖 Fichier lu, taille:", len(content), "caractères")
    
    # MODIFICATION 1: Insérer mergeData() et calculateAllMetrics() avant loadProductionData()
    # Trouver la ligne avant loadProductionData()
    merge_data_code = '''
  /**
   * 🔥 v4.0.158: FUSION DE DONNÉES (Étape 2)
   */
  mergeData(productionData, justificationsMap) {
    console.log('🔀 [v4.0.158] Fusion production + justifications...');
    const freshData = [];
    const allHours = this.generateAllHours();
    
    allHours.forEach(hourInfo => {
      const prodRow = productionData.find(
        d => d.hour === hourInfo.hour && d.team_number === hourInfo.team
      );
      const justifKey = `${hourInfo.hour}_${hourInfo.team}`;
      const justifications = justificationsMap.get(justifKey) || [];
      
      let quantityProduced = parseInt(prodRow?.quantity_produced) || 0;
      let quantityCompliant = parseInt(prodRow?.quantity_compliant) || 0;
      
      if (quantityCompliant > quantityProduced) {
        quantityCompliant = quantityProduced;
      }
      
      const isDoubleZero = (String(prodRow?.quantity_produced) === '00');
      const downtime = this.calculateDowntime(isDoubleZero ? 0 : quantityProduced, hourInfo.hour);
      
      freshData.push({
        id: prodRow?.id || null,
        hour: hourInfo.hour,
        team: hourInfo.team,
        quantityProduced,
        quantityCompliant,
        quantityRejected: quantityProduced - quantityCompliant,
        downtime,
        downtimeJustified: justifications.reduce((sum, j) => sum + (j.duration || 0), 0),
        hasJustification: justifications.length > 0,
        justifications,
        operatorComment: prodRow?.operator_comment || ''
      });
    });
    
    return freshData;
  }

  /**
   * 🔥 v4.0.158: CALCUL MÉTRIQUES (Étape 3)
   */
  calculateAllMetrics(freshData, currentFilters) {
    let filteredData = freshData;
    if (currentFilters.team && currentFilters.team !== 'all') {
      filteredData = freshData.filter(row => row.team === parseInt(currentFilters.team));
    }
    
    let totalProduced = 0, totalCompliant = 0, totalDowntime = 0, totalDowntimeJustified = 0;
    
    filteredData.forEach(row => {
      totalProduced += row.quantityProduced || 0;
      totalCompliant += row.quantityCompliant || 0;
      totalDowntime += row.downtime || 0;
      totalDowntimeJustified += row.downtimeJustified || 0;
    });
    
    const tempsDisponibleTotal = (filteredData.length * 60) - 30;
    const tempsFonctionnement = tempsDisponibleTotal - (totalDowntime - totalDowntimeJustified);
    const cadenceTheorique = this.theoreticalRate || 60;
    const quantiteTheorique = cadenceTheorique * tempsFonctionnement;
    
    const trs = quantiteTheorique > 0 ? (totalCompliant / quantiteTheorique) * 100 : 0;
    const disponibilite = tempsDisponibleTotal > 0 ? (tempsFonctionnement / tempsDisponibleTotal) * 100 : 0;
    const trg = (trs * disponibilite) / 100;
    
    return {
      totalProduced, totalCompliant,
      totalDowntime, totalDowntimeJustified,
      trs: Math.min(trs, 100),
      trg: Math.min(trg, 100),
      disponibilite: Math.min(disponibilite, 100),
      tauxQualite: totalProduced > 0 ? (totalCompliant / totalProduced) * 100 : 0
    };
  }

'''
    
    # Insérer avant loadProductionData
    content = re.sub(
        r'(\n  async loadProductionData\(\) \{)',
        merge_data_code + r'\1',
        content,
        count=1
    )
    
    print("✅ Fonctions mergeData() et calculateAllMetrics() ajoutées")
    
    # Écrire le fichier modifié
    with open('public/static/app.js', 'w', encoding='utf-8') as f:
        f.write(content)
    
    print("✅ Fichier sauvegardé")
    print("📏 Nouvelle taille:", len(content), "caractères")

if __name__ == '__main__':
    apply_reconstruction()
