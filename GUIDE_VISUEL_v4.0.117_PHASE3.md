# 🎨 GUIDE VISUEL v4.0.117 Phase 3 - Interface Modal Colorée

## 📅 Date
**2025-11-08**

---

## 🖼️ APERÇU DE L'INTERFACE

### **MODAL DE JUSTIFICATION - NOUVELLE INTERFACE**

```
╔════════════════════════════════════════════════════════════════════╗
║  🎯 Sélectionnez la cause de l'arrêt                          ✖   ║
║  🔴 Arrêts Non Planifiés (Impact TRS ✓) | 🟢 Arrêts Planifiés (Impact TRS ✗)  ║
╠════════════════════════════════════════════════════════════════════╣
║                                                                    ║
║  ┌─────────────────────────────────────────────────────────────┐  ║
║  │ ⚠️  ARRÊTS NON PLANIFIÉS             [Impact TRS ✓]        │  ║
║  ├─────────────────────────────────────────────────────────────┤  ║
║  │                                                             │  ║
║  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │  ║
║  │  │ ⚙️  Panne     │  │ 🔴 Défaut     │  │ 📦 Pénurie   │     │  ║
║  │  │   machine     │  │   qualité     │  │   matière    │     │  ║
║  │  └──────────────┘  └──────────────┘  └──────────────┘     │  ║
║  │                                                             │  ║
║  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │  ║
║  │  │ ⚡ Coupure    │  │ 🛑 Arrêt      │  │ 🧰 Réglage   │     │  ║
║  │  │   électrique  │  │   d'urgence   │  │   non planif │     │  ║
║  │  └──────────────┘  └──────────────┘  └──────────────┘     │  ║
║  │                                                             │  ║
║  │  ... (9 autres causes non planifiées)                      │  ║
║  │                                                             │  ║
║  └─────────────────────────────────────────────────────────────┘  ║
║                                                                    ║
║  ┌─────────────────────────────────────────────────────────────┐  ║
║  │ ✅  ARRÊTS PLANIFIÉS                 [Impact TRS ✗]        │  ║
║  ├─────────────────────────────────────────────────────────────┤  ║
║  │                                                             │  ║
║  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │  ║
║  │  │ 🔧 Maintenance│  │ 🔄 Changement│  │ ☕ Pause      │     │  ║
║  │  │   préventive  │  │   de lot     │  │   réglementaire   │  ║
║  │  └──────────────┘  └──────────────┘  └──────────────┘     │  ║
║  │                                                             │  ║
║  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │  ║
║  │  │ 🎓 Formation  │  │ 🧹 Nettoyage │  │ 📋 Réunion   │     │  ║
║  │  │   opérateur   │  │   planifié   │  │   équipe     │     │  ║
║  │  └──────────────┘  └──────────────┘  └──────────────┘     │  ║
║  │                                                             │  ║
║  │  ... (12 autres causes planifiées)                         │  ║
║  │                                                             │  ║
║  └─────────────────────────────────────────────────────────────┘  ║
║                                                                    ║
╚════════════════════════════════════════════════════════════════════╝
```

---

## 🎨 CODE COULEUR

### **🔴 SECTION ROUGE : ARRÊTS NON PLANIFIÉS**
- **Bordure gauche** : Rouge vif (`border-red-600`)
- **Fond** : Rouge très clair (`bg-red-50`)
- **Titre** : Rouge foncé (`text-red-700`)
- **Badge** : Fond rouge clair avec texte rouge foncé (`bg-red-100 text-red-800`)
- **Boutons** :
  - Fond blanc avec hover rouge clair (`hover:bg-red-100`)
  - Bordure rouge (`border-red-300 hover:border-red-500`)

**Signification** : 
- ⚠️ **Ces arrêts sont des PERTES RÉELLES**
- ✅ **Impact TRS ✓** : Quand justifiés, ils sont RETIRÉS du calcul TRS
- 📊 **TRS augmente** quand on justifie ces arrêts

### **🟢 SECTION VERTE : ARRÊTS PLANIFIÉS**
- **Bordure gauche** : Vert vif (`border-green-600`)
- **Fond** : Vert très clair (`bg-green-50`)
- **Titre** : Vert foncé (`text-green-700`)
- **Badge** : Fond vert clair avec texte vert foncé (`bg-green-100 text-green-800`)
- **Boutons** :
  - Fond blanc avec hover vert clair (`hover:bg-green-100`)
  - Bordure verte (`border-green-300 hover:border-green-500`)

**Signification** :
- ✅ **Ces arrêts sont NORMAUX**
- ❌ **Impact TRS ✗** : Quand justifiés, ils RESTENT dans le calcul TRS
- 📊 **TRS stable** (mais TRG augmente) quand on justifie ces arrêts

---

## 📋 LISTE COMPLÈTE DES CAUSES PAR SECTION

### **🔴 SECTION ROUGE : 15 ARRÊTS NON PLANIFIÉS**

| Icône | Cause | Description |
|-------|-------|-------------|
| ⚙️ | Panne machine | Défaillance mécanique imprévue |
| 🔴 | Défaut qualité | Non-conformité produit détectée |
| 📦 | Pénurie matière première | Rupture stock matière |
| ⚡ | Coupure électrique | Perte alimentation électrique |
| 🛑 | Arrêt d'urgence | Activation bouton d'urgence |
| 🧰 | Réglage non planifié | Ajustement imprévu nécessaire |
| 🌡️ | Problème température | Température hors limites |
| 💧 | Fuite fluide | Fuite huile/eau/air comprimé |
| 👷 | Absence personnel | Opérateur manquant imprévu |
| 🔊 | Bruit anormal | Bruit suspect nécessitant arrêt |
| 💨 | Problème ventilation | Ventilation défaillante |
| 🔥 | Surchauffe équipement | Équipement trop chaud |
| ⚠️ | Capteur défaillant | Capteur ne fonctionne plus |
| 🚨 | Alarme système | Alarme déclenchée imprévue |
| 🆘 | Incident sécurité | Incident nécessitant arrêt immédiat |

### **🟢 SECTION VERTE : 18 ARRÊTS PLANIFIÉS**

| Icône | Cause | Description |
|-------|-------|-------------|
| 🔧 | Maintenance préventive | Maintenance planifiée |
| 🔄 | Changement de lot | Changement production planifié |
| ☕ | Pause réglementaire | Pause légale opérateur |
| 🎓 | Formation opérateur | Formation planifiée |
| 🧹 | Nettoyage planifié | Nettoyage périodique |
| 📋 | Réunion équipe | Réunion planifiée |
| 🔬 | Contrôle qualité | Inspection qualité planifiée |
| 🏭 | Démarrage production | Démarrage début de poste |
| 🛑 | Fin de production | Arrêt fin de poste |
| 🍽️ | Pause déjeuner | Pause repas |
| 🛠️ | Changement outillage | Changement outil planifié |
| 📦 | Réapprovisionnement | Approvisionnement matière |
| 🔌 | Test équipement | Test périodique équipement |
| 📊 | Audit production | Audit planifié |
| 🧪 | Essai nouveau produit | Test nouveau produit |
| 🏷️ | Étiquetage | Étiquetage production |
| 📸 | Documentation | Documentation processus |
| 🚛 | Attente expédition | Attente enlèvement produits |

---

## 🔄 PARCOURS UTILISATEUR DÉTAILLÉ

### **Étape 1 : Opérateur clique "Justifier arrêt"**
```
Tableau de bord → Cellule arrêt (rouge clignotant) → Clic
```

### **Étape 2 : Modal s'ouvre avec 2 sections colorées**
```
┌─────────────────────────────────────────┐
│ NOUVEAU ! Plus besoin de choisir        │
│ d'abord la catégorie d'équipement       │
│                                         │
│ On voit DIRECTEMENT toutes les causes   │
│ organisées par impact TRS               │
└─────────────────────────────────────────┘
```

### **Étape 3 : Opérateur choisit la cause**

**Scénario A : Panne réelle (Non Planifié)**
```
Opérateur voit la SECTION ROUGE en haut
→ Comprend immédiatement : "Ces arrêts sont des pertes"
→ Voit le badge "Impact TRS ✓"
→ Sélectionne "⚙️ Panne machine"
→ Badge rouge indique clairement l'impact
```

**Scénario B : Changement normal (Planifié)**
```
Opérateur voit la SECTION VERTE en bas
→ Comprend immédiatement : "Ces arrêts sont normaux"
→ Voit le badge "Impact TRS ✗"
→ Sélectionne "🔄 Changement de lot"
→ Badge vert indique que c'est une opération normale
```

### **Étape 4 : Saisie de la durée**
```
Modal durée s'ouvre (identique à avant)
→ Opérateur saisit la durée (ex: 15 min)
→ Confirme
```

### **Étape 5 : Justification enregistrée**
```
Backend détecte automatiquement le type depuis la cause
→ Si "Panne machine" → type='unplanned' → impactTRS=true
→ Si "Changement de lot" → type='planned' → impactTRS=false

Sauvegarde dans localStorage + DB avec type
```

### **Étape 6 : Recalcul des métriques**
```
production-chart.js lit le type
→ Si type='unplanned' → TRS recalculé SANS cet arrêt ✓
→ Si type='planned' → TRS recalculé AVEC cet arrêt ✗
→ TRG recalculé SANS cet arrêt (pour tous types) ✓
```

---

## 📊 COMPARAISON AVANT/APRÈS

### **AVANT Phase 3**
```
┌─────────────────────────────┐
│ Sélectionnez l'équipement   │
├─────────────────────────────┤
│                             │
│  Moteur principal           │
│  Bande transporteuse        │
│  Robot de palettisation     │
│  Système hydraulique        │
│  ...                        │
│                             │
└─────────────────────────────┘
              ↓
┌─────────────────────────────┐
│ Causes d'arrêt              │
│ Équipement: Moteur          │
├─────────────────────────────┤
│                             │
│  Panne moteur               │
│  Surchauffe moteur          │
│  Défaut roulement           │
│  ...                        │
│                             │
└─────────────────────────────┘
```

**Problèmes** :
- ❌ Pas de distinction visuelle planifié/non planifié
- ❌ 2 étapes nécessaires
- ❌ Pas d'indication impact TRS
- ❌ Opérateur doit deviner l'impact

### **APRÈS Phase 3**
```
┌──────────────────────────────────────────┐
│ 🎯 Sélectionnez la cause de l'arrêt      │
│ 🔴 Non Planifiés (TRS ✓) | 🟢 Planifiés (TRS ✗) │
├──────────────────────────────────────────┤
│                                          │
│ ┌────────────────────────────────────┐   │
│ │ ⚠️ ARRÊTS NON PLANIFIÉS [TRS ✓]    │   │
│ │                                    │   │
│ │ ⚙️ Panne  🔴 Défaut  📦 Pénurie   │   │
│ │ ⚡ Coupure 🛑 Urgence 🧰 Réglage   │   │
│ │ ...                                │   │
│ └────────────────────────────────────┘   │
│                                          │
│ ┌────────────────────────────────────┐   │
│ │ ✅ ARRÊTS PLANIFIÉS     [TRS ✗]    │   │
│ │                                    │   │
│ │ 🔧 Maintenance 🔄 Changement lot   │   │
│ │ ☕ Pause       🎓 Formation        │   │
│ │ ...                                │   │
│ └────────────────────────────────────┘   │
│                                          │
└──────────────────────────────────────────┘
```

**Avantages** :
- ✅ Distinction visuelle IMMÉDIATE (rouge vs vert)
- ✅ 1 seule étape (sélection directe)
- ✅ Badges explicites "Impact TRS ✓/✗"
- ✅ Opérateur comprend l'impact de son choix

---

## 🎓 MESSAGE PÉDAGOGIQUE POUR LES OPÉRATEURS

### **Que signifie "Impact TRS" ?**

**TRS = Taux de Rendement Synthétique**
- 📊 Indicateur de **performance de la machine**
- 🎯 Objectif : Mesurer l'efficacité RÉELLE (hors opérations normales)

### **🔴 Impact TRS ✓ (Arrêts Non Planifiés)**
```
Ces arrêts sont des PERTES RÉELLES de production
→ Pannes, défauts, pénuries, incidents
→ Quand vous les justifiez, ils sont RETIRÉS du calcul TRS
→ Le TRS AUGMENTE (vous prouvez que ce n'est pas la faute de la machine)

Exemple :
- Arrêt 15 min non justifié → TRS pénalisé
- Justification "Panne machine" → TRS recalculé SANS ces 15 min
- Résultat : TRS augmente de 75% à 85%
```

### **🟢 Impact TRS ✗ (Arrêts Planifiés)**
```
Ces arrêts sont des OPÉRATIONS NORMALES
→ Maintenance, changements, pauses, formations
→ Quand vous les justifiez, ils RESTENT dans le calcul TRS
→ Le TRS RESTE STABLE (ce sont des opérations nécessaires)

Exemple :
- Arrêt 10 min pour changement de lot
- Justification "Changement de lot" → TRS calculé AVEC ces 10 min
- Résultat : TRS stable à 85% (opération normale acceptée)
```

---

## 🚀 DÉPLOIEMENT

**URL Test** : https://3000-ierprbfq6qeygjyoxqgpf-de59bda9.sandbox.novita.ai

**Instructions** :
1. Ouvrir l'URL dans un navigateur
2. Créer un arrêt (ex: 15 min dans une cellule)
3. Cliquer sur "Justifier arrêt"
4. **Observer** : 2 sections colorées apparaissent
5. **Tester** : Sélectionner une cause rouge puis une cause verte
6. **Vérifier** : Les calculs TRS/TRG se mettent à jour correctement

---

## 📝 CONCLUSION

Phase 3 transforme l'interface de justification en un **outil pédagogique** qui aide les opérateurs à :
- ✅ **Comprendre** la différence entre arrêts planifiés et non planifiés
- ✅ **Visualiser** l'impact de leurs justifications sur le TRS
- ✅ **Choisir** plus rapidement grâce à la classification claire
- ✅ **Améliorer** la qualité des données collectées

**Prochaine étape** : Tests fonctionnels (Phase 4 - Task 7) pour valider les 3 scénarios.
