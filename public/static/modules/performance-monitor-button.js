/**
 * Performance Monitor Button
 * Bouton flottant pour afficher le dashboard de performance
 * 
 * @version 1.0.0
 */

export function addPerformanceMonitorButton() {
  // Vérifier si le bouton existe déjà
  if (document.getElementById('perf-monitor-btn')) {
    return;
  }
  
  const button = document.createElement('button');
  button.id = 'perf-monitor-btn';
  button.innerHTML = '📊';
  button.title = 'Performance Monitor';
  
  button.style.cssText = `
    position: fixed;
    bottom: 80px;
    right: 20px;
    width: 56px;
    height: 56px;
    border-radius: 50%;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    color: white;
    border: none;
    font-size: 24px;
    cursor: pointer;
    box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
    z-index: 9998;
    transition: all 0.3s ease;
    display: flex;
    align-items: center;
    justify-content: center;
  `;
  
  button.addEventListener('mouseenter', () => {
    button.style.transform = 'scale(1.1)';
    button.style.boxShadow = '0 6px 20px rgba(102, 126, 234, 0.6)';
  });
  
  button.addEventListener('mouseleave', () => {
    button.style.transform = 'scale(1)';
    button.style.boxShadow = '0 4px 12px rgba(102, 126, 234, 0.4)';
  });
  
  button.addEventListener('click', () => {
    // v4.0.101: Utiliser window.performanceMonitorAPI au lieu de window.performanceMonitor
    if (window.performanceMonitorAPI) {
      window.performanceMonitorAPI.show();
    } else {
      alert('⚠️ Performance Monitor non disponible');
    }
  });
  
  document.body.appendChild(button);
  
  console.log('📊 [PerformanceMonitorButton] Bouton ajouté');
}

// Auto-init
if (typeof window !== 'undefined') {
  // Attendre que le DOM soit prêt
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', addPerformanceMonitorButton);
  } else {
    addPerformanceMonitorButton();
  }
}
