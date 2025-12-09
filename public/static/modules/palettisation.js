/**
 * 📦 SYSTÈME PALETTISATION v9.5.40
 * Gestion des données de palettisation:
 * - Nombre de produits par carton
 * - Nombre de cartons par palette
 * - Numéro de palette de production (auto-incrémenté)
 * - Suivi des cartons produits par jour
 * - Calcul automatique du total par palette
 * - DÉTECTION SAISIE DIRECTE dans le tableau (améliorée)
 * - FIX: Correction du double comptage des cartons
 * - 🔥 v9.5.40: PERSISTANCE D1 - Les données survivent au rechargement
 * 
 * @version 1.6.0 (v9.5.40)
 * @date 2025-12-01
 */

console.log('%c📦 PALETTISATION v9.5.40 (persistance D1)', 'background: #8b5cf6; color: #fff; font-size: 16px; padding: 8px;');

// ====================================================================
// INITIALISATION
// ====================================================================

// État global de la palettisation
window.palettisationData = {
  numeroPaletteBase: 1,        // Numéro de palette de départ (configurable)
  numeroPaletteCurrent: 1,     // Numéro de palette actuel (auto-calculé)
  produitsParCarton: 24,
  cartonsParPalette: 48,
  cartonsInitialPalette: 0,    // Cartons déjà sur palette à la prise de poste
  cartonsProduitsJour: 0,      // Total cartons produits aujourd'hui (hors initial)
  dateProduction: '',          // Date de production actuelle
  historique: [],              // Historique des saisies [{heure, cartons, palette}]
  teamNumber: 1,               // Numéro d'équipe
  isLoadedFromD1: false        // Flag pour savoir si les données viennent de D1
};

// 🔥 v9.5.40: Flag pour éviter les doubles sauvegardes
let isSavingToD1 = false;

// 🔥 v9.5.40: Charger depuis D1 (prioritaire) puis localStorage (fallback)
async function loadPalettisationData() {
  const today = new Date().toISOString().split('T')[0];
  const teamNumber = window.palettisationData.teamNumber || 1;
  
  console.log(`📦 [PALETTISATION v9.5.40] Chargement depuis D1 pour ${today}...`);
  
  try {
    // 1. Essayer de charger depuis D1
    const response = await fetch(`/api/palettisation/${today}?team=${teamNumber}`);
    
    if (response.ok) {
      const result = await response.json();
      
      if (result.success && result.data) {
        const data = result.data;
        
        // Si données trouvées en D1 (pas défaut)
        if (!data.isDefault) {
          // 🔥 v9.9.4 FIX CRITIQUE: ORDRE DE PRIORITÉ CORRIGÉ
          // RÈGLE: LocalStorage TOUJOURS prioritaire pour les RÉGLAGES opérateur
          //        D1 prioritaire uniquement pour les COMPTEURS du jour
          
          // 1️⃣ D'ABORD: Charger les RÉGLAGES depuis localStorage (SACRÉ)
          const localSettings = localStorage.getItem('palettisationData');
          let localData = null;
          try {
            localData = localSettings ? JSON.parse(localSettings) : null;
          } catch (e) {
            console.warn('⚠️ Erreur parse localStorage:', e);
          }
          
          // 2️⃣ ENSUITE: Utiliser D1 pour les COMPTEURS uniquement
          window.palettisationData = {
            ...window.palettisationData,
            // RÉGLAGES: LocalStorage TOUJOURS prioritaire (saisie opérateur)
            numeroPaletteBase: localData?.numeroPaletteBase || data.numero_palette_base,
            produitsParCarton: localData?.produitsParCarton || data.produits_par_carton,
            cartonsParPalette: localData?.cartonsParPalette || data.cartons_par_palette,
            cartonsInitialPalette: localData?.cartonsInitialPalette || data.cartons_initial_palette,
            
            // COMPTEURS: D1 prioritaire (données synchronisées du jour)
            cartonsProduitsJour: data.cartons_produits_jour,
            dateProduction: data.production_date,
            teamNumber: data.team_number,
            isLoadedFromD1: true
          };
          
          console.log('✅ [PALETTISATION v9.9.4] Données chargées avec PRIORITÉ CORRECTE:');
          console.log('   → RÉGLAGES depuis localStorage (opérateur):', {
            numeroPaletteBase: window.palettisationData.numeroPaletteBase,
            produitsParCarton: window.palettisationData.produitsParCarton,
            cartonsParPalette: window.palettisationData.cartonsParPalette
          });
          console.log('   → COMPTEURS depuis D1 (synchronisés):', {
            cartonsProduitsJour: window.palettisationData.cartonsProduitsJour,
            dateProduction: window.palettisationData.dateProduction
          });
          
          // 🔥 v9.9.5 FIX CRITIQUE: NE JAMAIS recalculer automatiquement si localStorage a déjà la palette
          // La palette actuelle est une DONNÉE SAISIE par l'opérateur, pas un calcul automatique
          if (localData?.numeroPaletteCurrent) {
            // Utiliser la valeur localStorage (priorité opérateur)
            window.palettisationData.numeroPaletteCurrent = localData.numeroPaletteCurrent;
            console.log('   ✅ PALETTE depuis localStorage (opérateur):', localData.numeroPaletteCurrent);
          } else {
            // Fallback: recalculer UNIQUEMENT si pas dans localStorage
            const calc = calculateCurrentPalette();
            window.palettisationData.numeroPaletteCurrent = calc.numeroPaletteCurrent;
            console.log('   ⚠️ PALETTE recalculée (pas dans localStorage):', calc.numeroPaletteCurrent);
          }
          
          // 🔥 v9.9.7 FIX CRITIQUE: NE PAS écraser localStorage après chargement
          // localStorage contient les RÉGLAGES OPÉRATEUR qui doivent être PRÉSERVÉS
          // On ne sauvegarde localStorage QUE lors d'une action opérateur (savePalettisation)
          // ❌ SUPPRIMÉ: saveToLocalStorageOnly(); // Écrasait les réglages opérateur !
          
          updateButtonStatus();
          return;
        } else {
          // 🔥 v9.9.0 FIX CRITIQUE: Même si D1 retourne données par défaut, essayer localStorage
          // Il peut contenir des données saisies qui ne sont pas encore en D1
          console.log('⚠️ [PALETTISATION v9.9.4] D1 retourne default → Tentative fallback localStorage');
        }
      }
    }
    
    console.log('⚠️ [PALETTISATION v9.9.0] Pas de données D1 valides, fallback localStorage');
  } catch (e) {
    console.warn('⚠️ [PALETTISATION v9.9.0] Erreur D1, fallback localStorage:', e);
  }
  
  // 2. Fallback: localStorage (TOUJOURS tenté si D1 échoue ou retourne default)
  loadFromLocalStorageOnly();
}

// 🔥 v9.9.4 FIX CRITIQUE: JAMAIS modifier les réglages opérateur automatiquement
// Charger uniquement depuis localStorage (sans D1)
function loadFromLocalStorageOnly() {
  try {
    const saved = localStorage.getItem('palettisationData');
    if (saved) {
      const data = JSON.parse(saved);
      
      // 🔥 RÈGLE CRITIQUE: Les RÉGLAGES de l'opérateur sont SACRÉS
      // numeroPaletteBase, produitsParCarton, cartonsParPalette, cartonsInitialPalette
      // → NE JAMAIS les modifier automatiquement, QUEL QUE SOIT le scénario
      
      const today = new Date().toISOString().split('T')[0];
      
      // TOUJOURS charger les RÉGLAGES depuis localStorage (priorité absolue)
      window.palettisationData.numeroPaletteBase = data.numeroPaletteBase || window.palettisationData.numeroPaletteBase;
      window.palettisationData.produitsParCarton = data.produitsParCarton || window.palettisationData.produitsParCarton;
      window.palettisationData.cartonsParPalette = data.cartonsParPalette || window.palettisationData.cartonsParPalette;
      window.palettisationData.cartonsInitialPalette = data.cartonsInitialPalette || window.palettisationData.cartonsInitialPalette;
      
      console.log('✅ [PALETTISATION v9.9.4] RÉGLAGES opérateur chargés depuis localStorage (SACRÉ)');
      console.log('   → numeroPaletteBase:', window.palettisationData.numeroPaletteBase);
      console.log('   → produitsParCarton:', window.palettisationData.produitsParCarton);
      console.log('   → cartonsParPalette:', window.palettisationData.cartonsParPalette);
      console.log('   → cartonsInitialPalette:', window.palettisationData.cartonsInitialPalette);
      
      // Si les données localStorage sont pour AUJOURD'HUI, charger aussi les compteurs
      if (data.dateProduction === today) {
        window.palettisationData.dateProduction = today;
        window.palettisationData.cartonsProduitsJour = data.cartonsProduitsJour || 0;
        window.palettisationData.numeroPaletteCurrent = data.numeroPaletteCurrent || window.palettisationData.numeroPaletteBase;
        window.palettisationData.historique = data.historique || [];
        
        console.log('📦 [PALETTISATION v9.9.4] Données COMPTEURS pour AUJOURD\'HUI chargées:', {
          date: today,
          cartonsProduitsJour: window.palettisationData.cartonsProduitsJour,
          numeroPaletteCurrent: window.palettisationData.numeroPaletteCurrent
        });
      } else {
        // Date différente: Garder RÉGLAGES, mais NE PAS charger les compteurs d'hier
        // Attendre que D1 fournisse les compteurs d'aujourd'hui
        console.log(`📅 [PALETTISATION v9.9.4] localStorage date ${data.dateProduction} ≠ aujourd'hui ${today}`);
        console.log('   → RÉGLAGES conservés, COMPTEURS en attente de D1');
        
        window.palettisationData.dateProduction = today;
        // NE PAS toucher aux compteurs - laisser D1 décider
      }
    } else {
      // Pas de localStorage: initialiser uniquement la date
      window.palettisationData.dateProduction = new Date().toISOString().split('T')[0];
      console.log('📦 [PALETTISATION v9.9.4] Pas de localStorage, init date uniquement');
    }
  } catch (e) {
    console.warn('⚠️ [PALETTISATION] Erreur chargement localStorage:', e);
    window.palettisationData.dateProduction = new Date().toISOString().split('T')[0];
  }
}

// Sauvegarder uniquement dans localStorage (sans D1)
function saveToLocalStorageOnly() {
  try {
    localStorage.setItem('palettisationData', JSON.stringify(window.palettisationData));
  } catch (e) {
    console.warn('⚠️ [PALETTISATION] Erreur sauvegarde localStorage:', e);
  }
}

// 🔥 v9.5.40: Sauvegarder dans localStorage ET D1
async function savePalettisationData() {
  // Sauvegarder d'abord en localStorage (synchrone, rapide)
  saveToLocalStorageOnly();
  console.log('💾 [PALETTISATION] Données sauvegardées localStorage');
  
  // Puis sauvegarder en D1 (asynchrone)
  await saveToD1();
}

// 🔥 v9.5.40: Sauvegarder uniquement en D1
async function saveToD1() {
  if (isSavingToD1) {
    console.log('⏳ [PALETTISATION] Sauvegarde D1 déjà en cours, skip...');
    return;
  }
  
  isSavingToD1 = true;
  
  try {
    const payload = {
      production_date: window.palettisationData.dateProduction || new Date().toISOString().split('T')[0],
      team_number: window.palettisationData.teamNumber || 1,
      numero_palette_base: window.palettisationData.numeroPaletteBase || 1,
      produits_par_carton: window.palettisationData.produitsParCarton || 24,
      cartons_par_palette: window.palettisationData.cartonsParPalette || 48,
      cartons_initial_palette: window.palettisationData.cartonsInitialPalette || 0,
      cartons_produits_jour: window.palettisationData.cartonsProduitsJour || 0
    };
    
    console.log('☁️ [PALETTISATION] Sauvegarde D1...', payload);
    
    const response = await fetch('/api/palettisation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    
    if (response.ok) {
      const result = await response.json();
      console.log('✅ [PALETTISATION] Sauvegardé en D1:', result);
    } else {
      console.error('❌ [PALETTISATION] Erreur D1:', await response.text());
    }
  } catch (e) {
    console.error('❌ [PALETTISATION] Erreur sauvegarde D1:', e);
  } finally {
    isSavingToD1 = false;
  }
}

// Calculer le numéro de palette actuel basé sur les cartons produits
function calculateCurrentPalette() {
  const cartonsParPalette = window.palettisationData.cartonsParPalette || 48;
  const cartonsProduitsJour = window.palettisationData.cartonsProduitsJour || 0;
  const cartonsInitialPalette = window.palettisationData.cartonsInitialPalette || 0;
  const numeroPaletteBase = window.palettisationData.numeroPaletteBase || 1;
  
  // Total cartons = cartons initiaux (prise de poste) + cartons produits
  const totalCartons = cartonsInitialPalette + cartonsProduitsJour;
  
  // Nombre de palettes complètes
  const palettesCompletes = Math.floor(totalCartons / cartonsParPalette);
  const numeroPaletteCurrent = numeroPaletteBase + palettesCompletes;
  
  // Cartons sur la palette en cours
  const cartonsRestantsPalette = totalCartons % cartonsParPalette;
  
  return {
    numeroPaletteCurrent,
    palettesCompletes,
    cartonsRestantsPalette,
    cartonsManquantsPalette: cartonsParPalette - cartonsRestantsPalette,
    totalCartons,
    cartonsInitialPalette,
    cartonsProduitsJour
  };
}

// Mettre à jour les cartons produits et recalculer la palette
async function ajouterCartonsProduction(nbCartons, heure) {
  const cartonsParPalette = window.palettisationData.cartonsParPalette || 48;
  const ancienTotal = window.palettisationData.cartonsProduitsJour || 0;
  const anciennePalette = calculateCurrentPalette().numeroPaletteCurrent;
  
  // Ajouter les cartons
  window.palettisationData.cartonsProduitsJour = ancienTotal + nbCartons;
  
  // Calculer la nouvelle palette
  const nouveauCalc = calculateCurrentPalette();
  window.palettisationData.numeroPaletteCurrent = nouveauCalc.numeroPaletteCurrent;
  
  // Ajouter à l'historique local
  window.palettisationData.historique.push({
    heure: heure,
    cartons: nbCartons,
    totalCartons: window.palettisationData.cartonsProduitsJour,
    palette: nouveauCalc.numeroPaletteCurrent,
    timestamp: new Date().toISOString()
  });
  
  // Sauvegarder (localStorage + D1)
  await savePalettisationData();
  
  // 🔥 v9.5.40: Sauvegarder l'entrée historique en D1
  try {
    await fetch('/api/palettisation/historique', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        production_date: window.palettisationData.dateProduction,
        team_number: window.palettisationData.teamNumber || 1,
        heure: heure,
        cartons_ajoutes: nbCartons,
        cartons_total: window.palettisationData.cartonsProduitsJour,
        numero_palette: nouveauCalc.numeroPaletteCurrent
      })
    });
    console.log('☁️ [PALETTISATION] Historique sauvegardé en D1');
  } catch (e) {
    console.warn('⚠️ [PALETTISATION] Erreur sauvegarde historique D1:', e);
  }
  
  // Mettre à jour l'affichage du bouton
  updateButtonStatus();
  
  // Vérifier si on a changé de palette
  const changementPalette = nouveauCalc.numeroPaletteCurrent > anciennePalette;
  
  console.log(`📦 [PALETTISATION] +${nbCartons} cartons → Total: ${window.palettisationData.cartonsProduitsJour}`);
  console.log(`📦 [PALETTISATION] Palette actuelle: ${nouveauCalc.numeroPaletteCurrent} (${nouveauCalc.cartonsRestantsPalette}/${cartonsParPalette} cartons)`);
  
  return {
    ancienTotal,
    nouveauTotal: window.palettisationData.cartonsProduitsJour,
    anciennePalette,
    nouvellePalette: nouveauCalc.numeroPaletteCurrent,
    changementPalette,
    cartonsRestantsPalette: nouveauCalc.cartonsRestantsPalette,
    cartonsManquantsPalette: nouveauCalc.cartonsManquantsPalette
  };
}

// Calculer le total depuis les champs de saisie (temps réel)
function calculateTotalFromInputs() {
  const produitsInput = document.getElementById('palettisationProduits');
  const cartonsInput = document.getElementById('palettisationCartons');
  
  const produits = parseInt(produitsInput?.value) || 24;
  const cartons = parseInt(cartonsInput?.value) || 48;
  
  return produits * cartons;
}

// Calculer le total depuis les données sauvegardées
function calculateTotal() {
  return window.palettisationData.produitsParCarton * window.palettisationData.cartonsParPalette;
}

// Mettre à jour l'affichage du total en temps réel
function updateTotalDisplay() {
  const totalEl = document.getElementById('palettisationTotal');
  const formulaEl = document.getElementById('palettisationFormula');
  
  const produitsInput = document.getElementById('palettisationProduits');
  const cartonsInput = document.getElementById('palettisationCartons');
  
  const produits = parseInt(produitsInput?.value) || 24;
  const cartons = parseInt(cartonsInput?.value) || 48;
  const total = produits * cartons;
  
  if (totalEl) {
    totalEl.textContent = total.toLocaleString('fr-FR');
    // Animation de mise à jour
    totalEl.classList.add('scale-110');
    setTimeout(() => totalEl.classList.remove('scale-110'), 150);
  }
  
  if (formulaEl) {
    formulaEl.textContent = `${produits} × ${cartons} =`;
  }
  
  console.log(`📊 [PALETTISATION] Calcul temps réel: ${produits} × ${cartons} = ${total}`);
}

// Mettre à jour le statut du bouton avec le numéro de palette actuel
function updateButtonStatus() {
  const statusEl = document.getElementById('palettisationStatus');
  if (statusEl) {
    const calc = calculateCurrentPalette();
    const cartonsParPalette = window.palettisationData.cartonsParPalette || 48;
    
    // Afficher: "PAL-3 (25/48)" = Palette 3, 25 cartons sur 48
    const paletteNum = calc.numeroPaletteCurrent;
    const cartonsActuels = calc.cartonsRestantsPalette;
    
    statusEl.innerHTML = `<span class="font-bold">PAL-${paletteNum}</span> <span class="text-xs opacity-80">(${cartonsActuels}/${cartonsParPalette})</span>`;
    statusEl.classList.remove('text-white/70');
    statusEl.classList.add('text-white');
    
    console.log(`📦 [PALETTISATION] Bouton mis à jour: PAL-${paletteNum} (${cartonsActuels}/${cartonsParPalette})`);
  }
}

// ====================================================================
// GESTION DE LA MODALE
// ====================================================================

function openPalettisationModal() {
  const modal = document.getElementById('palettisationModal');
  if (!modal) {
    console.error('❌ [PALETTISATION] Modal non trouvé');
    return;
  }
  
  // Charger les données actuelles dans les champs
  const initialInput = document.getElementById('palettisationInitial');
  const numeroInput = document.getElementById('palettisationNumero');
  const produitsInput = document.getElementById('palettisationProduits');
  const cartonsInput = document.getElementById('palettisationCartons');
  
  if (initialInput) initialInput.value = window.palettisationData.cartonsInitialPalette || 0;
  if (numeroInput) numeroInput.value = window.palettisationData.numeroPaletteBase || 1;
  if (produitsInput) produitsInput.value = window.palettisationData.produitsParCarton || 24;
  if (cartonsInput) cartonsInput.value = window.palettisationData.cartonsParPalette || 48;
  
  updateTotalDisplay();
  updatePaletteInfoDisplay();
  
  modal.classList.remove('hidden');
  console.log('📦 [PALETTISATION] Modal ouvert');
}

// Afficher les infos de progression des palettes dans la modale
function updatePaletteInfoDisplay() {
  const infoEl = document.getElementById('palettisationInfo');
  if (!infoEl) return;
  
  const calc = calculateCurrentPalette();
  const cartonsParPalette = window.palettisationData.cartonsParPalette || 48;
  
  infoEl.innerHTML = `
    <div class="text-sm space-y-1">
      <div class="flex justify-between">
        <span class="text-gray-600">Cartons initiaux (prise de poste):</span>
        <span class="font-bold text-amber-600">${calc.cartonsInitialPalette}</span>
      </div>
      <div class="flex justify-between">
        <span class="text-gray-600">Cartons produits aujourd'hui:</span>
        <span class="font-bold text-blue-600">${calc.cartonsProduitsJour}</span>
      </div>
      <div class="flex justify-between border-t border-gray-200 pt-1 mt-1">
        <span class="text-gray-600 font-medium">Total cartons:</span>
        <span class="font-bold text-purple-700">${calc.totalCartons}</span>
      </div>
      <div class="flex justify-between">
        <span class="text-gray-600">Palettes complètes:</span>
        <span class="font-bold text-green-600">${calc.palettesCompletes}</span>
      </div>
      <div class="flex justify-between">
        <span class="text-gray-600">Palette en cours:</span>
        <span class="font-bold text-purple-700">PAL-${calc.numeroPaletteCurrent}</span>
      </div>
      <div class="flex justify-between">
        <span class="text-gray-600">Cartons sur palette en cours:</span>
        <span class="font-bold">${calc.cartonsRestantsPalette} / ${cartonsParPalette}</span>
      </div>
    </div>
    <div class="mt-2 bg-gray-200 rounded-full h-3 overflow-hidden">
      <div class="bg-gradient-to-r from-purple-500 to-violet-600 h-full transition-all duration-300" 
           style="width: ${(calc.cartonsRestantsPalette / cartonsParPalette) * 100}%"></div>
    </div>
  `;
}

function closePalettisationModal() {
  const modal = document.getElementById('palettisationModal');
  if (modal) {
    modal.classList.add('hidden');
    console.log('📦 [PALETTISATION] Modal fermé');
  }
}

async function savePalettisation() {
  const initialInput = document.getElementById('palettisationInitial');
  const numeroInput = document.getElementById('palettisationNumero');
  const produitsInput = document.getElementById('palettisationProduits');
  const cartonsInput = document.getElementById('palettisationCartons');
  
  // Récupérer les valeurs
  const cartonsInitialPalette = parseInt(initialInput?.value) || 0;
  const numeroPaletteBase = parseInt(numeroInput?.value) || 1;
  const produitsParCarton = parseInt(produitsInput?.value) || 24;
  const cartonsParPalette = parseInt(cartonsInput?.value) || 48;
  
  // Calculer le total par palette
  const totalParPalette = produitsParCarton * cartonsParPalette;
  
  // Sauvegarder les données (préserver les compteurs existants)
  window.palettisationData.cartonsInitialPalette = cartonsInitialPalette;
  window.palettisationData.numeroPaletteBase = numeroPaletteBase;
  window.palettisationData.produitsParCarton = produitsParCarton;
  window.palettisationData.cartonsParPalette = cartonsParPalette;
  window.palettisationData.dateProduction = window.palettisationData.dateProduction || new Date().toISOString().split('T')[0];
  
  // Recalculer la palette actuelle
  const calc = calculateCurrentPalette();
  window.palettisationData.numeroPaletteCurrent = calc.numeroPaletteCurrent;
  
  // 🔥 v9.5.40: Sauvegarder en localStorage ET D1
  await savePalettisationData();
  updateButtonStatus();
  closePalettisationModal();
  
  // Notification de succès avec détails
  alert(`✅ CONFIGURATION PALETTISATION ENREGISTRÉE\n\n` +
        `📦 Cartons déjà sur palette: ${cartonsInitialPalette}\n` +
        `📋 Numéro palette de départ: PAL-${numeroPaletteBase}\n` +
        `📦 Produits par carton: ${produitsParCarton}\n` +
        `📦 Cartons par palette: ${cartonsParPalette}\n` +
        `━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
        `🎯 TOTAL PAR PALETTE: ${totalParPalette.toLocaleString('fr-FR')} produits\n\n` +
        `📊 Palette actuelle: PAL-${calc.numeroPaletteCurrent}\n` +
        `📦 Cartons sur palette: ${calc.cartonsRestantsPalette}/${cartonsParPalette}\n\n` +
        `☁️ Données synchronisées avec le serveur`);
  
  console.log('✅ [PALETTISATION v9.5.40] Configuration enregistrée et synchronisée D1:', window.palettisationData);
}

async function resetPalettisation() {
  if (!confirm('⚠️ Réinitialiser toutes les données de palettisation?\n\nCette action remettra les compteurs à zéro.')) {
    return;
  }
  
  const initialInput = document.getElementById('palettisationInitial');
  const numeroInput = document.getElementById('palettisationNumero');
  const produitsInput = document.getElementById('palettisationProduits');
  const cartonsInput = document.getElementById('palettisationCartons');
  
  if (initialInput) initialInput.value = 0;
  if (numeroInput) numeroInput.value = 1;
  if (produitsInput) produitsInput.value = 24;
  if (cartonsInput) cartonsInput.value = 48;
  
  window.palettisationData = {
    numeroPaletteBase: 1,
    numeroPaletteCurrent: 1,
    produitsParCarton: 24,
    cartonsParPalette: 48,
    cartonsInitialPalette: 0,
    cartonsProduitsJour: 0,
    dateProduction: new Date().toISOString().split('T')[0],
    teamNumber: window.palettisationData.teamNumber || 1,
    historique: [],
    isLoadedFromD1: false
  };
  
  // 🔥 v9.5.40: Sauvegarder en localStorage ET D1
  await savePalettisationData();
  
  updateTotalDisplay();
  updatePaletteInfoDisplay();
  updateButtonStatus();
  console.log('🔄 [PALETTISATION] Données réinitialisées et synchronisées D1');
}

// ====================================================================
// EVENT LISTENERS
// ====================================================================

function initPalettisationListeners() {
  console.log('📦 [PALETTISATION] Initialisation des listeners...');
  
  // Bouton ouvrir modal
  const openBtn = document.getElementById('palettisationBtn');
  if (openBtn) {
    openBtn.addEventListener('click', openPalettisationModal);
    console.log('✅ [PALETTISATION] Bouton principal attaché');
  }
  
  // Bouton fermer modal
  const closeBtn = document.getElementById('closePalettisationModal');
  if (closeBtn) {
    closeBtn.addEventListener('click', closePalettisationModal);
  }
  
  // Clic en dehors pour fermer
  const modal = document.getElementById('palettisationModal');
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        closePalettisationModal();
      }
    });
  }
  
  // Bouton sauvegarder
  const saveBtn = document.getElementById('savePalettisation');
  if (saveBtn) {
    saveBtn.addEventListener('click', savePalettisation);
  }
  
  // Bouton réinitialiser
  const resetBtn = document.getElementById('resetPalettisation');
  if (resetBtn) {
    resetBtn.addEventListener('click', resetPalettisation);
  }
  
  // Boutons +/- pour cartons initiaux (prise de poste)
  const initialMoins = document.getElementById('palettisationInitialMoins');
  const initialPlus = document.getElementById('palettisationInitialPlus');
  const initialInput = document.getElementById('palettisationInitial');
  
  if (initialMoins && initialInput) {
    initialMoins.addEventListener('click', () => {
      const val = parseInt(initialInput.value) || 0;
      if (val > 0) {
        initialInput.value = val - 1;
        updatePaletteInfoDisplay();
      }
    });
  }
  
  if (initialPlus && initialInput) {
    initialPlus.addEventListener('click', () => {
      const val = parseInt(initialInput.value) || 0;
      const max = parseInt(document.getElementById('palettisationCartons')?.value) || 48;
      if (val < max - 1) {
        initialInput.value = val + 1;
        updatePaletteInfoDisplay();
      }
    });
  }
  
  if (initialInput) {
    initialInput.addEventListener('input', updatePaletteInfoDisplay);
  }
  
  // Boutons +/- pour produits par carton
  const produitsMoins = document.getElementById('palettisationProduitsMoins');
  const produitsPlus = document.getElementById('palettisationProduitsPlus');
  const produitsInput = document.getElementById('palettisationProduits');
  
  if (produitsMoins && produitsInput) {
    produitsMoins.addEventListener('click', () => {
      const val = parseInt(produitsInput.value) || 0;
      if (val > 1) {
        produitsInput.value = val - 1;
        updateTotalDisplay();
      }
    });
  }
  
  if (produitsPlus && produitsInput) {
    produitsPlus.addEventListener('click', () => {
      const val = parseInt(produitsInput.value) || 0;
      produitsInput.value = val + 1;
      updateTotalDisplay();
    });
  }
  
  if (produitsInput) {
    produitsInput.addEventListener('input', updateTotalDisplay);
  }
  
  // Boutons +/- pour cartons par palette
  const cartonsMoins = document.getElementById('palettisationCartonsMoins');
  const cartonsPlus = document.getElementById('palettisationCartonsPlus');
  const cartonsInput = document.getElementById('palettisationCartons');
  
  if (cartonsMoins && cartonsInput) {
    cartonsMoins.addEventListener('click', () => {
      const val = parseInt(cartonsInput.value) || 0;
      if (val > 1) {
        cartonsInput.value = val - 1;
        updateTotalDisplay();
      }
    });
  }
  
  if (cartonsPlus && cartonsInput) {
    cartonsPlus.addEventListener('click', () => {
      const val = parseInt(cartonsInput.value) || 0;
      cartonsInput.value = val + 1;
      updateTotalDisplay();
    });
  }
  
  if (cartonsInput) {
    cartonsInput.addEventListener('input', updateTotalDisplay);
  }
  
  console.log('✅ [PALETTISATION] Listeners initialisés');
}

// ====================================================================
// MODAL SAISIE CARTONS PRODUITS
// ====================================================================

function openCartonsModal() {
  const modal = document.getElementById('cartonsModal');
  if (!modal) {
    console.error('❌ [PALETTISATION] Modal cartons non trouvé');
    return;
  }
  
  // Charger les infos de palettisation
  const infoProduits = document.getElementById('cartonsInfoProduits');
  const infoCartons = document.getElementById('cartonsInfoCartons');
  const infoPalette = document.getElementById('cartonsInfoPalette');
  const infoProgress = document.getElementById('cartonsInfoProgress');
  const progressBar = document.getElementById('cartonsProgressBar');
  const cartonsInput = document.getElementById('cartonsProduitsInput');
  
  const cartonsParPalette = window.palettisationData.cartonsParPalette || 48;
  const calc = calculateCurrentPalette();
  
  if (infoProduits) infoProduits.textContent = window.palettisationData.produitsParCarton || 24;
  if (infoCartons) infoCartons.textContent = cartonsParPalette;
  if (infoPalette) infoPalette.textContent = `PAL-${calc.numeroPaletteCurrent}`;
  if (infoProgress) infoProgress.textContent = `${calc.cartonsRestantsPalette}/${cartonsParPalette}`;
  if (progressBar) progressBar.style.width = `${(calc.cartonsRestantsPalette / cartonsParPalette) * 100}%`;
  if (cartonsInput) cartonsInput.value = 0;
  
  updateQteProduiteDisplay();
  modal.classList.remove('hidden');
  
  // Focus sur le champ de saisie
  setTimeout(() => cartonsInput?.focus(), 100);
  
  console.log('📦 [PALETTISATION] Modal cartons ouvert - Palette actuelle: PAL-' + calc.numeroPaletteCurrent);
}

function closeCartonsModal() {
  const modal = document.getElementById('cartonsModal');
  if (modal) {
    modal.classList.add('hidden');
    console.log('📦 [PALETTISATION] Modal cartons fermé');
  }
}

function updateQteProduiteDisplay() {
  const cartonsInput = document.getElementById('cartonsProduitsInput');
  const qteProduiteEl = document.getElementById('qteProduite');
  const formulaEl = document.getElementById('cartonsFormula');
  
  const nbCartons = parseInt(cartonsInput?.value) || 0;
  const produitsParCarton = window.palettisationData.produitsParCarton || 24;
  const qteProduite = nbCartons * produitsParCarton;
  
  if (qteProduiteEl) {
    qteProduiteEl.textContent = qteProduite.toLocaleString('fr-FR');
    // Animation
    qteProduiteEl.classList.add('scale-110');
    setTimeout(() => qteProduiteEl.classList.remove('scale-110'), 150);
  }
  
  if (formulaEl) {
    formulaEl.textContent = `${nbCartons} cartons × ${produitsParCarton} produits =`;
  }
  
  console.log(`📊 [PALETTISATION] Calcul: ${nbCartons} × ${produitsParCarton} = ${qteProduite}`);
}

function applyCartonsToHour() {
  const cartonsInput = document.getElementById('cartonsProduitsInput');
  const nbCartons = parseInt(cartonsInput?.value) || 0;
  const produitsParCarton = window.palettisationData.produitsParCarton || 24;
  const qteProduite = nbCartons * produitsParCarton;
  
  if (nbCartons <= 0) {
    alert('⚠️ Veuillez saisir un nombre de cartons supérieur à 0');
    return;
  }
  
  // Détecter l'heure actuelle
  const now = new Date();
  const currentHour = now.getHours();
  
  console.log(`🕐 [PALETTISATION] Heure actuelle détectée: ${currentHour}h`);
  console.log(`🕐 [PALETTISATION] Date/heure complète: ${now.toLocaleString('fr-FR')}`);
  
  // Chercher la ligne correspondante dans le tableau de production
  const rows = document.querySelectorAll('#productionTableBody tr');
  let targetRow = null;
  let targetHourText = '';
  
  console.log(`📋 [PALETTISATION] Nombre de lignes dans le tableau: ${rows.length}`);
  
  // Parcourir toutes les lignes pour trouver celle qui correspond à l'heure actuelle
  rows.forEach((row, index) => {
    const hourCell = row.querySelector('td:first-child');
    if (hourCell) {
      const hourText = hourCell.textContent.trim();
      console.log(`  Ligne ${index}: "${hourText}"`);
      
      // Format "05h-06h" - extraire l'heure de début et fin
      const match = hourText.match(/(\d{1,2})h-(\d{1,2})h/);
      if (match) {
        const startHour = parseInt(match[1]);
        const endHour = parseInt(match[2]);
        
        // L'heure actuelle doit être >= heure début ET < heure fin
        if (currentHour >= startHour && currentHour < endHour) {
          targetRow = row;
          targetHourText = hourText;
          console.log(`✅ [PALETTISATION] MATCH! Ligne trouvée: ${hourText} (${startHour}h-${endHour}h contient ${currentHour}h)`);
        }
      }
    }
  });
  
  // Fallback: si pas trouvé, chercher l'heure de début exacte
  if (!targetRow) {
    console.log(`⚠️ [PALETTISATION] Pas de match exact, recherche fallback...`);
    rows.forEach((row, index) => {
      const hourCell = row.querySelector('td:first-child');
      if (hourCell) {
        const hourText = hourCell.textContent.trim();
        const match = hourText.match(/^(\d{1,2})h/);
        if (match) {
          const rowHour = parseInt(match[1]);
          if (rowHour === currentHour) {
            targetRow = row;
            targetHourText = hourText;
            console.log(`✅ [PALETTISATION] Fallback MATCH! Ligne: ${hourText}`);
          }
        }
      }
    });
  }
  
  if (!targetRow) {
    alert(`❌ ERREUR\n\nImpossible de trouver la ligne pour l'heure actuelle (${currentHour}h).\n\nHeure système: ${now.toLocaleTimeString('fr-FR')}\n\nVérifiez que le tableau de production est affiché et contient l'heure ${currentHour}h.`);
    return;
  }
  
  // Trouver le champ de quantité produite dans cette ligne
  // Utiliser data-field="quantity_produced" comme dans app.js
  let qteInput = targetRow.querySelector('[data-field="quantity_produced"]');
  
  // Fallback: chercher dans la 3ème cellule (index 2) qui contient "Qté Produite"
  if (!qteInput) {
    const cells = targetRow.querySelectorAll('td');
    if (cells.length >= 3) {
      qteInput = cells[2].querySelector('input');
    }
  }
  
  // Autre fallback: chercher n'importe quel input dans les premières cellules
  if (!qteInput) {
    qteInput = targetRow.querySelector('td:nth-child(3) input');
  }
  
  if (!qteInput) {
    console.error('❌ [PALETTISATION] Structure de la ligne:', targetRow.innerHTML);
    alert(`❌ ERREUR\n\nChamp de quantité non trouvé pour l'heure ${targetHourText}\n\nVérifiez la structure du tableau.`);
    return;
  }
  
  console.log(`✅ [PALETTISATION] Input trouvé:`, qteInput);
  
  // Mettre à jour la valeur dans le tableau
  const oldValue = qteInput.value;
  qteInput.value = qteProduite;
  
  // Stocker la valeur précédente pour le système de sauvegarde
  qteInput.dataset.previousValue = oldValue;
  
  // ============================================
  // FIX v9.5.20: Marquer l'input AVANT de déclencher les événements
  // pour éviter le double comptage par mettreAJourDepuisSaisieDirecte
  // ============================================
  qteInput.dataset.fromPalettisation = 'true';
  qteInput.dataset.palettisationPrevValue = qteProduite.toString();
  
  // Déclencher les événements pour mettre à jour les calculs et sauvegarder
  qteInput.dispatchEvent(new Event('input', { bubbles: true }));
  qteInput.dispatchEvent(new Event('change', { bubbles: true }));
  qteInput.dispatchEvent(new Event('blur', { bubbles: true }));
  
  // Focus puis blur pour déclencher la sauvegarde
  qteInput.focus();
  setTimeout(() => {
    qteInput.blur();
    // Reset le flag après un délai pour permettre les modifications futures
    setTimeout(() => {
      qteInput.dataset.fromPalettisation = 'false';
    }, 200);
  }, 100);
  
  // ============================================
  // MISE À JOUR DU COMPTEUR DE PALETTES
  // ============================================
  const resultatPalette = ajouterCartonsProduction(nbCartons, targetHourText);
  
  // Highlight visuel de la ligne mise à jour
  targetRow.classList.add('bg-green-100');
  qteInput.classList.add('ring-4', 'ring-green-500', 'bg-green-200');
  qteInput.style.backgroundColor = '#bbf7d0';
  
  setTimeout(() => {
    targetRow.classList.remove('bg-green-100');
    qteInput.classList.remove('ring-4', 'ring-green-500', 'bg-green-200');
    qteInput.style.backgroundColor = '';
  }, 3000);
  
  // Scroll vers la ligne modifiée
  targetRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
  
  console.log(`✅ [PALETTISATION] Quantité ${qteProduite} appliquée à ${targetHourText} (ancien: ${oldValue})`)
  
  closeCartonsModal();
  
  // Message différent si on change de palette
  let message = `✅ QUANTITÉ ENREGISTRÉE\n\n` +
        `🕐 Heure: ${targetHourText}\n` +
        `━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
        `📦 ${nbCartons} cartons × ${produitsParCarton} produits\n` +
        `🎯 ${qteProduite.toLocaleString('fr-FR')} unités\n` +
        `━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
  
  if (resultatPalette.changementPalette) {
    message += `\n🎉 NOUVELLE PALETTE!\n` +
               `📦 Palette PAL-${resultatPalette.anciennePalette} COMPLÈTE\n` +
               `📦 Début palette PAL-${resultatPalette.nouvellePalette}\n`;
  }
  
  const cartonsParPalette = window.palettisationData.cartonsParPalette || 48;
  message += `\n📊 SUIVI JOURNÉE:\n` +
             `📦 Total cartons: ${resultatPalette.nouveauTotal}\n` +
             `📦 Palette en cours: PAL-${resultatPalette.nouvellePalette}\n` +
             `📦 Cartons sur palette: ${resultatPalette.cartonsRestantsPalette}/${cartonsParPalette}\n` +
             `📦 Reste à compléter: ${resultatPalette.cartonsManquantsPalette} cartons`;
  
  alert(message);
  
  console.log(`✅ [PALETTISATION] ${qteProduite} unités enregistrées pour ${targetHourText}`);
}

function initCartonsListeners() {
  console.log('📦 [PALETTISATION] Initialisation listeners cartons...');
  
  // Bouton + pour ouvrir modal cartons
  const addBtn = document.getElementById('addCartonsBtn');
  if (addBtn) {
    addBtn.addEventListener('click', (e) => {
      e.stopPropagation(); // Empêcher d'ouvrir le modal palettisation
      openCartonsModal();
    });
    console.log('✅ [PALETTISATION] Bouton + cartons attaché');
  }
  
  // Boutons fermer
  const closeBtn = document.getElementById('closeCartonsModal');
  const closeBtnFooter = document.getElementById('closeCartonsModalBtn');
  if (closeBtn) closeBtn.addEventListener('click', closeCartonsModal);
  if (closeBtnFooter) closeBtnFooter.addEventListener('click', closeCartonsModal);
  
  // Clic en dehors
  const modal = document.getElementById('cartonsModal');
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeCartonsModal();
    });
  }
  
  // Boutons +/-
  const cartonsMoins = document.getElementById('cartonsMoins');
  const cartonsPlus = document.getElementById('cartonsPlus');
  const cartonsInput = document.getElementById('cartonsProduitsInput');
  
  if (cartonsMoins && cartonsInput) {
    cartonsMoins.addEventListener('click', () => {
      const val = parseInt(cartonsInput.value) || 0;
      if (val > 0) {
        cartonsInput.value = val - 1;
        updateQteProduiteDisplay();
      }
    });
  }
  
  if (cartonsPlus && cartonsInput) {
    cartonsPlus.addEventListener('click', () => {
      const val = parseInt(cartonsInput.value) || 0;
      cartonsInput.value = val + 1;
      updateQteProduiteDisplay();
    });
  }
  
  if (cartonsInput) {
    cartonsInput.addEventListener('input', updateQteProduiteDisplay);
  }
  
  // Bouton appliquer
  const applyBtn = document.getElementById('applyCartonsBtn');
  if (applyBtn) {
    applyBtn.addEventListener('click', applyCartonsToHour);
  }
  
  console.log('✅ [PALETTISATION] Listeners cartons initialisés');
}

// ====================================================================
// EXPORT & INITIALISATION
// ====================================================================
// DETECTION SAISIE DIRECTE DANS LE TABLEAU
// ====================================================================

// Convertir une quantité produite en nombre de cartons
function quantiteVersCartons(quantite) {
  const produitsParCarton = window.palettisationData.produitsParCarton || 24;
  return Math.floor(quantite / produitsParCarton);
}

// Recalculer le total des cartons depuis le tableau de production
function recalculerCartonsDepuisTableau() {
  const rows = document.querySelectorAll('#productionTableBody tr');
  let totalQuantite = 0;
  
  rows.forEach(row => {
    // Chercher le champ quantité produite
    let qteInput = row.querySelector('[data-field="quantity_produced"]');
    if (!qteInput) {
      const cells = row.querySelectorAll('td');
      if (cells.length >= 3) {
        qteInput = cells[2].querySelector('input');
      }
    }
    
    if (qteInput) {
      const val = parseInt(qteInput.value) || 0;
      totalQuantite += val;
    }
  });
  
  // Convertir en cartons
  const produitsParCarton = window.palettisationData.produitsParCarton || 24;
  const cartonsCalcules = Math.floor(totalQuantite / produitsParCarton);
  
  console.log(`📊 [PALETTISATION] Recalcul depuis tableau: ${totalQuantite} produits = ${cartonsCalcules} cartons`);
  
  return { totalQuantite, cartonsCalcules };
}

// Mettre à jour le système de palettisation depuis une saisie directe
function mettreAJourDepuisSaisieDirecte(input, nouvelleValeur, ancienneValeur) {
  const produitsParCarton = window.palettisationData.produitsParCarton || 24;
  const cartonsParPalette = window.palettisationData.cartonsParPalette || 48;
  
  // Calculer la différence en cartons
  const nouveauxCartons = Math.floor(nouvelleValeur / produitsParCarton);
  const anciensCartons = Math.floor(ancienneValeur / produitsParCarton);
  const differenceCartons = nouveauxCartons - anciensCartons;
  
  // Récupérer l'heure de la ligne
  const row = input.closest('tr');
  const hourCell = row?.querySelector('td:first-child');
  const heureText = hourCell?.textContent?.trim() || 'Heure inconnue';
  
  console.log(`📦 [PALETTISATION v9.5.20] Saisie directe: ${ancienneValeur} → ${nouvelleValeur} produits`);
  console.log(`📦 [PALETTISATION v9.5.20] Équivalent cartons: ${anciensCartons} → ${nouveauxCartons} (diff: ${differenceCartons > 0 ? '+' : ''}${differenceCartons})`);
  
  // Ignorer si pas de différence
  if (differenceCartons === 0) {
    console.log(`📦 [PALETTISATION] Pas de changement en cartons, ignoré`);
    return;
  }
  
  // Sauvegarder l'état précédent pour détecter changement de palette
  const ancienTotal = window.palettisationData.cartonsProduitsJour || 0;
  const anciennePalette = calculateCurrentPalette().numeroPaletteCurrent;
  
  // Mettre à jour le compteur
  window.palettisationData.cartonsProduitsJour = Math.max(0, ancienTotal + differenceCartons);
  
  // 🔥 v9.9.6 FIX: NE JAMAIS recalculer automatiquement la palette actuelle
  // La palette actuelle est une SAISIE OPÉRATEUR, pas un calcul automatique
  const calc = calculateCurrentPalette();
  // Ne pas écraser numeroPaletteCurrent (déjà défini par l'opérateur)
  
  // Détecter changement de palette
  const changementPalette = calc.numeroPaletteCurrent !== anciennePalette;
  
  // Ajouter à l'historique
  window.palettisationData.historique.push({
    heure: heureText,
    cartons: differenceCartons,
    produits: nouvelleValeur - ancienneValeur,
    totalCartons: calc.totalCartons,
    palette: calc.numeroPaletteCurrent,
    source: 'saisie_directe',
    changementPalette: changementPalette,
    timestamp: new Date().toISOString()
  });
  
  // Sauvegarder
  savePalettisationData();
  updateButtonStatus();
  
  // 🎨 Feedback visuel sur le bouton palettisation
  const palettisationBtn = document.getElementById('palettisationBtn');
  if (palettisationBtn) {
    palettisationBtn.classList.add('ring-4', 'ring-green-400', 'scale-105');
    setTimeout(() => {
      palettisationBtn.classList.remove('ring-4', 'ring-green-400', 'scale-105');
    }, 1500);
  }
  
  console.log(`✅ [PALETTISATION v9.5.20] Mis à jour depuis saisie directe:`);
  console.log(`   📦 Cartons: ${ancienTotal} → ${window.palettisationData.cartonsProduitsJour}`);
  console.log(`   📦 Palette: PAL-${calc.numeroPaletteCurrent} (${calc.cartonsRestantsPalette}/${cartonsParPalette})`);
  
  // 🔔 Notification si changement de palette
  if (changementPalette) {
    console.log(`🎉 [PALETTISATION] NOUVELLE PALETTE! PAL-${anciennePalette} → PAL-${calc.numeroPaletteCurrent}`);
    
    // Animation spéciale pour changement de palette
    if (palettisationBtn) {
      palettisationBtn.classList.add('animate-pulse', 'ring-4', 'ring-yellow-400');
      setTimeout(() => {
        palettisationBtn.classList.remove('animate-pulse', 'ring-4', 'ring-yellow-400');
      }, 3000);
    }
    
    // Notification toast si fonction disponible
    if (typeof window.showNotification === 'function') {
      window.showNotification(`🎉 PALETTE COMPLÈTE!\nPAL-${anciennePalette} terminée\nDébut PAL-${calc.numeroPaletteCurrent}`, 'success');
    }
  }
}

// Écouter les changements dans le tableau de production
function initTableauListeners() {
  console.log('📦 [PALETTISATION v9.5.20] Initialisation écoute tableau de production...');
  
  // Observer les changements dans le tableau
  const tableBody = document.getElementById('productionTableBody');
  if (!tableBody) {
    console.warn('⚠️ [PALETTISATION] Tableau de production non trouvé, retry dans 2s...');
    setTimeout(initTableauListeners, 2000);
    return;
  }
  
  // Fonction pour vérifier si c'est un input de quantité produite
  function isQuantityProducedInput(input) {
    if (!input || input.tagName !== 'INPUT') return false;
    
    // Méthode 1: data-field explicite
    if (input.dataset.field === 'quantity_produced') return true;
    
    // Méthode 2: position dans la 3ème colonne (Qté Produite)
    const td = input.closest('td');
    if (td && td.cellIndex === 2) return true;
    
    // Méthode 3: label ou placeholder contenant "produit"
    const placeholder = (input.placeholder || '').toLowerCase();
    const name = (input.name || '').toLowerCase();
    if (placeholder.includes('produit') || name.includes('produit') || name.includes('produced')) return true;
    
    return false;
  }
  
  // Gestionnaire pour les changements de valeur
  function handleQuantityChange(e) {
    const input = e.target;
    
    // Vérifier si c'est un input de quantité produite
    if (!isQuantityProducedInput(input)) return;
    
    const nouvelleValeur = parseInt(input.value) || 0;
    const ancienneValeur = parseInt(input.dataset.palettisationPrevValue) || 0;
    
    // Ne pas traiter si c'est une mise à jour depuis notre système
    if (input.dataset.fromPalettisation === 'true') {
      input.dataset.fromPalettisation = 'false';
      input.dataset.palettisationPrevValue = nouvelleValeur;
      console.log(`📦 [PALETTISATION] Ignoré - mise à jour interne`);
      return;
    }
    
    if (nouvelleValeur !== ancienneValeur && ancienneValeur !== undefined) {
      console.log(`📦 [PALETTISATION v9.5.20] Saisie directe détectée: ${ancienneValeur} → ${nouvelleValeur}`);
      mettreAJourDepuisSaisieDirecte(input, nouvelleValeur, ancienneValeur);
      input.dataset.palettisationPrevValue = nouvelleValeur;
    } else {
      // Initialiser la valeur précédente si pas définie
      input.dataset.palettisationPrevValue = nouvelleValeur;
    }
  }
  
  // Écouter PLUSIEURS événements pour capturer toutes les modifications
  ['change', 'blur', 'input'].forEach(eventType => {
    tableBody.addEventListener(eventType, (e) => {
      // Debounce pour éviter les duplications
      const input = e.target;
      if (input._palettisationDebounce) return;
      input._palettisationDebounce = true;
      setTimeout(() => { input._palettisationDebounce = false; }, 100);
      
      handleQuantityChange(e);
    });
  });
  
  // Stocker les valeurs initiales
  function initializeInputs() {
    const rows = tableBody.querySelectorAll('tr');
    rows.forEach(row => {
      const cells = row.querySelectorAll('td');
      if (cells.length >= 3) {
        const qteInput = cells[2].querySelector('input');
        if (qteInput) {
          qteInput.dataset.palettisationPrevValue = qteInput.value || '0';
        }
      }
    });
    console.log(`📦 [PALETTISATION] ${rows.length} lignes initialisées pour détection`);
  }
  
  initializeInputs();
  
  // Observer l'ajout de nouvelles lignes
  const observer = new MutationObserver((mutations) => {
    mutations.forEach(mutation => {
      mutation.addedNodes.forEach(node => {
        if (node.nodeType === 1 && node.tagName === 'TR') {
          const cells = node.querySelectorAll('td');
          if (cells.length >= 3) {
            const qteInput = cells[2].querySelector('input');
            if (qteInput) {
              qteInput.dataset.palettisationPrevValue = qteInput.value || '0';
              console.log(`📦 [PALETTISATION] Nouvelle ligne initialisée`);
            }
          }
        }
      });
    });
  });
  
  observer.observe(tableBody, { childList: true });
  
  console.log('✅ [PALETTISATION v9.5.20] Écoute tableau de production activée (change, blur, input)');
}

// Synchroniser le système de palettisation avec le tableau existant
function synchroniserAvecTableau() {
  const { totalQuantite, cartonsCalcules } = recalculerCartonsDepuisTableau();
  const cartonsInitiaux = window.palettisationData.cartonsInitialPalette || 0;
  
  // 🔥 v9.9.8 FIX CRITIQUE: DÉSACTIVER synchronisation automatique
  // L'opérateur a défini cartonsProduitsJour manuellement (par ex: 0)
  // Le système NE DOIT JAMAIS écraser cette valeur automatiquement
  // La synchronisation se fait UNIQUEMENT via saisie directe dans le tableau
  
  console.log(`📊 [PALETTISATION v9.9.8] Synchronisation DÉSACTIVÉE (respect saisie opérateur)`);
  console.log(`   → Tableau: ${cartonsCalcules} cartons calculés`);
  console.log(`   → Opérateur: ${window.palettisationData.cartonsProduitsJour} cartons définis`);
  console.log(`   → Palette: PAL-${window.palettisationData.numeroPaletteCurrent} (préservée)`);
  
  // ❌ DÉSACTIVÉ: Ne JAMAIS écraser les valeurs opérateur
  // if (cartonsCalcules > 0 && window.palettisationData.cartonsProduitsJour === 0) {
  //   window.palettisationData.cartonsProduitsJour = cartonsCalcules;
  //   savePalettisationData();
  // }
}

// ====================================================================
// EXPORT & INITIALISATION
// ====================================================================

// Exposer les fonctions globalement
window.openPalettisationModal = openPalettisationModal;
window.closePalettisationModal = closePalettisationModal;
window.savePalettisation = savePalettisation;
window.resetPalettisation = resetPalettisation;
window.openCartonsModal = openCartonsModal;
window.closeCartonsModal = closeCartonsModal;
window.applyCartonsToHour = applyCartonsToHour;
window.recalculerCartonsDepuisTableau = recalculerCartonsDepuisTableau;
window.synchroniserAvecTableau = synchroniserAvecTableau;

// 🔥 v9.5.40: Fonction d'initialisation asynchrone pour charger depuis D1
async function initPalettisationModule() {
  console.log('📦 [PALETTISATION v9.5.40] Initialisation module...');
  
  // 1. Charger les données depuis D1 (asynchrone)
  await loadPalettisationData();
  
  // 2. Mettre à jour l'interface
  updateButtonStatus();
  
  // 3. Initialiser les listeners
  initPalettisationListeners();
  initCartonsListeners();
  initTableauListeners();
  
  // 4. Synchroniser après un court délai pour laisser le tableau se charger
  setTimeout(synchroniserAvecTableau, 3000);
  
  console.log('✅ [PALETTISATION v9.5.40] Module initialisé avec persistance D1');
}

// Initialisation au chargement du DOM
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    initPalettisationModule();
  });
} else {
  initPalettisationModule();
}

console.log('✅ [PALETTISATION v9.5.40] Module chargé - Persistance D1 activée');
