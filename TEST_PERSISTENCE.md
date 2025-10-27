# 🧪 Guide de test - Persistance des justifications d'arrêts

## 🎯 Objectif
Tester et diagnostiquer le problème de perte des données de justifications après fermeture/réouverture du navigateur.

## 📋 Problème rapporté
**"APRES fermeture et reoverture de la page je perd les donnés de la colonne d arret"**

## ✅ Corrections appliquées (v2.4.0)

### 1. Frontend - Logging détaillé
- ✅ Trace complète dans `loadJustificationsFromDatabase()`
- ✅ Log de l'URL, des paramètres, et de la réponse API
- ✅ Log de la création des clés `hour_team`
- ✅ Log du groupement des justifications
- ✅ Log de la restauration en mémoire
- ✅ Log du re-rendu des cellules

### 2. Backend - Filtrage par équipe
- ✅ Correction de l'API GET pour filtrer par `team_number`
- ✅ Logging détaillé des paramètres et résultats
- ✅ Vérification post-sauvegarde pour confirmation

### 3. Backend - Amélioration logging POST
- ✅ Log complet des données à sauvegarder
- ✅ Vérification immédiate après insertion

## 🧪 Procédure de test

### Étape 1 : Ouvrir l'application
1. Ouvrir l'application : https://3000-ihl2g62dl557t2id062yl-18e660f9.sandbox.novita.ai
2. Ouvrir la console développeur (F12)

### Étape 2 : Créer une justification
1. Sélectionner une équipe (Équipe 1, 2 ou 3)
2. Saisir une production inférieure à l'objectif (ex: 50 au lieu de 60)
3. Cliquer sur la cellule d'arrêt qui clignote en rouge
4. Remplir le formulaire de justification :
   - Équipement concerné : (choisir)
   - Cause de l'arrêt : (saisir un texte)
   - Durée de l'arrêt : (confirmer)
   - Niveau d'urgence : (choisir)
5. Cliquer sur "Sauvegarder"

### Étape 3 : Vérifier dans la console
**Rechercher ces logs dans la console :**

#### Lors de la sauvegarde :
```
💾 [v1.4.40] Sauvegarde justification en DB...
📦 [v1.4.40] Payload à envoyer: { date, hour, team, justifications }
✅ [v1.4.22] Justification sauvegardée en DB
```

#### Backend (dans PM2 logs) :
```
💾 [API v2.4.0] Préparation sauvegarde pour {hour}_{team}: {raison} ({durée}min)
📦 [API v2.4.0] Données complètes: { date, hour, team, category, reason, duration, priority, status }
✅ [API v2.4.0] 1 justification(s) sauvegardée(s) en DB pour {hour}_{team}
🔎 [API v2.4.0] Vérification: 1 justifications trouvées après sauvegarde
```

### Étape 4 : Refresh de la page (F5)
1. Appuyer sur F5 pour recharger la page
2. **Observer** : La justification doit rester visible

#### Logs attendus :
```
📥 [v2.4.0] Chargement justifications depuis DB...
🔍 [v2.4.0] Paramètres: Date={date}, Team={team}
🌐 [v2.4.0] URL: /api/downtime-justifications/{date}?team={team}
📦 [v2.4.0] Réponse API brute: { success: true, justifications: [...] }
📋 [v2.4.0] Type de justifications: Array
📊 [v2.4.0] Nombre de justifications reçues: 1
✅ [v2.4.0] 1 justifications chargées depuis DB
🔎 [v2.4.0] Première justification: { hour, team_number, category, reason, ... }
🔑 [v2.4.0] Création clé: {hour}_{team} pour justification: {raison}
🗺️ [v2.4.0] Justifications groupées par clé: ["{hour}_{team}"]
✅ [v2.4.0] Justification restaurée pour {hour}_{team}: { hour, team, downtime, ... }
✅ [v2.4.0] 1 justifications restaurées en mémoire
🗺️ [v2.4.0] Clés dans justifiedDowntimes: ["{hour}_{team}"]
🔄 [v2.4.0] Forçage du re-rendu des cellules justifiées...
🎨 [v2.4.0] Re-rendu cellule {hour}_{team}: { hour, team, cause, downtime }
✅ [v2.4.0] 1 cellules re-rendues
```

### Étape 5 : Fermeture et réouverture du navigateur
1. **FERMER complètement le navigateur** (pas juste l'onglet)
2. **Attendre 5 secondes**
3. **Rouvrir le navigateur**
4. **Ouvrir l'application** : https://3000-ihl2g62dl557t2id062yl-18e660f9.sandbox.novita.ai
5. **Ouvrir la console développeur (F12)**
6. **Vérifier** : La justification doit être visible

#### Logs attendus (identiques à l'étape 4)
Les mêmes logs `[v2.4.0]` doivent apparaître, confirmant le chargement depuis la base de données.

## 🔍 Diagnostic

### Cas 1 : Les logs montrent "0 justifications chargées"
**Problème** : Les données ne sont pas sauvegardées en base de données
**Action** : Vérifier les logs backend (PM2) lors de la sauvegarde

### Cas 2 : Les logs montrent "1 justifications chargées" mais cellule vide
**Problème** : Le re-rendu échoue
**Action** : Vérifier les logs de `updateDowntimeCell()`

### Cas 3 : Les logs montrent une erreur API
**Problème** : Problème de connexion à la base de données
**Action** : Vérifier que D1 est disponible avec `wrangler d1 info`

### Cas 4 : Aucun log `[v2.4.0]` n'apparaît
**Problème** : `loadJustificationsFromDatabase()` n'est pas appelée
**Action** : Vérifier que `loadInitialData()` est exécutée

## 🔧 Commandes utiles

### Voir les logs backend en temps réel
```bash
cd /home/user/webapp && pm2 logs --nostream
```

### Vérifier la base de données locale
```bash
cd /home/user/webapp && npx wrangler d1 execute aic-760-production --local --command="SELECT * FROM downtime_justifications"
```

### Redémarrer le service
```bash
cd /home/user/webapp && pm2 restart tableau-production
```

## 📊 Résultat attendu

✅ **SUCCÈS** si :
- Les justifications restent après refresh (F5)
- Les justifications restent après fermeture/réouverture du navigateur
- Les logs montrent le chargement correct depuis la base de données

❌ **ÉCHEC** si :
- Les justifications disparaissent après fermeture/réouverture
- Les logs montrent "0 justifications chargées"
- Une erreur apparaît dans la console

## 📝 Informations à fournir

Si le problème persiste, fournir :
1. **Capture d'écran de la console** après réouverture du navigateur
2. **Les logs PM2** : `cd /home/user/webapp && pm2 logs --nostream --lines 50`
3. **La requête SQL** : Résultat de la vérification de la base de données
4. **L'heure exacte** de la création de la justification
5. **L'équipe et l'heure** concernées

---

**Date de création** : 2025-10-27
**Version** : v2.4.0
**Status** : ✅ Prêt pour test
