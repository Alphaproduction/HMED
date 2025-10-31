# 🗄️ Guide du Système de Monitoring et Gestion des Bases de Données

## Version 4.0.0 - Système Complet de Diagnostic et Réactivation

---

## 📋 Table des Matières

1. [Vue d'ensemble](#vue-densemble)
2. [Accès au Système](#accès-au-système)
3. [Onglet Bases de Données](#onglet-bases-de-données)
4. [Onglet Sauvegardes](#onglet-sauvegardes)
5. [Onglet Avancé](#onglet-avancé)
6. [Actions Disponibles](#actions-disponibles)
7. [Résolution Automatique](#résolution-automatique)
8. [Architecture Technique](#architecture-technique)

---

## 🎯 Vue d'ensemble

Le système de monitoring surveille **4 bases de données** en temps réel :

### Bases de Données Surveillées

| Base de Données | Type | Description | Fréquence Check |
|-----------------|------|-------------|-----------------|
| **Cloudflare D1** | Remote | Base de production principale | Toutes les 10s |
| **LocalStorage** | Local | Cache rapide (5MB) | Toutes les 10s |
| **SessionStorage** | Local | Données temporaires session | Toutes les 10s |
| **IndexedDB** | Local | Stockage offline structuré | Toutes les 10s |

### Fonctionnalités Principales

✅ **Monitoring automatique** - Vérification continue toutes les 10 secondes  
✅ **Détection de pannes** - Identification immédiate des bases hors ligne  
✅ **Réactivation automatique** - Tentative de reconnexion en un clic  
✅ **Historique des pannes** - Traçabilité complète avec timestamps  
✅ **Mesure performance** - Temps de réponse en millisecondes  
✅ **Nettoyage intelligent** - Suppression sélective des caches  
✅ **Recommandations** - Solutions automatiques selon le problème  

---

## 🔍 Accès au Système

### Localisation de l'Indicateur

L'indicateur de statut se trouve dans le **header de la page**, juste à côté de l'indicateur "En ligne" :

```
Header:  [🟢 En ligne]  [🟢 Sauvegarde OK]  ← Cliquez ici
```

### États Visuels

- 🟢 **Vert** : Tout fonctionne normalement (score ≥ 80)
- 🟡 **Jaune** : Système dégradé (score 50-79)
- 🔴 **Rouge** : Erreur critique (score < 50)

### Ouverture de la Modal

**Cliquez sur l'indicateur** pour ouvrir la fenêtre complète de diagnostic et gestion.

---

## 🗄️ Onglet Bases de Données

### Résumé Global

En haut de l'onglet, vous voyez 3 cartes de résumé :

```
┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│   En ligne   │  │  Hors ligne  │  │    Total     │
│      3       │  │      1       │  │      4       │
└──────────────┘  └──────────────┘  └──────────────┘
```

### Cartes de Bases de Données

Chaque base affiche :

#### Informations Affichées

- **Nom et type** (Remote/Local)
- **Statut actuel** (En ligne/Hors ligne/Inconnu)
- **Dernière vérification** (Heure locale)
- **Temps de réponse** (en ms)
- **Échecs consécutifs** (si > 0)
- **Dernière erreur** (si applicable)
- **Historique des pannes** (5 dernières)

#### Actions Disponibles par Base

**Si la base est HORS LIGNE** :
```
[🔄 Réactiver]  - Tentative de reconnexion immédiate
[🗑️] - Nettoyer le cache (Local uniquement)
```

**Si la base est EN LIGNE** :
```
[🔄 Re-vérifier]  - Force un nouveau check
[🗑️] - Nettoyer le cache (Local uniquement)
```

### Actions Globales

En bas de l'onglet :

```
[🔄 Réactiver Toutes les Bases]  [🧹 Nettoyer Caches Locaux]
```

#### Réactiver Toutes les Bases
- Tente de reconnecter **toutes** les bases hors ligne
- Affiche un rapport : X réactivée(s), Y échec(s), Z déjà en ligne

#### Nettoyer Caches Locaux
- Supprime les données de **localStorage** et **sessionStorage**
- ⚠️ **PRÉSERVE les données critiques** :
  - `queueManager_queue` (file de sauvegarde)
  - `production_targets` (objectifs)
  - `auth_token` (authentification)

---

## 💾 Onglet Sauvegardes

### Score de Santé Global

Affiche un score de **0 à 100** avec jauge visuelle :

```
┌─────────────────────────────────┐
│  Score de Santé:  85 / 100      │
│  ████████████░░░░░░ (85%)       │
│  Status: Healthy                 │
└─────────────────────────────────┘
```

### Statistiques en Temps Réel

3 cartes affichent :
- **Sauvegardes réussies** (avec pourcentage)
- **En attente** (file d'attente)
- **Échecs** (dernière heure)

### Circuit Breaker

Protection automatique contre les cascades d'échecs :

```
┌─────────────────────────────────┐
│  Circuit Breaker: FERMÉ         │
│  Échecs: 2 / 5                  │
│  ██████████░░░░░░░░░ (40%)      │
└─────────────────────────────────┘
```

**États possibles** :
- **FERMÉ** (Closed) : Fonctionne normalement
- **OUVERT** (Open) : Bloqué après 5 échecs (réinitialisation dans 30s)
- **DEMI-OUVERT** (Half-Open) : Test de récupération

### Erreurs Récentes

Liste des 10 dernières erreurs avec :
- **Type d'erreur** détecté (parmi 7 types)
- **Message d'erreur** original
- **Solution recommandée** automatique
- **Timestamp** de l'erreur

#### 7 Types d'Erreurs Détectées

1. **Réseau** → "Vérifier votre connexion Internet"
2. **Rate limit (429)** → "Attendez 30 secondes"
3. **Service indisponible (503)** → "BD D1 temporairement indisponible"
4. **Validation (400)** → "Données invalides"
5. **Authentication (401/403)** → "Session expirée"
6. **Timeout** → "Connexion lente détectée"
7. **Quota storage** → "Espace de stockage saturé"

---

## ⚙️ Onglet Avancé

### Recommandations Intelligentes

Le système analyse l'état global et propose des actions :

#### Types de Recommandations

**🔴 CRITIQUE** - Base de données hors ligne
```
❌ Cloudflare D1 est hors ligne
→ Cliquez sur "Réactiver" pour tenter une reconnexion
```

**🟡 AVERTISSEMENT** - Échecs récents
```
⚠️ LocalStorage a eu 3 échecs récents
→ Surveillez la stabilité de cette base
```

**🔵 INFO** - Performance dégradée
```
ℹ️ IndexedDB a un temps de réponse élevé (1250ms)
→ Vérifiez votre connexion réseau
```

### Informations Système

Affiche les capacités du navigateur :
- **Navigateur** (User Agent)
- **Connexion** (En ligne/Hors ligne)
- **LocalStorage disponible** (✅/❌)
- **IndexedDB disponible** (✅/❌)

---

## 🚀 Actions Disponibles

### 1. Réactivation Manuelle (Base Unique)

**Comment** : Cliquer sur le bouton **[Réactiver]** d'une base spécifique

**Ce qui se passe** :
1. Réinitialise le compteur d'échecs à 0
2. Efface la dernière erreur
3. Lance un test de connectivité immédiat
4. Affiche un message de succès ou d'échec
5. Rafraîchit automatiquement l'interface

**Résultat attendu** :
```
✅ Cloudflare D1 (Production) réactivée avec succès (124ms)
```

### 2. Réactivation Automatique (Toutes les Bases)

**Comment** : Cliquer sur **[Réactiver Toutes les Bases]**

**Ce qui se passe** :
1. Identifie toutes les bases hors ligne
2. Tente une réactivation séquentielle
3. Compile un rapport global
4. Affiche un toast avec résumé

**Résultat attendu** :
```
✅ 2 réactivée(s), 1 échec(s), 1 déjà en ligne
```

### 3. Nettoyage Sélectif (Base Unique)

**Comment** : Cliquer sur l'icône **[🗑️]** d'une base locale

**Ce qui se passe** :
1. Demande confirmation
2. Sauvegarde les données critiques
3. Supprime le cache spécifique
4. Restaure les données critiques
5. Rafraîchit l'affichage

**Données préservées** :
- File de sauvegarde (`queueManager_queue`)
- Objectifs de production (`production_targets`)
- Token d'authentification (`auth_token`)

### 4. Nettoyage Global (Tous les Caches)

**Comment** : Cliquer sur **[Nettoyer Caches Locaux]**

**Ce qui se passe** :
1. **Confirmation obligatoire** ⚠️
2. Sauvegarde automatique des données critiques
3. Suppression de :
   - `localStorage` (sauf clés critiques)
   - `sessionStorage` (tout)
4. Restauration des données critiques
5. Message de confirmation

**⚠️ ATTENTION** : Cette action ne peut pas être annulée !

### 5. Actualisation Manuelle

**Comment** : Cliquer sur **[Actualiser Maintenant]** (footer)

**Ce qui se passe** :
1. Force un check immédiat de toutes les bases
2. Met à jour tous les onglets
3. Rafraîchit les statistiques
4. Recalcule les recommandations

---

## 🔧 Résolution Automatique

### Scénarios Gérés Automatiquement

#### Scénario 1 : Base D1 Temporairement Indisponible

**Détection** :
```
❌ HTTP 503: Service Unavailable
```

**Actions Automatiques** :
1. ✅ Marquage base comme "offline"
2. ✅ Enregistrement dans l'historique
3. ✅ Incrémentation compteur d'échecs
4. ✅ Re-tentative automatique après 10s
5. ✅ Affichage recommandation : "Données préservées localement"

**Solution Utilisateur** :
```
1. Vérifier l'indicateur qui devient 🔴 rouge
2. Cliquer dessus pour voir le détail
3. Cliquer sur [Réactiver] dans l'onglet Bases de Données
```

#### Scénario 2 : Quota LocalStorage Dépassé

**Détection** :
```
❌ QuotaExceededError
```

**Actions Automatiques** :
1. ✅ Marquage "offline"
2. ✅ Affichage recommandation : "Espace de stockage saturé"
3. ✅ Suggestion de nettoyage

**Solution Utilisateur** :
```
1. Aller dans l'onglet Bases de Données
2. Cliquer sur [🗑️] à côté de "LocalStorage (Cache)"
3. Confirmer le nettoyage
4. Vérifier que le statut repasse à 🟢 vert
```

#### Scénario 3 : Réseau Déconnecté

**Détection** :
```
❌ Network request failed
```

**Actions Automatiques** :
1. ✅ Marquage toutes bases distantes "offline"
2. ✅ Basculement automatique sur caches locaux
3. ✅ Recommandation : "Vérifier connexion Internet"
4. ✅ Re-check automatique toutes les 10s

**Solution Utilisateur** :
```
1. Vérifier la connexion Internet
2. Le système se reconnectera automatiquement
3. Ou cliquer sur [Réactiver Toutes les Bases]
```

#### Scénario 4 : Circuit Breaker Ouvert

**Détection** :
```
⚠️ 5 échecs consécutifs détectés
```

**Actions Automatiques** :
1. ✅ Ouverture du circuit breaker (protection)
2. ✅ Blocage des nouvelles tentatives pendant 30s
3. ✅ Transition automatique vers "half-open" après 30s
4. ✅ Test de récupération

**Solution Utilisateur** :
```
Attendre 30 secondes (compteur visible dans l'onglet Sauvegardes)
Le système testera automatiquement la récupération
```

---

## 🏗️ Architecture Technique

### Composants Principaux

```
┌─────────────────────────────────────────────┐
│         SaveStatusIndicator (UI)            │
│  - Indicateur visuel header                 │
│  - Modal multi-onglets                      │
│  - Gestion événements utilisateur           │
└──────────────────┬──────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────┐
│          DatabaseManager (Core)             │
│  - Monitoring automatique                   │
│  - Tests de connectivité                    │
│  - Réactivation intelligente                │
│  - Gestion historique pannes                │
└──────────────────┬──────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────┐
│             SaveMonitor                     │
│  - Score de santé 0-100                     │
│  - Circuit breaker                          │
│  - Détection anomalies                      │
│  - Analyse erreurs (7 types)                │
└──────────────────┬──────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────┐
│            QueueManager                     │
│  - File d'attente persistante               │
│  - Synchronisation automatique              │
│  - Émission événements                      │
└─────────────────────────────────────────────┘
```

### Flux de Données

```
1. Modification données production
   ↓
2. QueueManager enqueue la sauvegarde
   ↓
3. Émission événement "save-start"
   ↓
4. SaveMonitor met à jour le score
   ↓
5. SaveStatusIndicator rafraîchit l'UI
   ↓
6. DatabaseManager vérifie connectivité
   ↓
7. Tentative sauvegarde vers D1
   ↓
8. Émission "save-success" ou "save-error"
   ↓
9. Mise à jour indicateur visuel
```

### Cycle de Monitoring

```
Toutes les 10 secondes :

1. checkD1Database()
   - Test GET /api/production
   - Mesure responseTime
   - Met à jour status

2. checkLocalStorage()
   - Test write/read
   - Vérification intégrité
   - Met à jour status

3. checkSessionStorage()
   - Test write/read
   - Vérification intégrité
   - Met à jour status

4. checkIndexedDB()
   - Test open/close
   - Vérification disponibilité
   - Met à jour status

5. notifyListeners()
   - Propage changements
   - Rafraîchit UI
   - Recalcule recommandations
```

### Persistance des Données

```
Priorité de stockage :

1. Cloudflare D1 (Prioritaire)
   - Production principale
   - Accessible par tous
   - Persistance permanente

2. LocalStorage (Cache)
   - Données en attente
   - Survit rechargement page
   - Limité à 5MB

3. SessionStorage (Temporaire)
   - Données session active
   - Disparaît à fermeture onglet
   - Limité à 5MB

4. IndexedDB (Offline)
   - Stockage structuré
   - Peut atteindre 50MB+
   - Requêtes complexes possibles
```

---

## 📊 Métriques et Performances

### Indicateurs Clés (KPIs)

| Métrique | Objectif | Alerte si |
|----------|----------|-----------|
| Score de santé | ≥ 80 | < 50 |
| Temps réponse D1 | < 500ms | > 1000ms |
| Échecs consécutifs | 0 | ≥ 5 |
| Sauvegardes en attente | 0 | > 10 |
| Taux succès | ≥ 98% | < 90% |

### Formules de Calcul

**Score de Santé** :
```
Score initial = 100
Chaque succès : +1 point (max 100)
Erreur moyenne : -5 points
Erreur haute : -10 points
Erreur critique : -15 points
```

**Taux de Succès** :
```
(Sauvegardes réussies / Total tentatives) × 100
```

---

## 🔒 Sécurité et Confidentialité

### Données Préservées

Lors du nettoyage, ces données sont **TOUJOURS** préservées :
- `queueManager_queue` - File de sauvegarde complète
- `production_targets` - Objectifs de production
- `auth_token` - Token d'authentification utilisateur

### Données Volatiles

Ces données peuvent être supprimées lors du nettoyage :
- Préférences UI temporaires
- Données de cache obsolètes
- Historique de navigation
- Filtres temporaires

### Confidentialité

- ✅ Aucune donnée envoyée à des serveurs tiers
- ✅ Monitoring 100% local dans le navigateur
- ✅ Historique stocké uniquement en mémoire
- ✅ Pas de tracking ou d'analytics externes

---

## 🆘 Résolution de Problèmes

### Problème : "DatabaseManager non disponible"

**Symptôme** : Message d'erreur dans l'onglet Bases de Données

**Causes possibles** :
1. Script `DatabaseManager.js` non chargé
2. Erreur JavaScript bloquante
3. Cache navigateur obsolète

**Solutions** :
```
1. Vider le cache navigateur (Ctrl+Shift+Delete)
2. Recharger avec Ctrl+F5 (hard reload)
3. Vérifier la console (F12) pour erreurs JS
4. Contacter l'administrateur si persiste
```

### Problème : Indicateur bloqué en rouge

**Symptôme** : L'indicateur reste 🔴 rouge même après correction

**Causes possibles** :
1. Circuit breaker ouvert
2. Erreurs persistantes
3. Problème réseau

**Solutions** :
```
1. Attendre 30s (réinitialisation circuit breaker)
2. Cliquer sur [Réactiver Toutes les Bases]
3. Vérifier connexion Internet
4. Nettoyer les caches locaux
```

### Problème : Sauvegardes en attente bloquées

**Symptôme** : Compteur "En attente" augmente sans cesse

**Causes possibles** :
1. Base D1 indisponible
2. Quota dépassé
3. Problème authentification

**Solutions** :
```
1. Ouvrir l'onglet Bases de Données
2. Vérifier statut Cloudflare D1
3. Si hors ligne, cliquer sur [Réactiver]
4. Si échec, nettoyer caches et réessayer
5. Vérifier connexion Internet
```

---

## 📞 Support et Contact

En cas de problème persistant :

1. **Capturer les logs** :
   ```javascript
   // Dans la console (F12)
   window.databaseManager.getDatabasesStatus()
   window.saveMonitor.getGlobalHealth()
   ```

2. **Copier les informations système** :
   - Onglet Avancé → Section "Informations Système"

3. **Noter les actions effectuées** :
   - Quand le problème a commencé
   - Quelles actions ont été tentées
   - Messages d'erreur exacts

4. **Contacter l'administrateur** avec ces informations

---

## 🎓 Glossaire

**Circuit Breaker** : Mécanisme de protection qui bloque temporairement les tentatives après un nombre d'échecs consécutifs

**LocalStorage** : Stockage persistant du navigateur (survit au rechargement, limité à 5MB)

**SessionStorage** : Stockage temporaire du navigateur (disparaît à la fermeture de l'onglet)

**IndexedDB** : Base de données locale structurée du navigateur (peut atteindre 50MB+)

**D1 Database** : Base de données SQLite distribuée de Cloudflare

**Downtime** : Période pendant laquelle une base est hors ligne

**Response Time** : Temps en millisecondes pour obtenir une réponse d'une base

**Health Score** : Score de 0 à 100 indiquant la santé globale du système

**Queue** : File d'attente de sauvegardes en attente de traitement

---

## 📝 Notes de Version

### v4.0.0 (Actuel)
- ✨ Nouvelle interface multi-onglets
- ✨ Gestion complète des 4 bases de données
- ✨ Réactivation automatique en un clic
- ✨ Historique complet des pannes
- ✨ Recommandations intelligentes
- ✨ Nettoyage sélectif des caches
- ✨ Informations système détaillées

### v3.3.13
- ✨ SaveMonitor avec score de santé
- ✨ Circuit breaker intelligent
- ✨ 7 types d'erreurs détectées

### v3.0.0
- ✨ QueueManager offline-first
- ✨ SaveStatusIndicator basique

---

**© 2025 - Système de Monitoring et Gestion des Bases de Données v4.0.0**
