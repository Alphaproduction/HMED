# 🚀 INSTRUCTIONS POUR VOIR LA VERSION v4.0.156

## ✅ TOUT EST DÉJÀ EN PLACE !

J'ai vérifié et **tous les fichiers sont à jour** :
- ✅ `app.js` version **v4.0.156**
- ✅ `production-calculations.js` version **v4.0.156**
- ✅ Build déployé dans `dist/` ✅
- ✅ Service PM2 en ligne ✅
- ✅ Migration DB appliquée (impactTRS=0 pour arrêts planifiés) ✅
- ✅ Cache buster mis à jour : **v=1762633265924** ✅

---

## 🔍 LE PROBLÈME QUE VOUS AVIEZ

Vous regardiez les **mauvais logs** ! 

Les logs que vous avez montrés étaient :
```
🎯 [v4.0.117 Chart] 05h-06h T1: PLANIFIÉ ✅ - 22.425min | TRS=22.425min | TRG=0min
```

Ces logs viennent de l'**ANCIEN code des graphiques** (v4.0.117), pas du **NOUVEAU code des jauges** (v4.0.156) !

---

## 🛠️ SOLUTION : FORCER LE RECHARGEMENT

Votre navigateur utilise **l'ancienne version en cache**. Voici comment forcer le rechargement :

### 1️⃣ HARD REFRESH (Recommandé)
- **Windows/Linux** : Appuyez sur `Ctrl + Shift + R`
- **Mac** : Appuyez sur `Cmd + Shift + R`

### 2️⃣ OU Mode Navigation Privée
- Ouvrez une nouvelle fenêtre de navigation privée
- Connectez-vous normalement

---

## 🔎 CE QUE VOUS DEVEZ CHERCHER DANS LA CONSOLE

Après le HARD REFRESH, ouvrez la **Console du navigateur** (touche F12) et cherchez :

### ✅ Logs v4.0.156 (NOUVEAUX)
```
⏭️  [v4.0.156] Arrêt PLANIFIÉ EXCLU du TRS: 05h-06h Équipe 1 - 22min (impactTRS=0)
🔴 [v4.0.156] Arrêt impactant TRS: 07h-08h Équipe 1 - 35min (impactTRS=1)
```

### ✅ Résultats des Jauges
```
✅ [v4.0.156 JAUGES] RÉSULTATS MOYENNES (comme graphique):
   🔵 TRS moyen = 65.3% (avec Disponibilité)
   🟢 TRG moyen = 78.5% (sans Disponibilité)
   ⚪ Disponibilité moyenne = 83.1%

✅ [v4.0.156] TRS ≠ TRG → Arrêts impactant TRS détectés
```

**IMPORTANT** : Si vous voyez encore `[v4.0.117 Chart]`, c'est que le cache n'a pas été vidé correctement. Réessayez le HARD REFRESH ou utilisez le mode navigation privée.

---

## 🎯 COMPORTEMENT ATTENDU

### Arrêts PLANIFIÉS (impactTRS = 0)
Ces arrêts ne doivent **PAS** impacter le TRS :
- ✅ Début de Poste
- ✅ Fin de Poste
- ✅ Pause
- ✅ Changement de Série/Format
- ✅ Changement de Matériel
- ✅ Maintenance Préventive
- ✅ Réglage de Ligne
- ✅ Contrôle Qualité

**Logs attendus** : `⏭️ [v4.0.156] Arrêt PLANIFIÉ EXCLU du TRS`

### Arrêts NON PLANIFIÉS (impactTRS = 1)
Ces arrêts **IMPACTENT** le TRS :
- 🔴 Panne Mécanique
- 🔴 Panne Électrique
- 🔴 Bourrage de Ligne
- 🔴 Attente Matière
- 🔴 Attente Composant
- 🔴 Problème Qualité
- 🔴 Etc.

**Logs attendus** : `🔴 [v4.0.156] Arrêt impactant TRS`

---

## 📊 DIFFÉRENCE TRS vs TRG

### TRS (Taux de Rendement Synthétique)
**Formule** : `TRS = (Disponibilité × Performance × Qualité) / 10000`
- ✅ **Inclut la Disponibilité** (temps production - arrêts NON planifiés)
- ✅ **Exclut les arrêts planifiés** (pause, changement série, etc.)

### TRG (Taux de Rendement Global)
**Formule** : `TRG = (Performance × Qualité) / 100`
- ❌ **N'inclut PAS la Disponibilité**
- ✅ Indépendant des arrêts

**RÉSULTAT ATTENDU** : TRS < TRG (car TRS prend en compte les arrêts)

---

## ✅ VÉRIFICATION FINALE

Après le HARD REFRESH, vérifiez que :
1. ✅ Les logs contiennent `[v4.0.156]` (pas v4.0.117)
2. ✅ Les arrêts planifiés affichent `Arrêt PLANIFIÉ EXCLU du TRS`
3. ✅ Les arrêts non planifiés affichent `Arrêt impactant TRS`
4. ✅ TRS ≠ TRG (TRS doit être inférieur à TRG)
5. ✅ Les jauges affichent des valeurs différentes pour TRS et TRG

---

## 🆘 SI ÇA NE MARCHE TOUJOURS PAS

Si après le HARD REFRESH vous voyez encore les anciens logs v4.0.117 :

1. **Vider complètement le cache du navigateur** :
   - Chrome : `Paramètres → Confidentialité → Effacer les données de navigation`
   - Firefox : `Préférences → Vie privée → Effacer l'historique`

2. **Ou utiliser un autre navigateur** (Chrome, Firefox, Edge)

3. **Ou me contacter** et je vais investiguer davantage !

---

## 📞 CONTACT

Si vous avez des questions ou si quelque chose ne fonctionne pas comme prévu, n'hésitez pas à me contacter !

**Dernière mise à jour** : 2025-11-08
**Version déployée** : v4.0.156
**Cache buster** : v=1762633265924
