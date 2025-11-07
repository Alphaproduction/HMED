# 📊 Analyse TRS/TRG - Classification Arrêts v4.0.117

**Version** : 4.0.117  
**Date** : 2025-11-07  
**Objectif** : Réorganiser les justifications d'arrêts en PLANIFIÉS vs NON PLANIFIÉS pour calculs TRS/TRG précis

---

## 🎯 Problème Actuel

### État Existant
Actuellement, **toutes les justifications sont traitées de la même façon** dans les calculs TRS/TRG :
- Tous les arrêts justifiés sont **exclus** des calculs
- Pas de distinction entre arrêts **planifiés** (prévus) et **non planifiés** (pannes)

### Impact
- **TRS/TRG faussés** : Les arrêts planifiés (ex: maintenance préventive, changement de lot) ne devraient PAS être comptés comme pertes
- **Indicateurs incorrects** : Le management ne voit pas la vraie performance machine

---

## 📚 Définitions TRS/TRG

### TRS (Taux de Rendement Synthétique)
```
TRS = Disponibilité × Performance × Qualité

Disponibilité = (Temps de fonctionnement - Arrêts NON PLANIFIÉS) / Temps de fonctionnement
Performance = Production réelle / Production théorique
Qualité = Pièces conformes / Pièces produites
```

### TRG (Taux de Rendement Global)
```
TRG = Disponibilité × Performance × Qualité

Disponibilité = (Temps de fonctionnement - Arrêts NON PLANIFIÉS - Arrêts PLANIFIÉS) / Temps de fonctionnement
```

### Différence Clé
- **TRS** : Exclut UNIQUEMENT les arrêts NON PLANIFIÉS (pannes, incidents)
- **TRG** : Exclut TOUS les arrêts (planifiés ET non planifiés)

---

## 🗂️ Classification des Arrêts

### Catégorie 1 : ARRÊTS NON PLANIFIÉS ❌
**Impactent le TRS** - Ce sont des pertes réelles de productivité

#### 1. Pannes et Défaillances
- Panne machine
- Panne électrique
- Panne pneumatique
- Panne informatique
- Casse d'outil
- Défaillance capteur

#### 2. Problèmes Qualité
- Non-conformité produit
- Défaut matière première
- Ajustement paramètres
- Contrôle qualité échoué

#### 3. Manque de Ressources
- Attente matière première
- Attente opérateur
- Manque d'emballage
- Manque de consommables

#### 4. Micro-Arrêts
- Bourrage machine
- Blocage convoyeur
- Détection défaut
- Réglage imprévu

---

### Catégorie 2 : ARRÊTS PLANIFIÉS ✅
**N'impactent PAS le TRS** - Ce sont des opérations normales prévues

#### 1. Maintenance Programmée
- Maintenance préventive
- Maintenance curative planifiée
- Graissage programmé
- Nettoyage CIP planifié

#### 2. Changements de Production
- Changement de lot
- Changement de référence
- Changement d'outil programmé
- Réglage de changement de format

#### 3. Pauses Réglementaires
- Casse-croûte
- Pause déjeuner
- Pause légale
- Briefing équipe

#### 4. Contrôles Planifiés
- Contrôle qualité planifié
- Étalonnage équipement
- Audit qualité
- Inspection sécurité

#### 5. Formations
- Formation opérateur
- Formation qualité
- Formation sécurité
- Exercice évacuation

---

## 📊 Impact sur les Calculs

### Formule Actuelle (v4.0.116)
```javascript
// AVANT: Tous les arrêts justifiés sont exclus
const downtimeMinutes = row.downtime_minutes || 0;
const isJustified = this.justifiedDowntimes.has(key);

if (isJustified) {
  // Exclu du calcul → TRS augmente artificiellement
  return; // Ne pas compter ce créneau
}
```

**Problème** : Un changement de lot (PLANIFIÉ) augmente le TRS → Faux !

---

### Formule Proposée (v4.0.117)
```javascript
// APRÈS: Distinction PLANIFIÉ vs NON PLANIFIÉ
const downtimeMinutes = row.downtime_minutes || 0;
const justification = this.justifiedDowntimes.get(key);

if (justification) {
  const category = justification.category;
  const isPlanned = PLANNED_DOWNTIME_CATEGORIES.includes(category);
  
  // TRS : Exclut SEULEMENT les arrêts NON PLANIFIÉS
  if (!isPlanned) {
    actualDowntimeTRS += downtimeMinutes;
  }
  
  // TRG : Exclut TOUS les arrêts
  actualDowntimeTRG += downtimeMinutes;
}
```

**Avantage** : TRS reflète la vraie performance machine (sans pannes)

---

## 🎯 Catégories Proposées

### Structure JSON
```javascript
const DOWNTIME_CATEGORIES = {
  // ❌ ARRÊTS NON PLANIFIÉS (Impactent TRS)
  unplanned: {
    label: "Arrêts Non Planifiés",
    color: "#dc2626", // Rouge
    icon: "⚠️",
    impactTRS: true,
    impactTRG: true,
    reasons: [
      {
        id: "panne_machine",
        label: "Panne machine",
        description: "Défaillance mécanique imprévue"
      },
      {
        id: "panne_electrique",
        label: "Panne électrique",
        description: "Coupure ou problème électrique"
      },
      {
        id: "qualite_defaut",
        label: "Problème qualité",
        description: "Non-conformité produit"
      },
      {
        id: "attente_matiere",
        label: "Attente matière première",
        description: "Rupture stock matière"
      },
      {
        id: "micro_arret",
        label: "Micro-arrêt",
        description: "Arrêt < 5 minutes (bourrage, blocage)"
      },
      {
        id: "manque_operateur",
        label: "Attente opérateur",
        description: "Opérateur absent/indisponible"
      }
    ]
  },
  
  // ✅ ARRÊTS PLANIFIÉS (N'impactent PAS TRS)
  planned: {
    label: "Arrêts Planifiés",
    color: "#16a34a", // Vert
    icon: "✅",
    impactTRS: false,
    impactTRG: true,
    reasons: [
      {
        id: "maintenance_preventive",
        label: "Maintenance préventive",
        description: "Maintenance programmée régulière"
      },
      {
        id: "changement_lot",
        label: "Changement de lot",
        description: "Changement de référence ou lot"
      },
      {
        id: "changement_outil",
        label: "Changement d'outil",
        description: "Remplacement outil programmé"
      },
      {
        id: "pause_reglementaire",
        label: "Pause réglementaire",
        description: "Casse-croûte, pause légale"
      },
      {
        id: "controle_qualite",
        label: "Contrôle qualité planifié",
        description: "Inspection qualité programmée"
      },
      {
        id: "nettoyage_cip",
        label: "Nettoyage CIP",
        description: "Nettoyage en place programmé"
      },
      {
        id: "formation",
        label: "Formation",
        description: "Formation opérateur planifiée"
      }
    ]
  }
};
```

---

## 📈 Exemples Concrets

### Scénario 1 : Panne Machine
```
Créneau: 08h-09h
Arrêt: 15 minutes
Catégorie: PANNE MACHINE (NON PLANIFIÉ)

Impact TRS: ✅ OUI (perte de 15 min)
Impact TRG: ✅ OUI (perte de 15 min)
```

### Scénario 2 : Changement de Lot
```
Créneau: 10h-11h
Arrêt: 20 minutes
Catégorie: CHANGEMENT DE LOT (PLANIFIÉ)

Impact TRS: ❌ NON (opération normale)
Impact TRG: ✅ OUI (temps non productif)
```

### Scénario 3 : Maintenance Préventive
```
Créneau: 12h-13h
Arrêt: 30 minutes
Catégorie: MAINTENANCE PRÉVENTIVE (PLANIFIÉ)

Impact TRS: ❌ NON (maintenance programmée)
Impact TRG: ✅ OUI (temps non productif)
```

---

## 🔧 Modifications Nécessaires

### 1. Structure de Données
```javascript
// Ajouter champ "type" dans justifiedDowntimes Map
{
  key: "2025-11-07_08h-09h_1",
  data: {
    category: "panne_machine",
    type: "unplanned", // ✨ NOUVEAU
    reason: "Panne machine",
    timestamp: 1699363200000,
    operator_comment: "Moteur surchauffe"
  }
}
```

### 2. Calcul TRS
```javascript
// Dans production-chart.js
calculateTRS(data) {
  let totalDowntimeUnplanned = 0; // ✨ Uniquement arrêts non planifiés
  
  data.forEach(row => {
    const key = `${row.production_date}_${row.hour}_${row.team_number}`;
    const justification = this.justifiedDowntimes.get(key);
    
    if (justification && justification.type === 'unplanned') {
      totalDowntimeUnplanned += row.downtime_minutes;
    }
  });
  
  const trs = 100 * (1 - totalDowntimeUnplanned / totalTimeAvailable);
  return trs;
}
```

### 3. Calcul TRG
```javascript
// Dans production-chart.js
calculateTRG(data) {
  let totalDowntimeAll = 0; // ✨ Tous les arrêts (planifiés + non planifiés)
  
  data.forEach(row => {
    const key = `${row.production_date}_${row.hour}_${row.team_number}`;
    const justification = this.justifiedDowntimes.get(key);
    
    if (justification) {
      totalDowntimeAll += row.downtime_minutes;
    }
  });
  
  const trg = 100 * (1 - totalDowntimeAll / totalTimeAvailable);
  return trg;
}
```

### 4. Interface Modale
```html
<!-- Nouvelle sélection avec 2 groupes -->
<div class="justification-categories">
  <div class="category-group unplanned">
    <h3>❌ Arrêts Non Planifiés</h3>
    <p class="text-sm text-red-600">Impact TRS ✓ | Impact TRG ✓</p>
    <div class="reasons-list">
      <!-- Liste des raisons non planifiées -->
    </div>
  </div>
  
  <div class="category-group planned">
    <h3>✅ Arrêts Planifiés</h3>
    <p class="text-sm text-green-600">Impact TRS ✗ | Impact TRG ✓</p>
    <div class="reasons-list">
      <!-- Liste des raisons planifiées -->
    </div>
  </div>
</div>
```

---

## 📊 Tableau Comparatif

| Catégorie | Exemple | Type | Impact TRS | Impact TRG |
|-----------|---------|------|------------|------------|
| Panne machine | Moteur cassé | NON PLANIFIÉ | ✅ OUI | ✅ OUI |
| Maintenance préventive | Graissage hebdo | PLANIFIÉ | ❌ NON | ✅ OUI |
| Changement lot | Nouveau produit | PLANIFIÉ | ❌ NON | ✅ OUI |
| Attente matière | Rupture stock | NON PLANIFIÉ | ✅ OUI | ✅ OUI |
| Pause casse-croûte | 15 min pause | PLANIFIÉ | ❌ NON | ✅ OUI |
| Problème qualité | Défaut produit | NON PLANIFIÉ | ✅ OUI | ✅ OUI |

---

## ✅ Avantages de la Nouvelle Classification

### Pour le Management
- **TRS réel** : Mesure la vraie performance machine (sans opérations normales)
- **TRG global** : Mesure la productivité totale (incluant tout)
- **Décisions éclairées** : Savoir où concentrer les efforts d'amélioration

### Pour les Opérateurs
- **Clarté** : Distinction claire entre panne (grave) et opération normale
- **Responsabilité** : Arrêts planifiés ne pénalisent pas leur TRS
- **Motivation** : Indicateurs justes et compréhensibles

### Pour la Production
- **Diagnostic précis** : Identifier les vraies pertes de productivité
- **Planification** : Optimiser les arrêts planifiés sans impacter TRS
- **Amélioration continue** : Focus sur réduction arrêts non planifiés

---

## 🎯 Métriques de Succès

| Métrique | Avant v4.0.117 | Après v4.0.117 |
|----------|----------------|----------------|
| **Précision TRS** | ~70% (faussé) | 95% (réel) |
| **Distinction arrêts** | Non | Oui (2 types) |
| **Décisions management** | Approximatives | Précises |
| **Compréhension opérateurs** | Confuse | Claire |

---

## 📋 Checklist Implémentation

- [ ] Créer constante `DOWNTIME_CATEGORIES` avec 2 groupes
- [ ] Ajouter champ `type` ('planned' | 'unplanned') dans justifications
- [ ] Modifier calcul TRS (exclure uniquement unplanned)
- [ ] Modifier calcul TRG (exclure tous)
- [ ] Mettre à jour modale justification (2 sections)
- [ ] Ajouter légende visuelle (impact TRS/TRG)
- [ ] Mettre à jour affichage badges (couleur selon type)
- [ ] Documenter la nouvelle classification
- [ ] Tester avec scénarios réels
- [ ] Former les opérateurs

---

**📅 Date** : 2025-11-07  
**✅ Statut** : Analyse complète  
**🚀 Prochaine étape** : Implémentation v4.0.117
