# 🔍 GUIDE DE VÉRIFICATION VISUELLE - H-MED PRODUCTION

## 🌐 URL DE TEST
**Application déployée**: https://3000-ikn7injn3r60nl3htchs1-cc2fbc16.sandbox.novita.ai

---

## 📋 CHECKLIST DE VÉRIFICATION

### 1. ✅ **AUTHENTIFICATION (auth-check.js chargé)**

**Comment vérifier**:
1. Ouvrir l'application dans le navigateur
2. Ouvrir les outils de développement (F12)
3. Aller dans l'onglet "Console"
4. Chercher les messages du système d'authentification

**Ce que vous devez voir**:
- ✅ Aucun message d'erreur concernant `auth-check.js`
- ✅ Le fichier `auth-check.js` apparaît dans l'onglet "Network/Réseau" avec statut **200 OK**

**Vérification dans le code HTML source**:
- Faire clic droit → "Afficher le code source de la page"
- Chercher `auth-check.js` (Ctrl+F)
- ✅ Vous devez voir: `<script src="/static/auth-check.js?v=..."></script>`

---

### 2. ✅ **HEURES SUPPLÉMENTAIRES VISUELLEMENT DISTINCTES**

**Heures concernées**:
- **05h-06h** (Équipe 1 - Début de journée)
- **20h-21h** (Équipe 2 - Fin de journée)

**Ce que vous devez voir pour ces heures**:

#### 🔴 **Bordure rouge ultra-visible**
- Bordure **10 pixels** de large autour de TOUTE la ligne
- Couleur rouge vif (#dc2626)
- Ombre rouge lumineuse autour de la ligne

#### 🏷️ **Badge "⚠️ H.SUP."**
- Badge rouge avec texte blanc
- Apparaît dans **CHAQUE cellule** de la ligne (heure, équipe, quantité, etc.)
- Texte: "⚠️ H.SUP."

#### 🎨 **Fond rose pâle**
- Toute la ligne a un fond rose (#fef2f2)
- Les inputs ont un fond rose plus foncé (#fee2e2)

#### 📏 **Inputs avec bordure rouge**
- Tous les champs de saisie ont une bordure rouge **4 pixels**
- Police en gras (font-weight: 700)
- Taille de police augmentée de 115%

**Comment tester**:
1. Aller à la date d'aujourd'hui (2025-10-26)
2. Descendre dans le tableau jusqu'à voir les lignes **05h-06h** et **20h-21h**
3. Vérifier que ces lignes sont **IMMÉDIATEMENT VISIBLES** (bordure rouge massive)

**Comparaison visuelle**:
- Heures normales (06h-07h, 19h-20h) → Fond blanc, bordures grises fines
- Heures supplémentaires (05h-06h, 20h-21h) → **BORDURE ROUGE MASSIVE + BADGE + FOND ROSE**

---

### 3. ✅ **LABEL ÉQUIPE 2 CORRIGÉ**

**Où vérifier**:
1. En haut de la page, dans le panneau "Paramètres Production"
2. Chercher le sélecteur "Équipe Active" (icône verte avec utilisateurs)

**Ce que vous devez voir**:
- Option 1: "Équipe 1 (05h-13h)" ✅
- Option 2: **"Équipe 2 (13h-21h)"** ✅ (PAS 13h-20h)

**Vérification**:
- Cliquer sur le menu déroulant "Équipe Active"
- Lire le texte de l'option "Équipe 2"
- ✅ Le texte doit afficher **(13h-21h)** et NON (13h-20h)

---

### 4. ✅ **LOGO H-MED VISIBLE**

**Où vérifier**:
1. En haut de la page, dans le header (barre bleue)
2. À gauche du titre "Tableau de Production Cosmétique"

**Ce que vous devez voir**:
- ✅ Logo H-MED (image PNG)
- ✅ Hauteur: environ 48 pixels
- ✅ Visible et non cassé (pas d'icône "image manquante")

**Vérification technique**:
- Ouvrir les outils de développement (F12)
- Onglet "Network/Réseau"
- Chercher `hmed-logo.png`
- ✅ Statut doit être **200 OK** ou **304 Not Modified**

---

### 5. ✅ **JUSTIFICATIONS ARRÊTS PERSISTANTES**

**Comment tester**:
1. Trouver une ligne avec un arrêt de production (temps d'arrêt > 0 minutes)
2. Cliquer sur l'icône "Justifier l'arrêt" (icône rouge avec point d'exclamation)
3. Dans la popup, cocher les justifications souhaitées
4. Cliquer sur "Sauvegarder"
5. **Recharger la page** (F5 ou Ctrl+R)
6. Revenir sur la même ligne

**Ce que vous devez voir**:
- ✅ Les justifications sont **toujours cochées** après le refresh
- ✅ L'icône passe de rouge (non justifié) à vert (justifié)
- ✅ Le badge affiche "Justifié" au lieu de "Non justifié"

**Vérification technique**:
- Les données sont sauvegardées dans la colonne `downtime_justified` de la base D1
- La valeur `1` signifie "justifié", `0` signifie "non justifié"

---

## 🧪 TESTS RAPIDES EN CONSOLE

### Test 1: Vérifier que auth-check.js est chargé
```javascript
// Ouvrir Console (F12) et taper:
console.log(typeof window.authCheck !== 'undefined' ? '✅ Auth chargé' : '❌ Auth manquant');
```

### Test 2: Vérifier la détection des heures sup dans empty-fields-fix.js
```javascript
// Ouvrir Console (F12) et taper:
fetch('/static/empty-fields-fix.js')
  .then(r => r.text())
  .then(code => {
    if (code.includes('isOvertimeHour')) {
      console.log('✅ Logique heures sup PRÉSENTE dans empty-fields-fix.js');
      if (code.includes('05h-06h') && code.includes('20h-21h')) {
        console.log('✅ Heures 05h-06h et 20h-21h détectées correctement');
      }
    } else {
      console.log('❌ Logique heures sup MANQUANTE');
    }
  });
```

### Test 3: Vérifier le chargement du logo
```javascript
// Ouvrir Console (F12) et taper:
fetch('/static/hmed-logo.png')
  .then(r => console.log(r.ok ? '✅ Logo accessible (200 OK)' : '❌ Logo manquant'))
  .catch(() => console.log('❌ Erreur chargement logo'));
```

---

## 📸 CAPTURES D'ÉCRAN ATTENDUES

### Vue 1: Header avec logo
```
┌─────────────────────────────────────────────────────────────┐
│  [LOGO H-MED]  Tableau de Production Cosmétique            │
│                Supervision en temps réel                    │
└─────────────────────────────────────────────────────────────┘
```

### Vue 2: Sélecteur Équipe 2
```
┌─────────────────────────┐
│ Équipe Active           │
│ ▼ Toutes les équipes    │
├─────────────────────────┤
│   Toutes les équipes    │
│   Équipe 1 (05h-13h)    │
│ ✅ Équipe 2 (13h-21h) ✅│  ← DOIT AFFICHER 21h PAS 20h
└─────────────────────────┘
```

### Vue 3: Ligne heure normale (ex: 06h-07h)
```
┌───────────┬────────┬──────────┬──────────┬────────┬──────────┐
│ 06h-07h   │ Éq. 1  │  2400    │  2350    │   50   │    0     │  ← Fond blanc, bordures grises
└───────────┴────────┴──────────┴──────────┴────────┴──────────┘
```

### Vue 4: Ligne heure supplémentaire (05h-06h ou 20h-21h)
```
╔═══════════════════════════════════════════════════════════════╗ ← BORDURE ROUGE 10px
║ ⚠️ H.SUP. 05h-06h │ ⚠️ Éq. 1 [H.SUP.] │ ⚠️ 2400 │ ⚠️ 2350 ║ ← Badge sur chaque cellule
║                                                               ║ ← Fond rose (#fef2f2)
║ [Input avec bordure rouge 4px et fond rose foncé]            ║ ← Inputs stylisés
╚═══════════════════════════════════════════════════════════════╝
```

---

## ⚠️ SI VOUS NE VOYEZ PAS LES CORRECTIONS

### Problème: Authentification non chargée
**Solution**:
```bash
# Vérifier dans le code source HTML:
curl http://localhost:3000 | grep auth-check.js

# Si absent, rebuild:
cd /home/user/webapp && npm run build && pm2 restart tableau-production
```

### Problème: Heures sup pas visibles
**Solution**:
1. Vider le cache du navigateur (Ctrl+Shift+Del)
2. Recharger en forçant (Ctrl+F5)
3. Vérifier dans Console s'il y a des erreurs JavaScript

**Vérification technique**:
```bash
# Vérifier que la logique est dans le fichier servi:
curl http://localhost:3000/static/empty-fields-fix.js | grep "isOvertimeHour"
```

### Problème: Label Team 2 incorrect
**Solution**:
```bash
# Vérifier le code source:
curl http://localhost:3000 | grep "Équipe 2"

# Si incorrect, rebuild:
cd /home/user/webapp && npm run build && pm2 restart tableau-production
```

---

## 🎯 RÉSUMÉ: OÙ REGARDER

| Correction | Où regarder | Indicateur visuel |
|-----------|-------------|-------------------|
| **Authentification** | Console (F12) + Network | Fichier `auth-check.js` chargé (200 OK) |
| **Heures sup** | Lignes 05h-06h et 20h-21h du tableau | 🔴 Bordure rouge 10px + Badge "⚠️ H.SUP." |
| **Team 2 label** | Menu déroulant "Équipe Active" | Texte: "Équipe 2 **(13h-21h)**" |
| **Logo H-MED** | Header (haut de page, à gauche) | Image PNG visible |
| **Justifications** | Tester: justifier → refresh → vérifier | Badge "Justifié" persiste après F5 |

---

**TOUTES LES CORRECTIONS SONT APPLIQUÉES ET VÉRIFIABLES** ✅

**Date**: 26 octobre 2025 00:50 UTC
