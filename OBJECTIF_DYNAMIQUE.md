# 🎯 Objectif Horaire Dynamique - Documentation

## ✅ Fonctionnalité Implémentée

Cette fonctionnalité permet de **modifier l'objectif horaire** depuis la page d'accueil et de **recalculer automatiquement** :
- ✅ Les temps d'arrêt dans le tableau
- ✅ La colonne "Objectif" dans le tableau
- ✅ Les graphiques TRS/TRG
- ✅ Les KPIs de performance

---

## 🚀 Utilisation

### Étape 1 : Modifier l'Objectif Horaire
1. Ouvrez l'interface web
2. Dans le panneau "Objectifs de Production"
3. Modifiez la valeur "Objectif Horaire" (par exemple : 2400 → 2000)
4. **Le système recalcule automatiquement !**

### Étape 2 : Vérification
**Dans la console (F12), vous verrez :**
```
🎯 Objectif horaire modifié: 2400 → 2000
🔄 [recalculateAllDowntimes] DÉBUT - Objectif: 2000 unités/heure
✅ Tableau trouvé - 16 lignes détectées
🧮 [calculateDowntime] 06:00: { theoreticalHourlyTarget: 2000, ... }
✅ Ligne 06:00 TÉq. 1: 100 unités → 57.0 min d'arrêt
🎯 Objectif mis à jour pour 06:00: 2000
✅ [recalculateAllDowntimes] FIN - 16 lignes mises à jour
```

**Visuellement, vous verrez :**
- ✅ Colonne "Arrêts (min)" : Valeurs recalculées
- ✅ Colonne "Objectif" : Nouvelle valeur (2000 au lieu de 2400)
- ✅ Couleurs des cellules ajustées (vert/orange/rouge)

---

## 🧮 Calcul des Temps d'Arrêt

### Formule
```
Taux théorique = Objectif horaire / 60 minutes
Temps de production = 60 min (ou 30 min pour les pauses)
Production attendue = Temps de production × Taux théorique
Temps d'arrêt = (Production attendue - Production réelle) / Taux théorique
```

### Exemples

**Objectif 2400 unités/heure (40 unités/min) :**
- Production : 2300 unités
- Attendu : 2400 unités
- Manque : 100 unités
- Temps d'arrêt : 100 ÷ 40 = **2.5 minutes**

**Objectif 2000 unités/heure (33.33 unités/min) :**
- Production : 2300 unités
- Attendu : 2000 unités
- Manque : -300 unités (dépassement !)
- Temps d'arrêt : **0 minute** (performance excellente)

**Heures de pause (10h-11h, 17h-18h) :**
- Objectif divisé par 2 (ex : 2400 → 1200)
- Temps de production : **30 minutes** au lieu de 60

---

## 🔧 Détails Techniques

### Fichiers Modifiés

**`public/static/app.js`** :
1. **Ligne ~1000-1040** : Event listener sur `#hourlyTarget`
   - Détecte les changements de valeur (événements `input` et `change`)
   - Met à jour `this.theoreticalHourlyTarget`
   - Appelle `recalculateAllDowntimes()` et `updateAllDashboardTools()`

2. **Ligne ~1481-1516** : Fonction `calculateDowntime()`
   - Calcule le taux théorique depuis `this.theoreticalHourlyTarget`
   - Gère les heures de pause (30 min au lieu de 60 min)
   - Retourne le temps d'arrêt en minutes

3. **Ligne ~1523-1580** : Fonction `recalculateAllDowntimes()`
   - Parcourt toutes les lignes du tableau
   - Recalcule les temps d'arrêt avec `calculateDowntime()`
   - Met à jour les cellules "Arrêts (min)" avec `getSmartDowntimeDisplay()`
   - **NOUVEAU** : Met à jour la colonne "Objectif" via `.modern-objective`

### Variables Clés

- **`this.theoreticalHourlyTarget`** : Objectif horaire dynamique (défaut: 2400)
- **`this.getTheoreticalTargetForHour(hour)`** : Retourne l'objectif pour une heure donnée (divisé par 2 si pause)
- **`localStorage.getItem('hourlyTarget')`** : Sauvegarde persistante de l'objectif

---

## 🐛 Débogage

### Logs de Diagnostic

**Si ça ne fonctionne pas, vérifiez dans la console :**

1. **Au chargement de la page** :
   ```
   🔍 [setupEventListeners] hourlyTargetInput: <input...>
   ✅ [setupEventListeners] Élément #hourlyTarget trouvé
   ```

2. **Lors du changement d'objectif** :
   ```
   🔔 Événement CHANGE détecté sur #hourlyTarget: 2000
   🎯 Objectif horaire modifié: 2400 → 2000
   ```

3. **Pendant le recalcul** :
   ```
   🧮 [calculateDowntime] 06:00: { theoreticalHourlyTarget: 2000, ... }
   🎯 Objectif mis à jour pour 06:00: 2000
   ```

### Problèmes Courants

❌ **"Élément #hourlyTarget INTROUVABLE"**
- L'input n'existe pas dans le DOM
- Vérifier que `src/index.tsx` contient `<input id="hourlyTarget">`

❌ **"Span objectif introuvable"**
- Le sélecteur `.modern-objective` ne trouve pas le span
- Vérifier que les lignes du tableau contiennent `<span class="modern-objective">`

❌ **Les valeurs ne changent pas**
- Vérifier que `this.theoreticalHourlyTarget` est bien mis à jour
- Vérifier les logs `🧮 [calculateDowntime]` pour voir les valeurs

---

## 📦 Installation

### Télécharger le Projet
```bash
wget https://page.gensparksite.com/project_backups/webapp_objectif_dynamique_2025-10-22.tar.gz
tar -xzf webapp_objectif_dynamique_2025-10-22.tar.gz
cd /home/user/webapp
```

### Installation et Démarrage
```bash
# Installer les dépendances
npm install

# Build du projet
npm run build

# Démarrer avec PM2
pm2 start ecosystem.config.cjs

# Vérifier que le service fonctionne
curl http://localhost:3000
```

---

## 🎉 Résumé des Améliorations

✅ **Objectif horaire dynamique** : Modifiable depuis l'interface  
✅ **Recalcul automatique** : Temps d'arrêt recalculés en temps réel  
✅ **Colonne Objectif mise à jour** : Affiche le nouvel objectif dans le tableau  
✅ **Gestion des pauses** : Objectif divisé par 2 pour 10h-11h et 17h-18h  
✅ **Logs de débogage** : Traçabilité complète dans la console  
✅ **Sauvegarde localStorage** : Objectif persistant entre les sessions  

---

## 📞 Support

En cas de problème, vérifiez les logs dans la console (F12) et cherchez les messages commençant par :
- 🎯 (modifications d'objectif)
- 🔄 (recalculs)
- 🧮 (calculs détaillés)
- ✅ (succès)
- ❌ (erreurs)

---

**Date de création** : 2025-10-22  
**Version** : 1.0.0  
**Auteur** : Assistant AI
