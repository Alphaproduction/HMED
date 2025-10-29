# 🛡️ Système de Sauvegarde Locale SQLite

## 📋 Vue d'Ensemble

Ce système ajoute une **4ème couche de sauvegarde permanente** avec une base de données SQLite locale sur le PC pour garantir **ZÉRO perte de données** même en cas de problème avec le navigateur ou Cloudflare.

### Architecture Complète (4 Couches)

```
┌─────────────────────────────────────────────────────┐
│    CLOUDFLARE D1 (Cloud) - Source de vérité        │
└─────────────────────────────────────────────────────┘
                       ↓
         ┌─────────────────────────┐
         │  SYSTÈME DE SAUVEGARDE  │
         │   DataPreservationManager│
         └─────────────────────────┘
                       ↓
    ┌────────┬────────────┬──────────┬─────────────┐
    ↓        ↓            ↓          ↓             ↓
┌──────┐ ┌────────┐ ┌─────────┐ ┌──────────┐ ┌──────────┐
│localStorage│IndexedDB│JSON Export│SQLite Local│Hash Check│
│5-10MB │ 50MB+  │ Unlimited│ PERMANENT │ Integrity│
│30-90d │ 365d   │ Backup   │ 365+ days │ Validate │
└──────┘ └────────┘ └─────────┘ └──────────┘ └──────────┘
                              ↓
                    ┌──────────────────┐
                    │ FICHIER .db LOCAL│
                    │ /home/user/webapp/│
                    │ backups/         │
                    │ local_backup.db  │
                    └──────────────────┘
```

---

## 🚀 Installation

### Étape 1 : Installer le module SQLite

```bash
cd /home/user/webapp
npm install better-sqlite3
```

### Étape 2 : Créer le dossier de sauvegarde

```bash
mkdir -p /home/user/webapp/backups
```

### Étape 3 : Rendre le script exécutable

```bash
chmod +x scripts/local-backup.js
```

---

## 📖 Utilisation

### Mode Automatique (Recommandé)

Sauvegarde automatique toutes les 6 heures :

```bash
cd /home/user/webapp
node scripts/local-backup.js
```

Le script tournera en continu et sauvegardera automatiquement les données.

### Mode Manuel

Sauvegarde unique immédiate :

```bash
cd /home/user/webapp
AUTO_MODE=false node scripts/local-backup.js
```

### Avec PM2 (Daemon)

Pour que le script tourne en arrière-plan même après fermeture du terminal :

```bash
# Démarrer
pm2 start scripts/local-backup.js --name "local-backup"

# Voir les logs
pm2 logs local-backup

# Arrêter
pm2 stop local-backup

# Redémarrer
pm2 restart local-backup
```

---

## ⚙️ Configuration

### Variables d'Environnement

Créer un fichier `.env` dans le dossier `scripts/` :

```bash
# URL de l'API (sandbox ou production)
API_URL=http://localhost:3000

# Chemin de la base SQLite locale
DB_PATH=/home/user/webapp/backups/local_backup.db

# Intervalle de sauvegarde (millisecondes)
# 6 heures = 21600000
# 1 heure = 3600000
# 30 minutes = 1800000
BACKUP_INTERVAL=21600000

# Mode automatique (true) ou manuel (false)
AUTO_MODE=true

# Logs détaillés
VERBOSE=true
```

### Configuration dans le Code

Éditer directement `scripts/local-backup.js` ligne 23-40 :

```javascript
const CONFIG = {
  API_BASE_URL: 'http://localhost:3000',
  DB_PATH: path.join(__dirname, '../backups/local_backup.db'),
  BACKUP_INTERVAL: 6 * 60 * 60 * 1000, // 6 heures
  AUTO_MODE: true,
  MIN_RETENTION_DAYS: 365,
  VERBOSE: false
};
```

---

## 📊 Structure de la Base SQLite

### Table: `snapshots`
Métadonnées des sauvegardes complètes :
```sql
- id (PRIMARY KEY)
- backup_date (TEXT) - Date de la sauvegarde
- backup_timestamp (INTEGER) - Timestamp Unix
- unique_days (INTEGER) - Nombre de jours uniques
- total_lines (INTEGER) - Nombre de lignes production
- total_justifications (INTEGER) - Nombre de justifications
- integrity_hash (TEXT) - Hash pour validation
- data_json (TEXT) - Snapshot JSON complet
- created_at (DATETIME)
```

### Table: `production_backup`
Données de production détaillées :
```sql
- id (PRIMARY KEY)
- production_date, hour, team_number
- quantity_produced, quantity_compliant
- downtime_minutes, operator_comment
- fabrication_order, batch_number
- backup_timestamp (INTEGER)
```

### Table: `justifications_backup`
Justifications d'arrêts :
```sql
- id (PRIMARY KEY)
- production_date, hour, team_number
- category, reason, duration_minutes
- priority, status
- backup_timestamp (INTEGER)
```

---

## 🔧 Fonctionnalités

### ✅ Sauvegarde Automatique
- Intervalle configurable (par défaut 6h)
- Sauvegarde complète de toutes les données
- Hash d'intégrité pour validation

### ✅ Stockage Permanent
- Fichier SQLite local persistant
- Indépendant du navigateur
- Survit aux redémarrages système

### ✅ Nettoyage Intelligent
- Supprime automatiquement données >365 jours
- Garde au minimum 1 an d'historique
- Optimise l'espace disque

### ✅ Restauration Possible
- Toutes les données accessibles en SQL
- Export JSON possible
- Récupération complète en cas de crash

### ✅ Statistiques Temps Réel
- Nombre de snapshots
- Jours uniques sauvegardés
- Taille du fichier
- Période couverte

---

## 📝 Exemples de Logs

### Démarrage Normal
```
🛡️  SYSTÈME DE SAUVEGARDE LOCALE SQLITE v2.6.41
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

✅ Base de données locale: /home/user/webapp/backups/local_backup.db
✅ Tables créées/vérifiées

📊 Statistiques Base Locale:
   Snapshots: 5
   Jours uniques: 2
   Plus ancien: 2025-10-28
   Plus récent: 2025-10-29
   Taille fichier: 0.42 MB

🔄 Mode automatique activé
   Intervalle: 360 minutes
   Appuyez sur Ctrl+C pour arrêter

🛡️ [LocalBackup] Démarrage sauvegarde...
✅ 16 lignes production sauvegardées
✅ 1 justifications sauvegardées
✅ [LocalBackup] Sauvegarde #1 terminée
   Hash: 4e7a1c51
   Taille: 6024 bytes
```

### Nettoyage Automatique
```
🗑️  3 backups > 365 jours supprimés
```

---

## 🔍 Requêtes SQL Utiles

### Voir Tous les Snapshots
```sql
SELECT 
  backup_date,
  unique_days,
  total_lines,
  total_justifications,
  created_at
FROM snapshots
ORDER BY backup_date DESC;
```

### Production d'un Jour Spécifique
```sql
SELECT *
FROM production_backup
WHERE production_date = '2025-10-29'
ORDER BY hour, team_number;
```

### Justifications du Mois
```sql
SELECT 
  production_date,
  COUNT(*) as total_justifications,
  SUM(duration_minutes) as total_downtime
FROM justifications_backup
WHERE production_date LIKE '2025-10%'
GROUP BY production_date;
```

### Statistiques Globales
```sql
SELECT 
  COUNT(DISTINCT production_date) as unique_days,
  MIN(production_date) as oldest_date,
  MAX(production_date) as newest_date,
  SUM(quantity_produced) as total_production
FROM production_backup;
```

---

## ⚠️ Dépannage

### Module SQLite Non Installé
```
❌ Module "better-sqlite3" non installé
📦 Installation requise: npm install better-sqlite3
```
**Solution** : `npm install better-sqlite3`

### Permissions Fichier
```
❌ EACCES: permission denied
```
**Solution** : `chmod +x scripts/local-backup.js`

### Erreur Connexion API
```
❌ [LocalBackup] Erreur sauvegarde: connect ECONNREFUSED
```
**Solution** : Vérifier que le serveur tourne sur `http://localhost:3000`

### Base Corrompue
```
❌ SQLITE_CORRUPT: database disk image is malformed
```
**Solution** : Supprimer `backups/local_backup.db` et relancer

---

## 📈 Avantages

### 🛡️ Garantie Maximale
- **4 couches** de sauvegarde indépendantes
- **Fichier local permanent** sur le PC
- **Survit** aux problèmes navigateur/cloud
- **Récupération** possible même en cas de crash

### ⚡ Performance
- **SQLite rapide** et léger
- **Pas d'impact** sur le navigateur
- **Backup asynchrone** non-bloquant
- **Optimisé** avec index SQL

### 🔒 Fiabilité
- **Base éprouvée** (SQLite = standard industrie)
- **Transactions ACID** garanties
- **Vérification intégrité** automatique
- **Nettoyage intelligent** automatique

### 📊 Traçabilité
- **Historique complet** 365+ jours
- **Logs détaillés** de chaque sauvegarde
- **Statistiques** temps réel
- **Audit trail** complet

---

## 🎯 Utilisation Recommandée

### Développement Local
```bash
# Terminal 1: Service principal
pm2 start ecosystem.config.cjs

# Terminal 2: Backup local (toutes les 6h)
pm2 start scripts/local-backup.js --name "local-backup"
```

### Production
```bash
# Backup local tournant en permanence
pm2 start scripts/local-backup.js --name "local-backup" --restart-delay 60000
pm2 save
```

### Crontab (Alternative)
```bash
# Ajouter dans crontab -e
# Sauvegarde toutes les 6 heures
0 */6 * * * cd /home/user/webapp && AUTO_MODE=false node scripts/local-backup.js >> /var/log/webapp-backup.log 2>&1
```

---

## 📞 Support

Pour toute question ou problème :
- Vérifier les logs : `pm2 logs local-backup`
- Vérifier les stats : Logs au démarrage du script
- Vérifier le fichier : `ls -lh backups/local_backup.db`

---

**Version** : v2.6.41  
**Auteur** : Système de Préservation Ultra-Robuste  
**Date** : 29 Octobre 2025
