/**
 * 🤖 CHAT IA EXPERT - PRODUCTION COSMÉTIQUE & BPF - MODULE ES6
 * @version 2.0 - ES6 Module
 * 
 * Système de chat intelligent spécialisé dans la production cosmétique
 * et les Bonnes Pratiques de Fabrication (BPF/GMP)
 * 
 * Fonctionnalités :
 * - Conversation contextuelle interactive
 * - Base de connaissances cosmétique intégrée
 * - Historique de conversation
 * - Réponses rapides prédéfinies
 * - Intégration avec ai-solutions-database
 */

export class CosmeticAIChat {
  constructor() {
    this.conversationHistory = [];
    this.currentContext = null;
    this.isProcessing = false;
    
    // Base de connaissances cosmétique et BPF
    this.knowledgeBase = this.initializeKnowledgeBase();
    
    console.log('🤖 Chat IA Expert Cosmétique initialisé');
    this.init();
  }

  init() {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.setup());
    } else {
      this.setup();
    }
  }

  setup() {
    // Attacher les événements
    this.attachEventListeners();
    
    // PAS de message de bienvenue automatique
    // Le message sera généré automatiquement quand l'utilisateur ouvre le chat via le cerveau IA
    
    console.log('✅ Chat IA configuré');
  }

  attachEventListeners() {
    // Bouton d'envoi
    const sendBtn = document.getElementById('sendChatMessage');
    if (sendBtn) {
      sendBtn.addEventListener('click', () => this.handleSendMessage());
    }

    // Entrée clavier
    const chatInput = document.getElementById('chatInput');
    if (chatInput) {
      chatInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          this.handleSendMessage();
        }
      });

      // Compteur de caractères
      chatInput.addEventListener('input', (e) => {
        const count = e.target.value.length;
        const counter = document.getElementById('chatCharCount');
        if (counter) {
          counter.textContent = count;
        }
      });
    }

    // Bouton retour
    const backBtn = document.getElementById('backToQuickMode');
    if (backBtn) {
      backBtn.addEventListener('click', () => this.switchToQuickMode());
    }
  }

  async handleSendMessage() {
    const input = document.getElementById('chatInput');
    if (!input || this.isProcessing) return;

    const message = input.value.trim();
    if (!message) return;

    // Ajouter le message utilisateur
    this.addUserMessage(message);
    input.value = '';
    
    // Mettre à jour le compteur
    const counter = document.getElementById('chatCharCount');
    if (counter) counter.textContent = '0';

    // Traiter la réponse
    this.isProcessing = true;
    await this.processMessage(message);
    this.isProcessing = false;
  }

  addUserMessage(message) {
    const chatList = document.getElementById('chatMessagesList');
    if (!chatList) return;

    const messageDiv = document.createElement('div');
    messageDiv.className = 'flex justify-end';
    messageDiv.innerHTML = `
      <div class="bg-blue-500 text-white px-4 py-2 rounded-lg max-w-[80%]">
        <div class="text-sm">${this.escapeHtml(message)}</div>
        <div class="text-xs opacity-75 mt-1">${new Date().toLocaleTimeString('fr-FR', {hour: '2-digit', minute: '2-digit'})}</div>
      </div>
    `;
    
    chatList.appendChild(messageDiv);
    this.scrollToBottom();
    
    // Sauvegarder dans l'historique
    this.conversationHistory.push({
      role: 'user',
      message: message,
      timestamp: new Date()
    });
  }

  addAIMessage(response) {
    console.log('🔍 DEBUG addAIMessage: Type de réponse reçue:', typeof response);
    console.log('🔍 DEBUG addAIMessage: Est une string?', typeof response === 'string');
    console.log('🔍 DEBUG addAIMessage: Preview:', typeof response === 'string' ? response.substring(0, 100) : JSON.stringify(response).substring(0, 100));
    
    const chatList = document.getElementById('chatMessagesList');
    if (!chatList) {
      console.error('❌ DEBUG addAIMessage: chatMessagesList non trouvé !');
      return;
    }

    const messageDiv = document.createElement('div');
    messageDiv.className = 'flex justify-start';
    
    // 🆕 Si c'est du HTML brut (string), l'utiliser directement
    if (typeof response === 'string') {
      console.log('✅ DEBUG addAIMessage: HTML brut détecté - injection directe');
      messageDiv.innerHTML = `
        <div class="bg-gray-50 px-4 py-3 rounded-lg max-w-[85%] w-full">
          ${response}
          <div class="text-xs opacity-75 mt-2 text-right">${new Date().toLocaleTimeString('fr-FR', {hour: '2-digit', minute: '2-digit'})}</div>
        </div>
      `;
      chatList.appendChild(messageDiv);
      this.scrollToBottom();
      console.log('✅ DEBUG addAIMessage: Message HTML ajouté au DOM');
      return;
    }
    
    // Sinon, utiliser l'ancien format objet
    let iconClass = 'fa-robot';
    let bgColor = 'bg-gray-100';
    let textColor = 'text-gray-800';
    
    if (response.type === 'warning') {
      iconClass = 'fa-exclamation-triangle';
      bgColor = 'bg-orange-50';
      textColor = 'text-orange-800';
    } else if (response.type === 'error') {
      iconClass = 'fa-times-circle';
      bgColor = 'bg-red-50';
      textColor = 'text-red-800';
    } else if (response.type === 'success') {
      iconClass = 'fa-check-circle';
      bgColor = 'bg-green-50';
      textColor = 'text-green-800';
    }
    
    messageDiv.innerHTML = `
      <div class="${bgColor} ${textColor} px-4 py-3 rounded-lg max-w-[85%]">
        <div class="flex items-start gap-2">
          <i class="fas ${iconClass} mt-1"></i>
          <div class="flex-1">
            <div class="text-sm whitespace-pre-line">${this.formatMessage(response.message)}</div>
            ${response.actions ? this.renderActions(response.actions) : ''}
            ${response.references ? this.renderReferences(response.references) : ''}
          </div>
        </div>
        <div class="text-xs opacity-75 mt-2">${new Date().toLocaleTimeString('fr-FR', {hour: '2-digit', minute: '2-digit'})}</div>
      </div>
    `;
    
    chatList.appendChild(messageDiv);
    this.scrollToBottom();
    
    // Sauvegarder dans l'historique
    this.conversationHistory.push({
      role: 'assistant',
      message: response.message,
      type: response.type,
      timestamp: new Date()
    });
  }

  async processMessage(message) {
    // Afficher l'indicateur de traitement
    this.showTypingIndicator();

    // Analyser le message et récupérer le contexte production
    const context = this.getProductionContext();
    const intent = this.analyzeIntent(message);
    
    // Attendre un peu pour simuler le traitement (effet naturel)
    await new Promise(resolve => setTimeout(resolve, 800));

    // Générer la réponse
    const response = this.generateResponse(message, intent, context);
    
    // Retirer l'indicateur
    this.removeTypingIndicator();
    
    // Afficher la réponse
    this.addAIMessage(response);
  }

  analyzeIntent(message) {
    const lowerMessage = message.toLowerCase();
    
    // Détection d'intentions améliorée
    const intents = {
      // Production - Détection étendue
      production_problem: [
        'problème', 'panne', 'arrêt', 'bloqué', 'coincé',
        'ne fonctionne', 'ne marche', 'ne tourne', 'ne démarre',
        'dysfonctionnement', 'défaillance', 'en panne',
        'machine', 'convoyeur', 'ligne', 'équipement',
        'erreur', 'bug', 'cassé', 'défectueux'
      ],
      quality_issue: ['défaut', 'non conforme', 'rebut', 'qualité', 'hors spec', 'contamination', 'mauvais'],
      
      // BPF/GMP
      bpf_question: ['bpf', 'gmp', 'bonnes pratiques', 'réglementation', 'norme', 'iso', 'conformité'],
      hygiene: ['hygiène', 'nettoyage', 'désinfection', 'contamination', 'stérilisation'],
      documentation: ['documenter', 'enregistrer', 'tracer', 'dossier de lot', 'registre'],
      
      // Processus
      optimization: ['optimiser', 'améliorer', 'réduire', 'augmenter', 'efficacité', 'rendement'],
      procedure: ['procédure', 'comment faire', 'mode opératoire', 'étapes'],
      
      // Formation
      training: ['formation', 'apprendre', 'expliquer', 'comprendre', 'pourquoi'],
      
      // Urgence
      emergency: ['urgent', 'urgence', 'grave', 'immédiat', 'danger', 'critique']
    };
    
    for (const [intent, keywords] of Object.entries(intents)) {
      if (keywords.some(keyword => lowerMessage.includes(keyword))) {
        return intent;
      }
    }
    
    return 'general';
  }

  generateResponse(message, intent, context) {
    const kb = this.knowledgeBase;
    
    // Réponses selon l'intention détectée
    switch (intent) {
      case 'production_problem':
        return this.handleProductionProblem(message, context);
      
      case 'quality_issue':
        return this.handleQualityIssue(message, context);
      
      case 'bpf_question':
        return this.handleBPFQuestion(message, context);
      
      case 'hygiene':
        return this.handleHygieneQuestion(message, context);
      
      case 'documentation':
        return this.handleDocumentationQuestion(message, context);
      
      case 'optimization':
        return this.handleOptimizationRequest(message, context);
      
      case 'procedure':
        return this.handleProcedureRequest(message, context);
      
      case 'training':
        return this.handleTrainingRequest(message, context);
      
      case 'emergency':
        return this.handleEmergency(message, context);
      
      default:
        return this.handleGeneralQuestion(message, context);
    }
  }

  handleProductionProblem(message, context) {
    const solutions = [];
    const lowerMessage = message.toLowerCase();
    
    // Détection du type de problème spécifique
    let problemType = 'general';
    let equipmentName = '';
    
    if (lowerMessage.includes('convoyeur') || lowerMessage.includes('tapis')) {
      problemType = 'convoyeur';
      equipmentName = 'convoyeur';
    } else if (lowerMessage.includes('pompe')) {
      problemType = 'pompe';
      equipmentName = 'pompe';
    } else if (lowerMessage.includes('remplisseuse') || lowerMessage.includes('doseuse') || lowerMessage.includes('trémie')) {
      problemType = 'remplisseuse';
      equipmentName = 'remplisseuse';
    } else if (lowerMessage.includes('boucheuse') || lowerMessage.includes('capsuleuse') || lowerMessage.includes('sertisseuse')) {
      problemType = 'boucheuse';
      equipmentName = 'boucheuse';
    } else if (lowerMessage.includes('étiqueteuse') || lowerMessage.includes('codeuse')) {
      problemType = 'etiqueteuse';
      equipmentName = 'étiqueteuse';
    } else if (lowerMessage.includes('étuyeuse') || lowerMessage.includes('etuyeuse')) {
      problemType = 'etuyeuse';
      equipmentName = 'étuyeuse';
    } else if (lowerMessage.includes('moteur')) {
      problemType = 'moteur';
      equipmentName = 'moteur';
    } else if (lowerMessage.includes('capteur') || lowerMessage.includes('détection') || lowerMessage.includes('cellule')) {
      problemType = 'capteur';
      equipmentName = 'capteur';
    }
    // NOUVELLES CATÉGORIES MES
    else if (lowerMessage.includes('début') || lowerMessage.includes('démarrage') || lowerMessage.includes('prise de poste')) {
      problemType = 'debut_poste';
      equipmentName = 'début de poste';
    } else if (lowerMessage.includes('fin de') || lowerMessage.includes('arrêt programmé') || lowerMessage.includes('fin poste')) {
      problemType = 'fin_poste';
      equipmentName = 'fin de poste';
    } else if (lowerMessage.includes('pause') || lowerMessage.includes('déjeuner') || lowerMessage.includes('casse-croûte')) {
      problemType = 'pause';
      equipmentName = 'pause';
    } else if (lowerMessage.includes('changement') || lowerMessage.includes('série') || lowerMessage.includes('format')) {
      problemType = 'changement';
      equipmentName = 'changement série/format';
    } else if (lowerMessage.includes('maintenance') || lowerMessage.includes('préventive') || lowerMessage.includes('entretien')) {
      problemType = 'maintenance';
      equipmentName = 'maintenance';
    } else if (lowerMessage.includes('qualité') || lowerMessage.includes('contrôle') || lowerMessage.includes('prélèvement')) {
      problemType = 'qualite';
      equipmentName = 'contrôle qualité';
    } else if (lowerMessage.includes('matière') || lowerMessage.includes('stock') || lowerMessage.includes('rupture')) {
      problemType = 'matiere';
      equipmentName = 'matières/approvisionnement';
    } else if (lowerMessage.includes('cellofaneuse') || lowerMessage.includes('film')) {
      problemType = 'cellofaneuse';
      equipmentName = 'cellofaneuse';
    } else if (lowerMessage.includes('scotcheuse') || lowerMessage.includes('scotch') || lowerMessage.includes('adhésif')) {
      problemType = 'scotcheuse';
      equipmentName = 'scotcheuse';
    } else if (lowerMessage.includes('chargeur') || lowerMessage.includes('tubes vides') || lowerMessage.includes('alimentation tube')) {
      problemType = 'chargeur';
      equipmentName = 'chargeur tubes';
    } else if (lowerMessage.includes('trieuse') || lowerMessage.includes('balance') || lowerMessage.includes('pesage')) {
      problemType = 'trieuse';
      equipmentName = 'trieuse pondérale';
    }
    
    // Analyse du contexte actuel
    if (context.hasDowntime) {
      solutions.push("📊 **Analyse de l'arrêt détecté:**");
      solutions.push(`• Durée actuelle: ${context.downtimeMinutes} minutes`);
      solutions.push(`• Impact estimé: ${this.calculateImpact(context)} unités perdues\n`);
    }
    
    // En-tête personnalisé selon le problème
    if (problemType !== 'general') {
      solutions.push(`🔧 **Dépannage ${equipmentName.toUpperCase()} - Solutions rapides:**\n`);
      
      // Solutions spécifiques par équipement
      switch (problemType) {
        case 'convoyeur':
          solutions.push("**1. VÉRIFICATIONS IMMÉDIATES:**");
          solutions.push("✓ Bouton d'arrêt d'urgence enfoncé ?");
          solutions.push("✓ Moteur du convoyeur alimenté ? (voyant vert allumé)");
          solutions.push("✓ Disjoncteur déclenché ? (vérifier armoire électrique)");
          solutions.push("✓ Courroie/chaîne cassée ou détendue ?");
          solutions.push("✓ Produit coincé bloquant le tapis ?\n");
          
          solutions.push("**2. ACTIONS CORRECTIVES:**");
          solutions.push("→ Si bouton urgence: Tourner pour débloquer + Reset");
          solutions.push("→ Si pas d'alimentation: Réarmer le disjoncteur");
          solutions.push("→ Si courroie détendue: Retendre via vis de réglage");
          solutions.push("→ Si produit coincé: Retirer l'obstruction + Nettoyer");
          solutions.push("→ Si courroie cassée: Appeler maintenance (remplacement)\n");
          
          solutions.push("**3. REDÉMARRAGE:**");
          solutions.push("• Vérifier que le convoyeur est libre");
          solutions.push("• Appuyer sur bouton RESET (si disponible)");
          solutions.push("• Appuyer sur bouton MARCHE");
          solutions.push("• Surveiller 2-3 minutes pour confirmer bon fonctionnement");
          break;
          
        case 'pompe':
          solutions.push("**1. VÉRIFICATIONS IMMÉDIATES:**");
          solutions.push("✓ Réservoir vide ?");
          solutions.push("✓ Vanne d'aspiration ouverte ?");
          solutions.push("✓ Filtre d'aspiration bouché ?");
          solutions.push("✓ Air dans le circuit ? (désamorçage)");
          solutions.push("✓ Moteur tourne mais pas de débit ?\n");
          
          solutions.push("**2. ACTIONS CORRECTIVES:**");
          solutions.push("→ Si réservoir vide: Remplir + Purger l'air");
          solutions.push("→ Si vanne fermée: Ouvrir complètement");
          solutions.push("→ Si filtre bouché: Nettoyer ou remplacer");
          solutions.push("→ Si air dans circuit: Purger via vis de purge");
          solutions.push("→ Si moteur ne tourne pas: Vérifier alimentation");
          break;
          
        case 'remplisseuse':
          solutions.push("**1. VÉRIFICATIONS IMMÉDIATES:**");
          solutions.push("✓ Buses obstruées ?");
          solutions.push("✓ Pression d'air insuffisante ? (min 6 bars)");
          solutions.push("✓ Niveau de produit dans cuve ?");
          solutions.push("✓ Présence flacons sous les buses ?");
          solutions.push("✓ Capteur photocellule sale ?\n");
          
          solutions.push("**2. ACTIONS CORRECTIVES:**");
          solutions.push("→ Si buses bouchées: Nettoyer avec solvant adapté");
          solutions.push("→ Si pression faible: Vérifier compresseur");
          solutions.push("→ Si cuve vide: Remplir avec nouveau batch");
          solutions.push("→ Si capteur sale: Nettoyer avec chiffon");
          break;
          
        case 'boucheuse':
          solutions.push("**1. VÉRIFICATIONS IMMÉDIATES:**");
          solutions.push("✓ Stock de bouchons suffisant ?");
          solutions.push("✓ Bouchon coincé dans le bol vibrant ?");
          solutions.push("✓ Pression de vissage correcte ?");
          solutions.push("✓ Tête de vissage alignée ?\n");
          
          solutions.push("**2. ACTIONS CORRECTIVES:**");
          solutions.push("→ Si manque bouchons: Recharger le bol vibrant");
          solutions.push("→ Si bouchon coincé: Retirer + Relancer vibration");
          solutions.push("→ Si pression incorrecte: Ajuster régulateur (5-6 bars)");
          solutions.push("→ Si désalignement: Ajuster position tête");
          break;
          
        case 'etiqueteuse':
          solutions.push("**1. VÉRIFICATIONS IMMÉDIATES:**");
          solutions.push("✓ Rouleau d'étiquettes vide ?");
          solutions.push("✓ Étiquette décollée mal engagée ?");
          solutions.push("✓ Cellule de détection sale ?");
          solutions.push("✓ Température tête thermique OK ?\n");
          
          solutions.push("**2. ACTIONS CORRECTIVES:**");
          solutions.push("→ Si rouleau vide: Remplacer + Réengager");
          solutions.push("→ Si étiquette coincée: Retirer + Refaire le passage");
          solutions.push("→ Si cellule sale: Nettoyer avec air comprimé");
          solutions.push("→ Si pas de température: Vérifier résistance chauffante");
          break;
          
        case 'moteur':
          solutions.push("**1. VÉRIFICATIONS IMMÉDIATES:**");
          solutions.push("✓ Disjoncteur moteur déclenché ?");
          solutions.push("✓ Relais thermique en défaut ?");
          solutions.push("✓ Fusibles grillés ?");
          solutions.push("✓ Odeur de brûlé ?\n");
          
          solutions.push("**2. ACTIONS CORRECTIVES:**");
          solutions.push("→ Si disjoncteur déclenché: Identifier cause + Réarmer");
          solutions.push("→ Si thermique en défaut: Reset après refroidissement");
          solutions.push("→ Si fusible grillé: Remplacer (même calibre)");
          solutions.push("→ Si odeur brûlé: NE PAS redémarrer - Appeler maintenance");
          break;
          
        case 'etuyeuse':
          solutions.push("**1. VÉRIFICATIONS IMMÉDIATES:**");
          solutions.push("✓ Stock d'étuis suffisant dans le magasin ?");
          solutions.push("✓ Étui coincé dans le système de prise ?");
          solutions.push("✓ Capteur de présence étui propre ?");
          solutions.push("✓ Système d'aspiration ventouses OK ?");
          solutions.push("✓ Alignement du produit avec l'étui ?\n");
          
          solutions.push("**2. ACTIONS CORRECTIVES:**");
          solutions.push("→ Si manque étuis: Recharger le magasin");
          solutions.push("→ Si étui coincé: Retirer délicatement + Vérifier format");
          solutions.push("→ Si capteur sale: Nettoyer avec air comprimé");
          solutions.push("→ Si ventouses défaillantes: Vérifier pression air (6 bars mini)");
          solutions.push("→ Si désalignement: Ajuster guide d'entrée produit\n");
          
          solutions.push("**3. CAPTEUR DE PRÉSENCE ÉTUI:**");
          solutions.push("• Type: Photocellule ou capteur inductif");
          solutions.push("• Nettoyer la lentille avec chiffon doux");
          solutions.push("• Vérifier LED témoin du capteur (doit être allumée)");
          solutions.push("• Distance de détection correcte (réglage 5-10mm)");
          solutions.push("• Si défaillant: Remplacer le capteur (ref: voir manuel)");
          break;
          
        case 'capteur':
          solutions.push("**1. DIAGNOSTIC CAPTEUR:**");
          solutions.push("✓ LED témoin du capteur allumée ?");
          solutions.push("✓ Câblage correctement connecté ?");
          solutions.push("✓ Lentille/surface de détection propre ?");
          solutions.push("✓ Distance de détection respectée ?");
          solutions.push("✓ Tension d'alimentation correcte ?\n");
          
          solutions.push("**2. ACTIONS CORRECTIVES:**");
          solutions.push("→ Si LED éteinte: Vérifier alimentation électrique");
          solutions.push("→ Si câble débranché: Reconnecter fermement");
          solutions.push("→ Si lentille sale: Nettoyer avec air comprimé ou chiffon");
          solutions.push("→ Si distance incorrecte: Ajuster position du capteur");
          solutions.push("→ Si capteur HS: Remplacer par capteur identique\n");
          
          solutions.push("**3. TEST RAPIDE:**");
          solutions.push("• Passer un objet devant le capteur");
          solutions.push("• La LED doit changer d'état (ON/OFF)");
          solutions.push("• Vérifier le signal sur l'automate (entrée TOR)");
          solutions.push("• Si pas de réaction: Capteur défaillant → Remplacement");
          break;

        // NOUVELLES CATÉGORIES MES
        case 'debut_poste':
          solutions.push("**PROCÉDURE DÉBUT DE POSTE:**");
          solutions.push("✓ Briefing sécurité (5-10min)");
          solutions.push("✓ Lecture consignes production du jour");
          solutions.push("✓ Vérification Check-list démarrage");
          solutions.push("✓ Contrôle visuel état ligne");
          solutions.push("✓ Test fonctionnement machines\n");
          
          solutions.push("**DURÉE NORMALE:** 15-20 minutes");
          solutions.push("⚠️ Si > 30min: Signaler au superviseur");
          break;

        case 'fin_poste':
          solutions.push("**PROCÉDURE FIN DE POSTE:**");
          solutions.push("✓ Arrêt programmé machines");
          solutions.push("✓ Nettoyage poste de travail (10-15min)");
          solutions.push("✓ Rangement outils et consommables");
          solutions.push("✓ Remplissage rapport production");
          solutions.push("✓ Transmission consignes équipe suivante\n");
          
          solutions.push("**DURÉE NORMALE:** 20-30 minutes");
          solutions.push("📝 Bien documenter état ligne pour équipe suivante");
          break;

        case 'pause':
          solutions.push("**PAUSES RÉGLEMENTAIRES:**");
          solutions.push("• Pause déjeuner: 30-60min (selon horaire)");
          solutions.push("• Pause matin/après-midi: 10-15min");
          solutions.push("• Rotation opérateurs multi-postes\n");
          
          solutions.push("⚠️ **AVANT PAUSE:**");
          solutions.push("✓ Arrêter machines en sécurité");
          solutions.push("✓ Couvrir produits en-cours");
          solutions.push("✓ Fermer flux matières");
          break;

        case 'changement':
          solutions.push("**CHANGEMENT SÉRIE/FORMAT:**");
          solutions.push("**1. PRÉPARATION (5-10min):**");
          solutions.push("• Préparer nouveau matériel (tubes, étuis, étiquettes)");
          solutions.push("• Vérifier OF et spécifications");
          solutions.push("• Sortir outillages spécifiques\n");
          
          solutions.push("**2. CHANGEMENT (15-30min):**");
          solutions.push("• Vidange ligne si changement produit");
          solutions.push("• Réglage hauteur/format machines");
          solutions.push("• Chargement nouveaux consommables");
          solutions.push("• Ajustement paramètres (poids, cadence)\n");
          
          solutions.push("**3. VALIDATION (10-15min):**");
          solutions.push("• Test 1ère pièce bonne");
          solutions.push("• Contrôle qualité démarrage");
          solutions.push("• Validation superviseur si requis");
          break;

        case 'maintenance':
          solutions.push("**MAINTENANCE PRÉVENTIVE:**");
          solutions.push("✓ Maintenance programmée hebdomadaire");
          solutions.push("✓ Graissage/lubrification machines");
          solutions.push("✓ Contrôle sécurité périodique");
          solutions.push("✓ Remplacement pièces d'usure");
          solutions.push("✓ Calibrage balances\n");
          
          solutions.push("**DURÉE:** Selon planning (30-120min)");
          solutions.push("📋 Toujours planifié à l'avance");
          break;

        case 'qualite':
          solutions.push("**CONTRÔLE QUALITÉ:**");
          solutions.push("**TYPES DE CONTRÔLES:**");
          solutions.push("• Prélèvement échantillons labo (5-10min)");
          solutions.push("• Contrôle poids (balance trieuse)");
          solutions.push("• Contrôle visuel aspect produit");
          solutions.push("• Vérification étiquetage/codage");
          solutions.push("• Test étanchéité bouchons\n");
          
          solutions.push("**FRÉQUENCE:** Toutes les heures minimum");
          solutions.push("📝 Enregistrer tous les résultats (BPF)");
          break;

        case 'matiere':
          solutions.push("**MATIÈRES ET APPROVISIONNEMENTS:**");
          solutions.push("**SI RUPTURE STOCK:**");
          solutions.push("• Vérifier stock réel vs informatique");
          solutions.push("• Contacter magasinier urgence: Poste 1234");
          solutions.push("• Prévoir approvisionnement avant rupture");
          solutions.push("• Utiliser stock tampon si disponible\n");
          
          solutions.push("**PROBLÈME MATIÈRE 1ÈRE:**");
          solutions.push("• Viscosité anormale → Contrôler T°C produit");
          solutions.push("• Crème figée → Réchauffer cuve (bain-marie)");
          solutions.push("• Contamination → Isoler lot + Qualité");
          break;

        case 'cellofaneuse':
          solutions.push("**CELLOFANEUSE - DÉPANNAGE:**");
          solutions.push("**1. FILM CASSÉ:**");
          solutions.push("✓ Retirer film endommagé");
          solutions.push("✓ Nettoyer rouleaux");
          solutions.push("✓ Enfiler nouveau film selon schéma");
          solutions.push("✓ Régler tension film (molette)\n");
          
          solutions.push("**2. SOUDURE DÉFAILLANTE:**");
          solutions.push("→ Vérifier T°C soudage (afficheur)");
          solutions.push("→ Nettoyer lame soudure");
          solutions.push("→ Ajuster pression soudage");
          solutions.push("→ Tester sur 5 échantillons");
          break;

        case 'scotcheuse':
          solutions.push("**SCOTCHEUSE - DÉPANNAGE:**");
          solutions.push("**CHANGEMENT BOBINE:**");
          solutions.push("1. Retirer bobine vide");
          solutions.push("2. Installer nouvelle bobine");
          solutions.push("3. Enfiler selon guide");
          solutions.push("4. Régler tension (molette)");
          solutions.push("5. Tester adhésion sur carton\n");
          
          solutions.push("**PROBLÈMES COURANTS:**");
          solutions.push("• Scotch pas collé → Augmenter pression");
          solutions.push("• Coupe irrégulière → Changer lame");
          solutions.push("• Bourrage → Nettoyer rouleaux");
          break;

        case 'chargeur':
          solutions.push("**CHARGEUR TUBES - DÉPANNAGE:**");
          solutions.push("**1. BOURRAGE:**");
          solutions.push("✓ Arrêter bol vibrant");
          solutions.push("✓ Retirer tubes coincés");
          solutions.push("✓ Vérifier orientation tubes");
          solutions.push("✓ Contrôler rail guidage\n");
          
          solutions.push("**2. TUBES MAL ORIENTÉS:**");
          solutions.push("→ Vérifier système de tri");
          solutions.push("→ Ajuster guide d'orientation");
          solutions.push("→ Contrôler qualité tubes (déformés?)");
          break;

        case 'trieuse':
          solutions.push("**TRIEUSE PONDÉRALE - DÉPANNAGE:**");
          solutions.push("**1. BALANCE DÉRÉGLÉE:**");
          solutions.push("✓ Calibrer balance (poids étalon)");
          solutions.push("✓ Nettoyer plateau de pesage");
          solutions.push("✓ Vérifier stabilité (vibrations)");
          solutions.push("✓ Ajuster seuils tolérance\n");
          
          solutions.push("**2. POIDS HORS TOLÉRANCE:**");
          solutions.push("→ Vérifier remplissage (buses)");
          solutions.push("→ Contrôler viscosité produit");
          solutions.push("→ Ajuster débit pompe");
          solutions.push("→ Refaire test 10 tubes");
          break;
      }
      
      solutions.push("\n⚠️ **IMPORTANT SÉCURITÉ:**");
      solutions.push("• Consigner la machine avant intervention (LOTO)");
      solutions.push("• Porter les EPI appropriés");
      solutions.push("• Ne jamais forcer un mécanisme bloqué");
    } else {
      // Solutions générales si équipement non identifié
      solutions.push("🔧 **Actions de dépannage générales:**\n");
      solutions.push("**1. VÉRIFICATIONS DE BASE:**");
      solutions.push("✓ Bouton d'arrêt d'urgence relâché ?");
      solutions.push("✓ Alimentation électrique OK ?");
      solutions.push("✓ Alimentation pneumatique OK ? (pression air)");
      solutions.push("✓ Code d'erreur affiché sur l'écran ?");
      solutions.push("✓ Blocage mécanique visible ?\n");
      
      solutions.push("**2. ACTIONS STANDARD:**");
      solutions.push("1. Libérer l'arrêt d'urgence si enfoncé");
      solutions.push("2. Vérifier les disjoncteurs");
      solutions.push("3. Inspecter visuellement (fuites, blocages)");
      solutions.push("4. Noter le code d'erreur si présent");
      solutions.push("5. Tenter un RESET système");
    }
    
    // Section commune pour tous les cas
    solutions.push("\n⚠️ **Si le problème persiste après 10 minutes:**");
    solutions.push("📞 Appeler MAINTENANCE immédiatement: **Poste 2345**");
    solutions.push("• Préciser l'équipement exact");
    solutions.push("• Décrire le symptôme observé");
    solutions.push("• Indiquer les actions déjà tentées");
    solutions.push("• Prendre une photo du problème si possible\n");
    
    solutions.push("📋 **BPF - Traçabilité obligatoire:**");
    solutions.push("✓ Enregistrer l'heure de l'arrêt");
    solutions.push("✓ Noter la cause identifiée");
    solutions.push("✓ Documenter les actions correctives");
    solutions.push("✓ Signer la fiche d'intervention");
    
    return {
      type: 'warning',
      message: solutions.join('\n'),
      actions: [
        { label: '📞 Contacter Maintenance 2345', action: 'call_maintenance' },
        { label: '📝 Créer Fiche Intervention', action: 'create_ticket' }
      ]
    };
  }

  handleQualityIssue(message, context) {
    const response = [];
    
    response.push("🔬 **Protocole de gestion des non-conformités:**\n");
    
    response.push("**1. ISOLEMENT IMMÉDIAT (BPF Critical)**");
    response.push("• Stopper la production");
    response.push("• Isoler les produits suspects");
    response.push("• Apposer une étiquette rouge 'QUARANTAINE'\n");
    
    response.push("**2. ANALYSE DU DÉFAUT**");
    response.push("• Type de défaut: Visuel / Fonctionnel / Microbiologique ?");
    response.push("• Quantité affectée: Lot complet ou partiel ?");
    response.push("• Moment d'apparition: Début, milieu, fin de production ?\n");
    
    response.push("**3. RECHERCHE DE CAUSE**");
    response.push("• Matière première: Changement récent ?");
    response.push("• Équipement: Dérèglement, usure ?");
    response.push("• Méthode: Procédure respectée ?");
    response.push("• Main d'œuvre: Formation adéquate ?");
    response.push("• Environnement: T°C, humidité, propreté OK ?\n");
    
    response.push("**4. ACTIONS CORRECTIVES**");
    response.push("• Ajuster les paramètres machines");
    response.push("• Refaire un test de conformité");
    response.push("• Former l'opérateur si nécessaire\n");
    
    response.push("**5. DOCUMENTATION BPF**");
    response.push("• Remplir le rapport de déviation");
    response.push("• Informer le responsable qualité");
    response.push("• Enregistrer dans le dossier de lot");
    
    if (context.conformityRate < 95) {
      response.push("\n⚠️ **ALERTE: Taux de conformité critique!**");
      response.push(`Actuel: ${context.conformityRate.toFixed(1)}% (Objectif: ≥98%)`);
      response.push("→ Inspection qualité immédiate requise");
    }
    
    return {
      type: 'warning',
      message: response.join('\n'),
      actions: [
        { label: '🚨 Alerter Qualité', action: 'alert_quality' },
        { label: '📋 Rapport Déviation', action: 'deviation_report' }
      ],
      references: [
        'ISO 22716 - BPF Cosmétiques',
        'Procédure QUA-005: Gestion des non-conformités'
      ]
    };
  }

  handleBPFQuestion(message, context) {
    const response = [];
    
    response.push("📚 **Bonnes Pratiques de Fabrication (BPF) - Cosmétique**\n");
    
    response.push("**🏛️ Principes fondamentaux:**");
    response.push("1. **Personnel** - Formation, hygiène, santé");
    response.push("2. **Locaux** - Propres, adaptés, entretenus");
    response.push("3. **Équipements** - Qualifiés, calibrés, propres");
    response.push("4. **Matières** - Contrôlées, stockées correctement");
    response.push("5. **Production** - Procédures écrites et respectées");
    response.push("6. **Contrôles** - Matières et produits finis");
    response.push("7. **Documentation** - Traçabilité complète\n");
    
    response.push("**✅ Points de contrôle essentiels:**");
    response.push("• Hygiène des mains (lavage, désinfection)");
    response.push("• Tenue propre et complète");
    response.push("• Pas de bijoux, montre, vernis à ongles");
    response.push("• Équipements nettoyés avant/après usage");
    response.push("• Traçabilité: N° Lot, Date, Opérateur, Contrôles");
    response.push("• Documentation: Tout enregistrer en temps réel\n");
    
    response.push("**🔍 Critères ISO 22716:**");
    response.push("• Analyse des risques produit");
    response.push("• Validation des procédés");
    response.push("• Gestion des réclamations");
    response.push("• Système de rappel produit");
    response.push("• Audits internes réguliers");
    
    return {
      type: 'success',
      message: response.join('\n'),
      references: [
        'ISO 22716:2007 - Cosmétiques BPF',
        'Règlement (CE) n°1223/2009',
        'Guide BPF Afssaps/ANSM'
      ]
    };
  }

  handleHygieneQuestion(message, context) {
    const response = [];
    
    response.push("🧼 **Protocole d'hygiène en production cosmétique**\n");
    
    response.push("**👐 HYGIÈNE DES MAINS (Critical):**");
    response.push("1. Mouiller les mains à l'eau tiède");
    response.push("2. Savonner 30 secondes (paumes, dos, entre doigts, ongles)");
    response.push("3. Rincer abondamment");
    response.push("4. Sécher avec essuie-mains à usage unique");
    response.push("5. Désinfecter avec solution hydroalcoolique");
    response.push("→ **Fréquence:** Entrée zone, après pause, après toilettes\n");
    
    response.push("**👔 TENUE DE TRAVAIL:**");
    response.push("✅ Obligatoire:");
    response.push("• Blouse propre (changée quotidiennement)");
    response.push("• Charlotte couvrant tous les cheveux");
    response.push("• Sur-chaussures ou chaussures dédiées");
    response.push("• Gants à usage unique si contact produit\n");
    
    response.push("❌ Interdit:");
    response.push("• Bijoux, montres, bracelets");
    response.push("• Maquillage excessif, parfum");
    response.push("• Vernis à ongles, faux ongles");
    response.push("• Téléphone personnel en zone de production\n");
    
    response.push("**🧹 NETTOYAGE ÉQUIPEMENTS:**");
    response.push("• Avant production: Inspection visuelle propre");
    response.push("• Après production: Nettoyage complet + désinfection");
    response.push("• Rinçage à l'eau purifiée");
    response.push("• Séchage à l'air ou lingette stérile");
    response.push("• Étiquetage: 'PROPRE - Nettoyé le XX/XX à XXhXX'\n");
    
    response.push("**🦠 CONTRÔLE MICROBIOLOGIQUE:**");
    response.push("• Prélèvements de surface hebdomadaires");
    response.push("• Test de stérilité eau et air");
    response.push("• Limite acceptable: <10 UFC/cm²");
    
    return {
      type: 'success',
      message: response.join('\n'),
      actions: [
        { label: '✅ Checklist Hygiène', action: 'hygiene_checklist' }
      ],
      references: [
        'Procédure HYG-001: Hygiène du personnel',
        'Procédure HYG-002: Nettoyage équipements'
      ]
    };
  }

  handleDocumentationQuestion(message, context) {
    const response = [];
    
    response.push("📝 **Traçabilité et Documentation BPF**\n");
    
    response.push("**📋 DOSSIER DE LOT - Obligatoire:**");
    response.push("1. **Identification:**");
    response.push("   • N° de lot unique");
    response.push("   • Date et heure de fabrication");
    response.push("   • Référence produit et formule");
    response.push("   • Quantité théorique/réelle\n");
    
    response.push("2. **Matières premières:**");
    response.push("   • Liste complète avec N° lot fournisseur");
    response.push("   • Certificats d'analyse");
    response.push("   • Bulletins de réception\n");
    
    response.push("3. **Production:**");
    response.push("   • Ordre de fabrication signé");
    response.push("   • Feuille de pesée (matières)");
    response.push("   • Paramètres process (T°C, durée, vitesse)");
    response.push("   • Nom et signature des opérateurs\n");
    
    response.push("4. **Contrôles qualité:**");
    response.push("   • Contrôles en cours (IPC)");
    response.push("   • Contrôle produit fini");
    response.push("   • Résultats micro et physico-chimie");
    response.push("   • Certificat de libération lot\n");
    
    response.push("5. **Conditionnement:**");
    response.push("   • N° lot de conditionnement");
    response.push("   • Date limite d'utilisation (DLU)");
    response.push("   • Quantités conditionnées/détruites\n");
    
    response.push("**✍️ RÈGLES D'ENREGISTREMENT:**");
    response.push("• Écrire lisiblement (pas de surcharge illisible)");
    response.push("• Encre indélébile (pas de crayon)");
    response.push("• Dater et signer chaque page");
    response.push("• Barrer erreurs d'un trait simple (pas d'effaceur)");
    response.push("• Corriger à côté avec paraphe\n");
    
    response.push("**⏱️ CONSERVATION:**");
    response.push("• Durée: Minimum 3 ans après DLU");
    response.push("• Lieu: Archive sécurisée");
    response.push("• Accès: Contrôlé et traçable");
    
    return {
      type: 'success',
      message: response.join('\n'),
      references: [
        'ISO 22716 Section 7: Documentation',
        'Procédure DOC-001: Gestion documentaire'
      ]
    };
  }

  handleOptimizationRequest(message, context) {
    const response = [];
    
    response.push("⚡ **Optimisation de la production cosmétique**\n");
    
    // Analyse du contexte actuel
    if (context.trs < 85) {
      response.push("🎯 **PRIORITÉ: Améliorer le TRS**");
      response.push(`• TRS actuel: ${context.trs.toFixed(1)}%`);
      response.push(`• Objectif: ≥85%\n`);
    }
    
    response.push("**📊 Les 3 piliers du TRS:**\n");
    
    response.push("**1. DISPONIBILITÉ** (réduire arrêts)");
    response.push("• Maintenance préventive systématique");
    response.push("• Pièces de rechange en stock");
    response.push("• Formation polyvalence opérateurs");
    response.push("• Réduction des changements de série\n");
    
    response.push("**2. PERFORMANCE** (augmenter cadence)");
    response.push("• Réglages optimaux machines");
    response.push("• Approvisionnement matières fluide");
    response.push("• Ergonomie poste de travail");
    response.push("• Élimination micro-arrêts\n");
    
    response.push("**3. QUALITÉ** (réduire rebuts)");
    response.push("• Contrôles préventifs renforcés");
    response.push("• Formation qualité continue");
    response.push("• Matières premières contrôlées");
    response.push("• Procédures claires et respectées\n");
    
    response.push("**🚀 QUICK WINS (résultats rapides):**");
    response.push("• 5S: Ranger, nettoyer, standardiser");
    response.push("• Checklist démarrage/fin de poste");
    response.push("• Visualisation objectifs (tableaux)");
    response.push("• Réunions flash quotidiennes 5min");
    response.push("• Enregistrement temps réel (ce tableau!)");
    
    // Suggestions personnalisées
    if (context.downtimePercent > 15) {
      response.push("\n⚠️ **Alerte Arrêts:**");
      response.push(`• Temps d'arrêt: ${context.downtimePercent.toFixed(1)}%`);
      response.push("→ Analyse Pareto des causes recommandée");
    }
    
    if (context.conformityRate < 98) {
      response.push("\n⚠️ **Alerte Qualité:**");
      response.push(`• Conformité: ${context.conformityRate.toFixed(1)}%`);
      response.push("→ Audit des points critiques requis");
    }
    
    return {
      type: 'success',
      message: response.join('\n'),
      actions: [
        { label: '📈 Analyse TRS Détaillée', action: 'trs_analysis' },
        { label: '📋 Plan d\'Action 5S', action: '5s_plan' }
      ]
    };
  }

  handleProcedureRequest(message, context) {
    return {
      type: 'success',
      message: "📖 **Procédures Disponibles:**\n\n" +
               "**Production:**\n" +
               "• PRO-001: Démarrage ligne de production\n" +
               "• PRO-002: Arrêt et nettoyage ligne\n" +
               "• PRO-003: Changement de série\n\n" +
               "**Qualité:**\n" +
               "• QUA-001: Contrôles en cours de production\n" +
               "• QUA-002: Contrôle produit fini\n" +
               "• QUA-005: Gestion non-conformités\n\n" +
               "**Maintenance:**\n" +
               "• MAI-001: Maintenance préventive\n" +
               "• MAI-002: Gestion des pannes\n\n" +
               "**Hygiène:**\n" +
               "• HYG-001: Hygiène du personnel\n" +
               "• HYG-002: Nettoyage des équipements\n\n" +
               "💡 **Pour accéder à une procédure:**\n" +
               "Demandez-moi par son code (ex: 'Voir PRO-001')",
      references: [
        'Système documentaire QMS-2024',
        'Accessible sur serveur: \\\\docs\\procedures'
      ]
    };
  }

  handleTrainingRequest(message, context) {
    return {
      type: 'success',
      message: "🎓 **Formation Production Cosmétique**\n\n" +
               "**Modules disponibles:**\n\n" +
               "**Niveau 1 - Opérateur:**\n" +
               "• Introduction aux BPF cosmétique (2h)\n" +
               "• Hygiène et sécurité (1h)\n" +
               "• Utilisation des équipements (4h)\n" +
               "• Contrôles qualité de base (2h)\n\n" +
               "**Niveau 2 - Opérateur confirmé:**\n" +
               "• Gestion des non-conformités (2h)\n" +
               "• Maintenance de 1er niveau (2h)\n" +
               "• Documentation et traçabilité (2h)\n" +
               "• Optimisation production (3h)\n\n" +
               "**Niveau 3 - Chef d'équipe:**\n" +
               "• Management d'équipe (4h)\n" +
               "• Analyse TRS et KPI (3h)\n" +
               "• Audit interne BPF (4h)\n" +
               "• Amélioration continue (3h)\n\n" +
               "📅 **Prochaine session:** Contactez RH (Poste 3456)\n" +
               "📚 **E-learning:** Disponible sur intranet",
      actions: [
        { label: '📝 S\'inscrire Formation', action: 'register_training' }
      ]
    };
  }

  handleEmergency(message, context) {
    return {
      type: 'error',
      message: "🚨 **SITUATION D'URGENCE**\n\n" +
               "**1. SÉCURITÉ D'ABORD:**\n" +
               "• Appuyez sur arrêt d'urgence si danger\n" +
               "• Évacuez la zone si nécessaire\n" +
               "• Ne prenez aucun risque personnel\n\n" +
               "**2. CONTACTS D'URGENCE:**\n" +
               "• 🚨 Urgence générale: Poste 9999\n" +
               "• 🔥 Incendie: 18 (ou poste 9999)\n" +
               "• 🏥 Secours: 15 (SAMU)\n" +
               "• 👨‍🔧 Maintenance: Poste 2345\n" +
               "• 👔 Chef de production: Poste 1234\n\n" +
               "**3. SI BLESSURE:**\n" +
               "• Appeler secouriste immédiatement\n" +
               "• Ne pas déplacer la personne\n" +
               "• Appliquer gestes de premier secours\n\n" +
               "**4. SI DÉVERSEMENT CHIMIQUE:**\n" +
               "• Isoler la zone\n" +
               "• Ventiler si possible\n" +
               "• Utiliser kit absorbant\n" +
               "• Consulter FDS (Fiche Données Sécurité)\n\n" +
               "⚠️ **En cas de doute, toujours appeler le poste 9999**",
      actions: [
        { label: '🚨 Appeler Urgence 9999', action: 'emergency_call' }
      ]
    };
  }

  handleGeneralQuestion(message, context) {
    // Essayer de trouver des mots-clés
    const lowerMessage = message.toLowerCase();
    
    if (lowerMessage.includes('trs') || lowerMessage.includes('trg')) {
      return {
        type: 'success',
        message: "📊 **TRS et TRG - Indicateurs de performance**\n\n" +
                 "**TRS (Taux de Rendement Synthétique):**\n" +
                 "TRS = Disponibilité × Performance × Qualité\n\n" +
                 "• **Disponibilité:** (Temps prod / Temps ouverture) × 100\n" +
                 "  → Mesure les arrêts\n\n" +
                 "• **Performance:** (Prod réelle / Prod théorique) × 100\n" +
                 "  → Mesure la cadence\n\n" +
                 "• **Qualité:** (Prod conforme / Prod totale) × 100\n" +
                 "  → Mesure les rebuts\n\n" +
                 `📈 **Votre TRS actuel: ${context.trs.toFixed(1)}%**\n` +
                 "🎯 **Objectif classe mondiale: ≥85%**\n\n" +
                 "💡 Pour améliorer le TRS, je peux vous aider à analyser chaque composante."
      };
    }
    
    // Réponse générale
    return {
      type: 'success',
      message: "💡 Je peux vous aider avec:\n\n" +
               "**Production:**\n" +
               "• Résolution de problèmes techniques\n" +
               "• Optimisation des process\n" +
               "• Interprétation des indicateurs (TRS, TRG)\n\n" +
               "**Qualité & BPF:**\n" +
               "• Gestion des non-conformités\n" +
               "• Procédures d'hygiène\n" +
               "• Documentation et traçabilité\n\n" +
               "**Formation:**\n" +
               "• Explications techniques\n" +
               "• Bonnes pratiques\n" +
               "• Réglementation cosmétique\n\n" +
               "❓ Posez-moi une question spécifique ou choisissez un sujet ci-dessus."
    };
  }

  getProductionContext() {
    // Récupérer le contexte depuis le dashboard
    const context = {
      trs: 0,
      trg: 0,
      conformityRate: 0,
      totalProduced: 0,
      totalCompliant: 0,
      totalRejected: 0,
      totalDowntime: 0,
      hasDowntime: false,
      downtimeMinutes: 0,
      downtimePercent: 0
    };

    // Essayer de récupérer les données du TRS Manager
    if (window.trsManager) {
      context.trs = window.trsManager.trsValue || 0;
      context.trg = window.trsManager.trgValue || 0;
      context.conformityRate = window.trsManager.qualityValue || 0;
    }

    // Essayer de récupérer les KPI
    const totalProdElement = document.getElementById('totalProduction');
    if (totalProdElement) {
      context.totalProduced = parseInt(totalProdElement.textContent) || 0;
    }

    const conformityElement = document.getElementById('conformityRate');
    if (conformityElement) {
      const value = parseFloat(conformityElement.textContent);
      if (!isNaN(value)) context.conformityRate = value;
    }

    const downtimeElement = document.getElementById('totalDowntime');
    if (downtimeElement) {
      const text = downtimeElement.textContent;
      const match = text.match(/(\d+)/);
      if (match) {
        context.totalDowntime = parseInt(match[1]);
        context.downtimeMinutes = context.totalDowntime;
        context.hasDowntime = context.totalDowntime > 0;
        
        // Calculer le pourcentage (basé sur temps ouverture)
        const heuresOuverture = 16; // 6h-21h
        const tempsOuvertureMin = heuresOuverture * 60;
        context.downtimePercent = (context.totalDowntime / tempsOuvertureMin) * 100;
      }
    }

    return context;
  }

  calculateImpact(context) {
    // Calcul approximatif de l'impact
    // ⬇️ CORRECTION BUG - Utiliser objectif horaire actuel
    const objectifHoraire = window.dashboard?.getCurrentHourlyTarget() || 2400; // unités/heure
    // ⬆️ FIN CORRECTION
    const unitesPerduesParMinute = objectifHoraire / 60;
    return Math.round(context.downtimeMinutes * unitesPerduesParMinute);
  }

  switchToQuickMode() {
    const quickMode = document.getElementById('quickMode');
    const chatMode = document.getElementById('chatMode');
    
    if (quickMode) quickMode.classList.remove('hidden');
    if (chatMode) chatMode.classList.add('hidden');
  }

  showTypingIndicator() {
    const chatList = document.getElementById('chatMessagesList');
    if (!chatList) return;

    const indicator = document.createElement('div');
    indicator.id = 'typingIndicator';
    indicator.className = 'flex justify-start';
    indicator.innerHTML = `
      <div class="bg-gray-100 text-gray-800 px-4 py-3 rounded-lg">
        <div class="flex items-center gap-2">
          <i class="fas fa-robot"></i>
          <div class="flex gap-1">
            <span class="animate-bounce" style="animation-delay: 0s">•</span>
            <span class="animate-bounce" style="animation-delay: 0.2s">•</span>
            <span class="animate-bounce" style="animation-delay: 0.4s">•</span>
          </div>
        </div>
      </div>
    `;
    
    chatList.appendChild(indicator);
    this.scrollToBottom();
  }

  removeTypingIndicator() {
    const indicator = document.getElementById('typingIndicator');
    if (indicator) indicator.remove();
  }

  scrollToBottom() {
    const chatMessages = document.getElementById('chatMessages');
    if (chatMessages) {
      setTimeout(() => {
        chatMessages.scrollTop = chatMessages.scrollHeight;
      }, 100);
    }
  }

  renderActions(actions) {
    if (!actions || actions.length === 0) return '';
    
    const buttons = actions.map(action => 
      `<button class="text-xs bg-white border border-gray-300 px-3 py-1 rounded hover:bg-gray-50 mt-1 mr-1">
        ${this.escapeHtml(action.label)}
      </button>`
    ).join('');
    
    return `<div class="mt-2">${buttons}</div>`;
  }

  renderReferences(references) {
    if (!references || references.length === 0) return '';
    
    const refs = references.map(ref => 
      `<li class="text-xs">📎 ${this.escapeHtml(ref)}</li>`
    ).join('');
    
    return `<div class="mt-2 border-t pt-2"><ul class="space-y-1">${refs}</ul></div>`;
  }

  formatMessage(message) {
    // Convertir le markdown simple en HTML
    return this.escapeHtml(message)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/•/g, '•');
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  initializeKnowledgeBase() {
    // Base de connaissances cosmétique et BPF
    return {
      bpf: {
        hygiene: {
          handWashing: 'Durée minimale 30 secondes avec savon bactéricide',
          frequency: 'Avant entrée zone, après pause, après toilettes',
          dress: 'Blouse, charlotte, sur-chaussures obligatoires'
        },
        documentation: {
          retention: '3 ans minimum après DLU',
          rules: 'Encre indélébile, pas d\'effaceur, dater et signer'
        },
        equipment: {
          cleaning: 'Avant et après chaque production',
          calibration: 'Annuelle ou selon fréquence définie'
        }
      },
      cosmetic: {
        quality: {
          microbiological: 'UFC/g selon type produit',
          physicochemical: 'pH, densité, viscosité selon spec',
          sensory: 'Aspect, odeur, couleur conformes'
        },
        regulations: {
          iso22716: 'BPF cosmétiques',
          ce1223_2009: 'Règlement cosmétiques européen',
          fda: 'FDA Cosmetics USA (si export)'
        }
      },
      production: {
        trs: {
          target: 85,
          worldClass: 90,
          formula: 'Disponibilité × Performance × Qualité / 10000'
        }
      }
    };
  }

  // 🌐 v2.6.7: RECHERCHE WEB INTELLIGENTE POUR SOLUTIONS RÉELLES
  async searchWebSolution(equipment, cause, downtimeDuration) {
    console.log('🌐 [searchWebSolution] Démarrage recherche web');
    console.log(`   Equipment: ${equipment}`);
    console.log(`   Cause: ${cause}`);
    console.log(`   Duration: ${downtimeDuration}min`);
    
    try {
      // Construire une requête de recherche optimisée pour trouver des solutions techniques
      const searchQuery = `${equipment} ${cause} solution dépannage maintenance cosmétique`;
      console.log(`🔍 Requête de recherche: "${searchQuery}"`);
      
      // Utiliser DuckDuckGo Instant Answer API (gratuite, pas de clé API requise)
      const apiUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(searchQuery)}&format=json&no_html=1&skip_disambig=1`;
      
      console.log('🌐 Appel API DuckDuckGo...');
      const response = await fetch(apiUrl);
      
      if (!response.ok) {
        throw new Error(`Erreur API: ${response.status}`);
      }
      
      const data = await response.json();
      console.log('✅ Réponse API reçue:', data);
      
      // Extraire les informations utiles
      let solution = `<div class="web-solution-container">`;
      
      // Si on a un résumé direct
      if (data.Abstract) {
        solution += `
          <div class="bg-green-50 border border-green-200 p-4 rounded-lg mb-4">
            <h4 class="font-bold text-green-800 mb-2">📚 Information Technique</h4>
            <p class="text-green-700">${data.Abstract}</p>
          </div>
        `;
      }
      
      // Afficher les topics reliés (conseils pratiques)
      if (data.RelatedTopics && data.RelatedTopics.length > 0) {
        solution += `
          <div class="bg-blue-50 border border-blue-200 p-4 rounded-lg mb-4">
            <h4 class="font-bold text-blue-800 mb-3">🔧 Solutions et Informations Connexes</h4>
            <ul class="space-y-2">
        `;
        
        // Prendre les 5 premiers résultats pertinents
        const relevantTopics = data.RelatedTopics.slice(0, 5).filter(topic => topic.Text);
        
        for (const topic of relevantTopics) {
          if (topic.Text) {
            solution += `
              <li class="flex items-start gap-2">
                <i class="fas fa-check-circle text-blue-600 mt-1 flex-shrink-0"></i>
                <div>
                  <p class="text-blue-700 text-sm">${topic.Text}</p>
                  ${topic.FirstURL ? `<a href="${topic.FirstURL}" target="_blank" class="text-xs text-blue-500 hover:underline">→ Plus d'infos</a>` : ''}
                </div>
              </li>
            `;
          }
        }
        
        solution += `
            </ul>
          </div>
        `;
      }
      
      // Ajouter des recommandations générales basées sur la cause
      solution += this.generateContextualRecommendations(equipment, cause, downtimeDuration);
      
      solution += `</div>`;
      
      console.log('✅ Solution web construite avec succès');
      return solution;
      
    } catch (error) {
      console.error('❌ Erreur recherche web:', error);
      
      // En cas d'erreur, générer des recommandations basées sur les mots-clés
      console.log('⚠️ Fallback: Génération recommandations contextuelles');
      return this.generateContextualRecommendations(equipment, cause, downtimeDuration);
    }
  }
  
  // 🎯 Générer recommandations contextuelles COMPLÈTES pour TOUS les cas
  generateContextualRecommendations(equipment, cause, duration) {
    console.log('🎯 Génération recommandations contextuelles COMPLÈTES');
    console.log(`   Equipment: ${equipment}, Cause: ${cause}, Duration: ${duration}min`);
    
    let recommendations = `
      <div class="bg-purple-50 border border-purple-200 p-4 rounded-lg mb-4">
        <h4 class="font-bold text-purple-800 mb-3 flex items-center gap-2">
          <i class="fas fa-lightbulb"></i>
          💡 Analyse IA Expert - Solutions Détaillées
        </h4>
        <div class="space-y-4">
    `;
    
    // 🔍 SECTION 1: DIAGNOSTIC INITIAL (TOUJOURS AFFICHÉ)
    recommendations += `
      <div class="bg-white border border-purple-300 p-3 rounded-lg">
        <p class="font-semibold text-purple-800 mb-2 flex items-center gap-2">
          <i class="fas fa-search"></i> 1️⃣ Diagnostic Initial
        </p>
        <div class="text-sm text-purple-700 space-y-1">
          <p><strong>Équipement concerné:</strong> ${equipment}</p>
          <p><strong>Problème identifié:</strong> ${cause}</p>
          <p><strong>Durée de l'arrêt:</strong> ${duration} minutes</p>
          <p><strong>Impact production:</strong> ~${Math.round(duration * 40)} unités perdues</p>
          <p><strong>Niveau d'urgence:</strong> <span class="font-bold ${duration > 30 ? 'text-red-600' : duration > 15 ? 'text-orange-600' : 'text-green-600'}">${duration > 30 ? '🔴 ÉLEVÉ' : duration > 15 ? '🟠 MOYEN' : '🟢 FAIBLE'}</span></p>
        </div>
      </div>
    `;
    
    // 🔧 SECTION 2: ACTIONS IMMÉDIATES (TOUJOURS AFFICHÉ)
    recommendations += `
      <div class="bg-blue-50 border border-blue-300 p-3 rounded-lg">
        <p class="font-semibold text-blue-800 mb-2 flex items-center gap-2">
          <i class="fas fa-tools"></i> 2️⃣ Actions Immédiates Recommandées
        </p>
        <ol class="list-decimal ml-6 text-blue-700 text-sm space-y-1">
          <li><strong>SÉCURITÉ:</strong> Vérifier absence de danger - Appuyer sur arrêt d'urgence si nécessaire</li>
          <li><strong>ISOLATION:</strong> Couper alimentation électrique/pneumatique avant intervention</li>
          <li><strong>INSPECTION VISUELLE:</strong> Observer l'équipement pour signes évidents (fuite, casse, blocage)</li>
          <li><strong>VÉRIFICATION BASIQUE:</strong> Contrôler connexions, capteurs, niveau de produit</li>
          <li><strong>DOCUMENTATION:</strong> Noter observations, photos si possible</li>
        </ol>
      </div>
    `;
    
    // 🎯 SECTION 3: SOLUTIONS SPÉCIFIQUES (SELON MOTS-CLÉS)
    const causeLower = cause.toLowerCase();
    let specificSolutionsFound = false;
    
    recommendations += `
      <div class="bg-green-50 border border-green-300 p-3 rounded-lg">
        <p class="font-semibold text-green-800 mb-2 flex items-center gap-2">
          <i class="fas fa-wrench"></i> 3️⃣ Solutions Techniques Spécifiques
        </p>
        <div class="text-sm text-green-700 space-y-2">
    `;
    
    // Détection intelligente de TOUS les types de problèmes
    const problemsDetected = [];
    
    // Capteurs et électronique
    if (causeLower.includes('capteur') || causeLower.includes('sonde') || causeLower.includes('détecteur')) {
      specificSolutionsFound = true;
      problemsDetected.push('capteur');
      recommendations += `
        <div class="mb-3">
          <p class="font-semibold text-green-800">📡 Problème de capteur/sonde:</p>
          <ul class="list-disc ml-6 mt-1 space-y-0.5">
            <li>Nettoyer la zone de détection du capteur (poussière, produit)</li>
            <li>Vérifier le câblage et les connexions électriques</li>
            <li>Contrôler l'alimentation électrique du capteur (24V généralement)</li>
            <li>Tester avec un multimètre si capteur défaillant</li>
            <li>Vérifier position/alignement du capteur</li>
            <li>Remplacer le capteur si défectueux (avoir pièce de rechange)</li>
            <li>Recalibrer après remplacement</li>
          </ul>
        </div>
      `;
    }
    
    // Trémie et alimentation
    if (causeLower.includes('trémie') || causeLower.includes('silo') || causeLower.includes('réservoir')) {
      specificSolutionsFound = true;
      problemsDetected.push('trémie');
      recommendations += `
        <div class="mb-3">
          <p class="font-semibold text-green-800">🗄️ Problème de trémie/réservoir:</p>
          <ul class="list-disc ml-6 mt-1 space-y-0.5">
            <li>Vérifier le niveau de produit dans la trémie</li>
            <li>Contrôler l'écoulement (pas de voûte, pas de blocage)</li>
            <li>Inspecter les vibromasseurs si présents</li>
            <li>Nettoyer les parois internes si accumulation</li>
            <li>Vérifier les vannes et clapets de vidange</li>
            <li>Contrôler le système de dosage en sortie</li>
          </ul>
        </div>
      `;
    }
    
    // Blocages et obstructions
    if (causeLower.includes('bloqué') || causeLower.includes('figé') || causeLower.includes('coincé') || causeLower.includes('obstru')) {
      specificSolutionsFound = true;
      problemsDetected.push('blocage');
      recommendations += `
        <div class="mb-3">
          <p class="font-semibold text-green-800">🔧 Problème de blocage/obstruction:</p>
          <ul class="list-disc ml-6 mt-1 space-y-0.5">
            <li>Localiser précisément le point de blocage</li>
            <li>Chauffer le produit si figé par température</li>
            <li>Démonter et nettoyer conduits/buses/filtres</li>
            <li>Vérifier viscosité et température du produit</li>
            <li>Contrôler pression d'alimentation</li>
            <li>Inspecter tamis et crépines</li>
          </ul>
        </div>
      `;
    }
    
    // Pompes et systèmes hydrauliques
    if (causeLower.includes('pompe') || causeLower.includes('aspiration') || causeLower.includes('pression')) {
      specificSolutionsFound = true;
      problemsDetected.push('pompe');
      recommendations += `
        <div class="mb-3">
          <p class="font-semibold text-green-800">⚙️ Problème de pompe/aspiration:</p>
          <ul class="list-disc ml-6 mt-1 space-y-0.5">
            <li>Vérifier l'amorçage de la pompe</li>
            <li>Contrôler usure des joints et membranes</li>
            <li>Vérifier étanchéité du circuit (fuites d'air)</li>
            <li>Inspecter clapets anti-retour</li>
            <li>Contrôler niveau dans réservoir source</li>
            <li>Vérifier lubrification des pièces mobiles</li>
            <li>Tester alimentation électrique/pneumatique</li>
          </ul>
        </div>
      `;
    }
    
    // Moteurs et mécanismes
    if (causeLower.includes('moteur') || causeLower.includes('entraînement') || causeLower.includes('courroie') || causeLower.includes('chaîne')) {
      specificSolutionsFound = true;
      problemsDetected.push('moteur');
      recommendations += `
        <div class="mb-3">
          <p class="font-semibold text-green-800">🔌 Problème moteur/entraînement:</p>
          <ul class="list-disc ml-6 mt-1 space-y-0.5">
            <li>Vérifier alimentation électrique du moteur</li>
            <li>Contrôler protection thermique/fusibles</li>
            <li>Inspecter tension des courroies/chaînes</li>
            <li>Vérifier alignement des poulies</li>
            <li>Contrôler lubrification roulements</li>
            <li>Écouter bruits anormaux</li>
            <li>Mesurer consommation électrique</li>
          </ul>
        </div>
      `;
    }
    
    // Fuites et étanchéité
    if (causeLower.includes('fuite') || causeLower.includes('goutte') || causeLower.includes('coulée')) {
      specificSolutionsFound = true;
      problemsDetected.push('fuite');
      recommendations += `
        <div class="mb-3">
          <p class="font-semibold text-green-800">💧 Problème de fuite:</p>
          <ul class="list-disc ml-6 mt-1 space-y-0.5">
            <li>Localiser précisément la source de fuite</li>
            <li>Resserrer raccords et colliers</li>
            <li>Remplacer joints défectueux</li>
            <li>Vérifier usure des garnitures mécaniques</li>
            <li>Contrôler état des tuyaux flexibles</li>
            <li>Nettoyer zone autour de la fuite</li>
          </ul>
        </div>
      `;
    }
    
    // Problèmes électriques
    if (causeLower.includes('électrique') || causeLower.includes('court-circuit') || causeLower.includes('disjoncteur') || causeLower.includes('fusible')) {
      specificSolutionsFound = true;
      problemsDetected.push('électrique');
      recommendations += `
        <div class="mb-3">
          <p class="font-semibold text-green-800">⚡ Problème électrique:</p>
          <ul class="list-disc ml-6 mt-1 space-y-0.5">
            <li>Vérifier état des fusibles et disjoncteurs</li>
            <li>Contrôler connexions électriques (serrage, oxydation)</li>
            <li>Mesurer tensions et continuité avec multimètre</li>
            <li>Inspecter câbles pour coupures/écrasements</li>
            <li>Vérifier armoire électrique pour alarmes</li>
            <li>Contrôler mise à la terre</li>
          </ul>
        </div>
      `;
    }
    
    // Défaillances pneumatiques
    if (causeLower.includes('pneumatique') || causeLower.includes('air comprimé') || causeLower.includes('vérin') || causeLower.includes('valve')) {
      specificSolutionsFound = true;
      problemsDetected.push('pneumatique');
      recommendations += `
        <div class="mb-3">
          <p class="font-semibold text-green-800">💨 Problème pneumatique:</p>
          <ul class="list-disc ml-6 mt-1 space-y-0.5">
            <li>Vérifier pression du réseau d'air (6-8 bars généralement)</li>
            <li>Contrôler FRL (filtre, régulateur, lubrificateur)</li>
            <li>Purger l'eau du système</li>
            <li>Inspecter vérins pour fuites</li>
            <li>Tester électrovannes (bobines, joints)</li>
            <li>Vérifier flexibles pneumatiques</li>
          </ul>
        </div>
      `;
    }
    
    // Qualité produit
    if (causeLower.includes('qualité') || causeLower.includes('défaut') || causeLower.includes('non-conforme') || causeLower.includes('rebut')) {
      specificSolutionsFound = true;
      problemsDetected.push('qualité');
      recommendations += `
        <div class="mb-3">
          <p class="font-semibold text-green-800">🔍 Problème qualité produit:</p>
          <ul class="list-disc ml-6 mt-1 space-y-0.5">
            <li>Identifier précisément le défaut constaté</li>
            <li>Vérifier conformité matières premières (lot, DLC)</li>
            <li>Contrôler paramètres de fabrication (température, vitesse, pression)</li>
            <li>Inspecter propreté des équipements</li>
            <li>Vérifier traçabilité et dossier de lot</li>
            <li>Isoler produits non-conformes</li>
            <li>Informer service Qualité immédiatement</li>
          </ul>
        </div>
      `;
    }
    
    // Nettoyage et maintenance
    if (causeLower.includes('nettoyage') || causeLower.includes('encrassé') || causeLower.includes('sale') || causeLower.includes('maintenance')) {
      specificSolutionsFound = true;
      problemsDetected.push('nettoyage');
      recommendations += `
        <div class="mb-3">
          <p class="font-semibold text-green-800">🧹 Nettoyage/Maintenance:</p>
          <ul class="list-disc ml-6 mt-1 space-y-0.5">
            <li>Suivre procédure de nettoyage validée (SOP)</li>
            <li>Utiliser produits adaptés et homologués</li>
            <li>Respecter temps de contact et rinçage</li>
            <li>Démonter pièces si nécessaire</li>
            <li>Vérifier propreté après nettoyage</li>
            <li>Documenter dans registre de nettoyage</li>
          </ul>
        </div>
      `;
    }
    
    // ⚠️ SI AUCUN MOT-CLÉ DÉTECTÉ: Solutions génériques COMPLÈTES
    if (!specificSolutionsFound) {
      recommendations += `
        <div class="mb-3">
          <p class="font-semibold text-green-800">🔧 Solutions Générales de Dépannage:</p>
          <ul class="list-disc ml-6 mt-1 space-y-0.5">
            <li><strong>Vérifications électriques:</strong> Fusibles, disjoncteurs, connexions, continuité</li>
            <li><strong>Vérifications mécaniques:</strong> Pièces mobiles, usure, lubrification, alignement</li>
            <li><strong>Vérifications hydrauliques/pneumatiques:</strong> Pressions, fuites, filtres</li>
            <li><strong>Vérifications capteurs:</strong> Propreté, position, câblage, fonctionnement</li>
            <li><strong>Paramètres machine:</strong> Vitesse, température, pression selon cahier de réglages</li>
            <li><strong>Matière première:</strong> Qualité, conformité, conditions de stockage</li>
            <li><strong>Propreté:</strong> Nettoyer zone de travail et équipement si nécessaire</li>
            <li><strong>Documentation:</strong> Consulter manuel technique du fabricant</li>
          </ul>
        </div>
      `;
    }
    
    recommendations += `
        </div>
      </div>
    `;
    
    // 📋 SECTION 4: PROCÉDURES DE SÉCURITÉ (TOUJOURS AFFICHÉ)
    recommendations += `
      <div class="bg-orange-50 border border-orange-300 p-3 rounded-lg">
        <p class="font-semibold text-orange-800 mb-2 flex items-center gap-2">
          <i class="fas fa-shield-alt"></i> 4️⃣ Consignes de Sécurité BPF/GMP
        </p>
        <ul class="list-disc ml-6 text-orange-700 text-sm space-y-1">
          <li><strong>Hygiène:</strong> Lavage des mains, tenue propre, gants si nécessaire</li>
          <li><strong>Contamination:</strong> Éviter contact direct produit/peau</li>
          <li><strong>Traçabilité:</strong> Noter toute intervention dans le dossier de lot</li>
          <li><strong>Validation:</strong> Contrôle qualité après redémarrage si arrêt > 15min</li>
          <li><strong>Documentation:</strong> Enregistrer incident dans registre maintenance</li>
        </ul>
      </div>
    `;
    
    // ⏱️ SECTION 5: SELON DURÉE (CONDITIONNEL)
    if (duration > 30) {
      recommendations += `
        <div class="bg-red-50 border border-red-300 p-3 rounded-lg">
          <p class="font-semibold text-red-800 mb-2 flex items-center gap-2">
            <i class="fas fa-exclamation-triangle"></i> ⚠️ Arrêt Prolongé (${duration}min) - Actions Supplémentaires
          </p>
          <ul class="list-disc ml-6 text-red-700 text-sm space-y-1">
            <li><strong>Documentation renforcée:</strong> Rapport d'incident détaillé obligatoire</li>
            <li><strong>Analyse approfondie:</strong> Investigation cause racine nécessaire</li>
            <li><strong>Contrôle qualité:</strong> Vérification produit en cours avant/après arrêt</li>
            <li><strong>Maintenance préventive:</strong> Planifier intervention complète</li>
            <li><strong>Pièces de rechange:</strong> Vérifier stock et commander si nécessaire</li>
            <li><strong>Formation:</strong> Briefing équipe pour éviter récurrence</li>
          </ul>
        </div>
      `;
    } else if (duration > 15) {
      recommendations += `
        <div class="bg-yellow-50 border border-yellow-300 p-3 rounded-lg">
          <p class="font-semibold text-yellow-800 mb-2 flex items-center gap-2">
            <i class="fas fa-clock"></i> Arrêt Modéré (${duration}min) - Points de Vigilance
          </p>
          <ul class="list-disc ml-6 text-yellow-700 text-sm space-y-1">
            <li>Noter observations dans registre de production</li>
            <li>Vérifier qualité produit après redémarrage</li>
            <li>Surveiller si problème se reproduit</li>
          </ul>
        </div>
      `;
    }
    
    // 📞 SECTION 6: CONTACTS D'URGENCE (TOUJOURS AFFICHÉ)
    recommendations += `
        </div>
        
        <div class="mt-4 p-3 bg-indigo-50 border border-indigo-300 rounded-lg">
          <p class="font-bold text-indigo-800 mb-2 flex items-center gap-2">
            <i class="fas fa-phone-alt"></i> 📞 Contacts et Assistance
          </p>
          <div class="grid grid-cols-3 gap-2 text-sm">
            <div class="bg-white p-2 rounded border border-indigo-200">
              <p class="font-semibold text-indigo-900">🔧 MAINTENANCE</p>
              <p class="text-indigo-700">Poste 2345</p>
            </div>
            <div class="bg-white p-2 rounded border border-indigo-200">
              <p class="font-semibold text-indigo-900">🔍 QUALITÉ</p>
              <p class="text-indigo-700">Poste 1234</p>
            </div>
            <div class="bg-white p-2 rounded border border-indigo-200">
              <p class="font-semibold text-indigo-900">🚨 URGENCE</p>
              <p class="text-indigo-700">Poste 9999</p>
            </div>
          </div>
          <p class="text-xs text-indigo-600 mt-2">
            💡 <strong>Astuce:</strong> Prendre photos avant/après intervention pour documentation
          </p>
        </div>
      </div>
    `;
    
    console.log(`✅ Recommandations générées - Problèmes détectés: ${problemsDetected.length > 0 ? problemsDetected.join(', ') : 'générique'}`);
    
    return recommendations;
  }

  // Méthode publique pour ouvrir le chat avec contexte d'arrêt
  openWithDowntimeContext(justification) {
    console.log('🧠 Ouverture chat IA avec contexte arrêt:', justification);
    
    // Vider l'historique précédent
    const chatList = document.getElementById('chatMessagesList');
    if (chatList) {
      chatList.innerHTML = '';
    }
    
    // 🔧 ADAPTER FORMAT JUSTIFICATIONS MULTIPLES
    // Le système multi-downtime envoie: {justifications: [{equipment, cause, duration}]}
    // L'IA chat attend: {category, cause, downtime}
    let category = justification.category || 'équipement';
    let cause = justification.cause || 'problème technique';
    let downtime = justification.downtime || 0;
    
    if (justification.justifications && Array.isArray(justification.justifications) && justification.justifications.length > 0) {
      // Utiliser la PREMIÈRE justification (ou celle avec la plus longue durée)
      const mainJustification = justification.justifications.reduce((prev, current) => 
        (current.duration > prev.duration) ? current : prev
      );
      
      console.log('🔄 Adaptation format justifications multiples pour chat IA:', {
        original: justification.justifications,
        mainJustification: mainJustification
      });
      
      // Adapter au format attendu
      category = mainJustification.equipment || 'équipement';  // equipment → category
      cause = mainJustification.cause || 'problème technique';
      downtime = justification.downtime || mainJustification.duration || 0;
      
      console.log('✅ Contexte chat IA adapté:', { category, cause, downtime });
    } else {
      console.warn('⚠️ Format justification ancien ou invalide, utilisation directe');
    }
    
    // 🆕 PRIORITÉ: Chercher solution enrichie dans la base de données
    let enrichedSolution = null;
    if (typeof window.getAISolution === 'function') {
      enrichedSolution = window.getAISolution(cause);
      console.log('🔍 Recherche solution enrichie pour:', cause);
      console.log('📚 Résultat:', enrichedSolution ? 'TROUVÉ' : 'Non trouvé - fallback solution par défaut');
    }
    
    // Simuler que l'utilisateur a posé la question
    this.addUserMessage(`${category}: ${cause} (${downtime} min d'arrêt)`);
    
    // Si solution enrichie trouvée, l'afficher immédiatement
    if (enrichedSolution) {
      console.log('✅ Utilisation solution enrichie de la base de données');
      this.showTypingIndicator();
      setTimeout(() => {
        this.removeTypingIndicator();
        
        // Générer réponse enrichie avec contexte complet
        let response = `<div class="enriched-ai-response">`;
        response += `<div class="bg-purple-50 border-l-4 border-purple-500 p-4 mb-4">`;
        response += `<h3 class="text-lg font-bold text-purple-800 mb-2 flex items-center gap-2">`;
        response += `<i class="fas fa-brain"></i> Diagnostic IA Expert - Solution Complète`;
        response += `</h3>`;
        response += `<div class="text-sm text-purple-700">`;
        response += `<p><strong>Équipement:</strong> ${category}</p>`;
        response += `<p><strong>Cause:</strong> ${cause}</p>`;
        response += `<p><strong>Durée arrêt:</strong> ${downtime} minutes</p>`;
        response += `<p><strong>Impact estimé:</strong> ~${Math.round(downtime * 40)} unités perdues</p>`;
        response += `</div></div>`;
        
        // Utiliser la fonction de formatage enrichie (passer cause pour logs)
        if (typeof window.formatAISolution === 'function') {
          response += window.formatAISolution(enrichedSolution, cause);
        }
        
        response += `</div>`;
        
        this.addAIMessage(response);
      }, 800);
      
      return; // Ne pas utiliser l'ancien système
    }
    
    // 🌐 v2.6.7: RECHERCHE WEB INTELLIGENTE - Solution RÉELLE depuis Internet
    console.log('🌐 Solution enrichie non trouvée - lancement recherche web intelligente');
    console.log('🔍 Recherche pour:', `${category} ${cause}`);
    
    this.showTypingIndicator();
    
    // 🚀 RECHERCHE WEB ASYNCHRONE
    this.searchWebSolution(category, cause, downtime)
      .then(webSolution => {
        this.removeTypingIndicator();
        
        // Construire réponse avec résultats web
        let response = `<div class="enriched-ai-response">`;
        response += `<div class="bg-blue-50 border-l-4 border-blue-500 p-4 mb-4">`;
        response += `<h3 class="text-lg font-bold text-blue-800 mb-2 flex items-center gap-2">`;
        response += `<i class="fas fa-globe"></i> Solution Expert - Recherche Web Intelligente`;
        response += `</h3>`;
        response += `<div class="text-sm text-blue-700">`;
        response += `<p><strong>Équipement:</strong> ${category}</p>`;
        response += `<p><strong>Cause:</strong> ${cause}</p>`;
        response += `<p><strong>Durée arrêt:</strong> ${downtime} minutes</p>`;
        response += `<p><strong>Impact estimé:</strong> ~${Math.round(downtime * 40)} unités perdues</p>`;
        response += `<p class="mt-2 text-blue-600"><em>🌐 Solution trouvée via recherche web spécialisée</em></p>`;
        response += `</div></div>`;
        
        // Afficher la solution web
        response += webSolution;
        response += `</div>`;
        
        this.addAIMessage(response);
      })
      .catch(error => {
        this.removeTypingIndicator();
        console.error('❌ Erreur recherche web:', error);
        
        // Fallback en cas d'erreur
        let response = `<div class="enriched-ai-response">`;
        response += `<div class="bg-red-50 border border-red-300 p-4 rounded-lg">`;
        response += `<p class="text-red-800 font-semibold">⚠️ Erreur lors de la recherche web.</p>`;
        response += `<p class="text-red-700 mt-2">Actions immédiates recommandées:</p>`;
        response += `<ol class="list-decimal ml-6 mt-2 text-red-700">`;
        response += `<li>Appuyer sur ARRÊT D'URGENCE si danger</li>`;
        response += `<li>Vérifier alimentation électrique/pneumatique</li>`;
        response += `<li>Inspecter visuellement équipement: ${category}</li>`;
        response += `<li>Appeler MAINTENANCE: Poste 2345</li>`;
        response += `<li>Consulter documentation technique du fabricant</li>`;
        response += `</ol>`;
        response += `<p class="text-xs text-red-600 mt-3">Cause spécifique: ${cause}</p>`;
        response += `</div></div>`;
        
        this.addAIMessage(response);
      });
  }
  
  // Méthode pour forcer un intent spécifique
  async processMessageWithForceIntent(message, forceIntent) {
    this.showTypingIndicator();
    
    const context = this.getProductionContext();
    if (this.currentContext) {
      // Enrichir avec le contexte de justification
      context.justification = this.currentContext;
      context.hasDowntime = true;
      context.downtimeMinutes = this.currentContext.downtime || 0;
    }
    
    await new Promise(resolve => setTimeout(resolve, 800));
    
    const response = this.generateResponse(message, forceIntent, context);
    
    this.removeTypingIndicator();
    this.addAIMessage(response);
  }
}

/**
 * Fonction d'initialisation du module ES6
 * Crée l'instance globale et maintient la backward compatibility
 */
export function initCosmeticChat() {
  console.log('✅ Module Chat IA Cosmétique ES6 initialisé');
  
  // Créer l'instance
  const chatInstance = new CosmeticAIChat();
  
  // Backward compatibility : exposer globalement
  if (typeof window !== 'undefined') {
    window.cosmeticAIChat = chatInstance;
    window.CosmeticAIChat = CosmeticAIChat;
  }
  
  return chatInstance;
}

/**
 * API publique du module
 */
export const cosmeticChatAPI = {
  init: initCosmeticChat,
  CosmeticAIChat: CosmeticAIChat,
  version: '2.0'
};
