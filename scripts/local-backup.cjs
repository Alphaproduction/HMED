#!/usr/bin/env node

/**
 * 🛡️ SYSTÈME DE SAUVEGARDE LOCALE SQLITE
 * v2.6.41 - Garantie maximale avec base de données locale permanente
 * 
 * Ce script s'exécute sur le PC local et sauvegarde TOUTES les données
 * de production dans une base SQLite locale pour ZÉRO perte garantie.
 * 
 * Fonctionnalités:
 * - Sauvegarde automatique périodique (configurable)
 * - Base SQLite locale permanente (365+ jours)
 * - Restauration complète possible depuis fichier local
 * - Indépendant du navigateur (ne dépend pas de localStorage/IndexedDB)
 */

const fs = require('fs');
const path = require('path');
const https = require('https');

// ==========================================
// 📁 CONFIGURATION
// ==========================================

const CONFIG = {
  // URL de l'API de production (sandbox ou production)
  API_BASE_URL: process.env.API_URL || 'http://localhost:3000',
  
  // Chemin de la base de données SQLite locale
  DB_PATH: process.env.DB_PATH || path.join(__dirname, '../backups/local_backup.db'),
  
  // Intervalle de sauvegarde automatique (en millisecondes)
  // Par défaut: 6 heures (6 * 60 * 60 * 1000)
  BACKUP_INTERVAL: parseInt(process.env.BACKUP_INTERVAL) || 6 * 60 * 60 * 1000,
  
  // Activer mode automatique (true) ou manuel (false)
  AUTO_MODE: process.env.AUTO_MODE !== 'false',
  
  // Rétention minimale (jours)
  MIN_RETENTION_DAYS: 365,
  
  // Activer les logs détaillés
  VERBOSE: process.env.VERBOSE === 'true'
};

// ==========================================
// 🗄️ MODULE SQLITE (Installation requise)
// ==========================================

let Database;
try {
  Database = require('better-sqlite3');
} catch (error) {
  console.error('❌ Module "better-sqlite3" non installé');
  console.error('📦 Installation requise: npm install better-sqlite3');
  console.error('ℹ️  Ce module permet la sauvegarde locale permanente des données');
  process.exit(1);
}

// ==========================================
// 🔧 CLASSE DE GESTION BACKUP LOCAL
// ==========================================

class LocalBackupManager {
  constructor() {
    this.db = null;
    this.backupCount = 0;
    this.lastBackupTime = null;
  }

  /**
   * Initialiser la base de données SQLite locale
   */
  initDatabase() {
    try {
      // Créer le dossier backups s'il n'existe pas
      const backupDir = path.dirname(CONFIG.DB_PATH);
      if (!fs.existsSync(backupDir)) {
        fs.mkdirSync(backupDir, { recursive: true });
        console.log(`📁 Dossier créé: ${backupDir}`);
      }

      // Ouvrir/créer la base SQLite
      this.db = new Database(CONFIG.DB_PATH);
      console.log(`✅ Base de données locale: ${CONFIG.DB_PATH}`);

      // Créer les tables si elles n'existent pas
      this.createTables();
      
      // Afficher les statistiques
      this.showStats();
      
    } catch (error) {
      console.error('❌ Erreur initialisation base de données:', error.message);
      throw error;
    }
  }

  /**
   * Créer les tables de sauvegarde
   */
  createTables() {
    // Table: snapshots (métadonnées des backups)
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS snapshots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        backup_date TEXT NOT NULL,
        backup_timestamp INTEGER NOT NULL,
        unique_days INTEGER,
        total_lines INTEGER,
        total_justifications INTEGER,
        integrity_hash TEXT,
        data_json TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Table: production_backup (données de production)
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS production_backup (
        id INTEGER PRIMARY KEY,
        production_date TEXT NOT NULL,
        hour TEXT NOT NULL,
        team_number INTEGER NOT NULL,
        quantity_produced INTEGER,
        quantity_compliant INTEGER,
        downtime_minutes REAL,
        operator_comment TEXT,
        fabrication_order TEXT,
        batch_number TEXT,
        backup_timestamp INTEGER NOT NULL,
        UNIQUE(id, backup_timestamp)
      )
    `);

    // Table: justifications_backup
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS justifications_backup (
        id INTEGER PRIMARY KEY,
        production_date TEXT NOT NULL,
        hour TEXT NOT NULL,
        team_number INTEGER NOT NULL,
        category TEXT,
        reason TEXT,
        duration_minutes REAL,
        priority TEXT,
        status TEXT,
        backup_timestamp INTEGER NOT NULL,
        UNIQUE(id, backup_timestamp)
      )
    `);

    // Index pour performances
    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_production_date ON production_backup(production_date);
      CREATE INDEX IF NOT EXISTS idx_justifications_date ON justifications_backup(production_date);
      CREATE INDEX IF NOT EXISTS idx_snapshots_date ON snapshots(backup_date);
    `);

    if (CONFIG.VERBOSE) {
      console.log('✅ Tables créées/vérifiées');
    }
  }

  /**
   * Récupérer les données depuis l'API
   */
  async fetchDataFromAPI() {
    return new Promise((resolve, reject) => {
      const url = `${CONFIG.API_BASE_URL}/api/data/preservation/backup`;
      
      if (CONFIG.VERBOSE) {
        console.log(`📡 Fetching data from: ${url}`);
      }

      const options = {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        }
      };

      const request = (url.startsWith('https') ? https : require('http')).request(url, options, (res) => {
        let data = '';
        
        res.on('data', (chunk) => {
          data += chunk;
        });
        
        res.on('end', () => {
          try {
            const jsonData = JSON.parse(data);
            if (jsonData.success) {
              resolve(jsonData);
            } else {
              reject(new Error(`API error: ${jsonData.error || 'Unknown error'}`));
            }
          } catch (error) {
            reject(new Error(`Parse error: ${error.message}`));
          }
        });
      });

      request.on('error', (error) => {
        reject(error);
      });

      // Envoyer la requête avec date actuelle
      request.write(JSON.stringify({ date: new Date().toISOString().split('T')[0] }));
      request.end();
    });
  }

  /**
   * Sauvegarder les données dans SQLite local
   */
  async createBackup() {
    try {
      console.log('🛡️ [LocalBackup] Démarrage sauvegarde...');
      
      // 1. Récupérer les données depuis l'API
      const apiData = await this.fetchDataFromAPI();
      
      if (!apiData.snapshot) {
        throw new Error('No snapshot data received from API');
      }

      const { snapshot, stats } = apiData;
      const timestamp = Date.now();
      const today = new Date().toISOString().split('T')[0];

      // 2. Sauvegarder le snapshot complet (métadonnées)
      const insertSnapshot = this.db.prepare(`
        INSERT INTO snapshots (
          backup_date, backup_timestamp, unique_days, total_lines,
          total_justifications, integrity_hash, data_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
      `);

      insertSnapshot.run(
        today,
        timestamp,
        stats.production_lines || 0,
        stats.production_lines || 0,
        stats.justifications || 0,
        snapshot.integrity_hash,
        JSON.stringify(snapshot)
      );

      // 3. Sauvegarder les données de production
      if (snapshot.production && snapshot.production.length > 0) {
        const insertProduction = this.db.prepare(`
          INSERT OR REPLACE INTO production_backup (
            id, production_date, hour, team_number, quantity_produced,
            quantity_compliant, downtime_minutes, operator_comment,
            fabrication_order, batch_number, backup_timestamp
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        const insertMany = this.db.transaction((rows) => {
          for (const row of rows) {
            insertProduction.run(
              row.id, row.production_date, row.hour, row.team_number,
              row.quantity_produced, row.quantity_compliant, row.downtime_minutes,
              row.operator_comment || '', row.fabrication_order || '',
              row.batch_number || '', timestamp
            );
          }
        });

        insertMany(snapshot.production);
        console.log(`✅ ${snapshot.production.length} lignes production sauvegardées`);
      }

      // 4. Sauvegarder les justifications
      if (snapshot.justifications && snapshot.justifications.length > 0) {
        const insertJustification = this.db.prepare(`
          INSERT OR REPLACE INTO justifications_backup (
            id, production_date, hour, team_number, category, reason,
            duration_minutes, priority, status, backup_timestamp
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        const insertMany = this.db.transaction((rows) => {
          for (const row of rows) {
            insertJustification.run(
              row.id, row.production_date, row.hour, row.team_number,
              row.category || '', row.reason || '', row.duration_minutes || 0,
              row.priority || 'medium', row.status || 'pending', timestamp
            );
          }
        });

        insertMany(snapshot.justifications);
        console.log(`✅ ${snapshot.justifications.length} justifications sauvegardées`);
      }

      // 5. Nettoyage des anciennes données (>365 jours)
      this.cleanupOldBackups();

      this.backupCount++;
      this.lastBackupTime = new Date().toISOString();
      
      console.log(`✅ [LocalBackup] Sauvegarde #${this.backupCount} terminée`);
      console.log(`   Hash: ${snapshot.integrity_hash}`);
      console.log(`   Taille: ${stats.total_size_bytes} bytes`);
      
      return true;
      
    } catch (error) {
      console.error('❌ [LocalBackup] Erreur sauvegarde:', error.message);
      return false;
    }
  }

  /**
   * Nettoyer les anciennes sauvegardes (>365 jours)
   */
  cleanupOldBackups() {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - CONFIG.MIN_RETENTION_DAYS);
      const cutoffStr = cutoffDate.toISOString().split('T')[0];

      // Compter avant suppression
      const countBefore = this.db.prepare(`
        SELECT COUNT(*) as count FROM snapshots WHERE backup_date < ?
      `).get(cutoffStr);

      if (countBefore.count > 0) {
        // Supprimer snapshots
        this.db.prepare(`DELETE FROM snapshots WHERE backup_date < ?`).run(cutoffStr);
        
        // Supprimer production
        this.db.prepare(`
          DELETE FROM production_backup 
          WHERE production_date < ?
        `).run(cutoffStr);
        
        // Supprimer justifications
        this.db.prepare(`
          DELETE FROM justifications_backup 
          WHERE production_date < ?
        `).run(cutoffStr);

        console.log(`🗑️  ${countBefore.count} backups > ${CONFIG.MIN_RETENTION_DAYS} jours supprimés`);
      }
      
    } catch (error) {
      console.error('⚠️  Erreur nettoyage:', error.message);
    }
  }

  /**
   * Afficher les statistiques de la base locale
   */
  showStats() {
    try {
      const stats = this.db.prepare(`
        SELECT 
          COUNT(*) as total_snapshots,
          MIN(backup_date) as oldest_backup,
          MAX(backup_date) as newest_backup
        FROM snapshots
      `).get();

      const prodCount = this.db.prepare(`
        SELECT COUNT(DISTINCT production_date) as unique_days
        FROM production_backup
      `).get();

      console.log('\n📊 Statistiques Base Locale:');
      console.log(`   Snapshots: ${stats.total_snapshots}`);
      console.log(`   Jours uniques: ${prodCount.unique_days}`);
      console.log(`   Plus ancien: ${stats.oldest_backup || 'N/A'}`);
      console.log(`   Plus récent: ${stats.newest_backup || 'N/A'}`);
      
      // Taille du fichier
      if (fs.existsSync(CONFIG.DB_PATH)) {
        const fileStats = fs.statSync(CONFIG.DB_PATH);
        const sizeMB = (fileStats.size / 1024 / 1024).toFixed(2);
        console.log(`   Taille fichier: ${sizeMB} MB`);
      }
      console.log('');
      
    } catch (error) {
      console.error('⚠️  Erreur stats:', error.message);
    }
  }

  /**
   * Boucle de sauvegarde automatique
   */
  startAutoBackup() {
    console.log('🔄 Mode automatique activé');
    console.log(`   Intervalle: ${CONFIG.BACKUP_INTERVAL / 1000 / 60} minutes`);
    console.log(`   Appuyez sur Ctrl+C pour arrêter\n`);

    // Première sauvegarde immédiate
    this.createBackup();

    // Planifier les sauvegardes suivantes
    setInterval(() => {
      this.createBackup();
    }, CONFIG.BACKUP_INTERVAL);
  }

  /**
   * Fermer proprement la base de données
   */
  close() {
    if (this.db) {
      this.db.close();
      console.log('✅ Base de données fermée proprement');
    }
  }
}

// ==========================================
// 🚀 POINT D'ENTRÉE PRINCIPAL
// ==========================================

async function main() {
  console.log('🛡️  SYSTÈME DE SAUVEGARDE LOCALE SQLITE v2.6.41');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  const manager = new LocalBackupManager();

  try {
    // Initialiser la base de données
    manager.initDatabase();

    // Gestion de la fermeture propre
    process.on('SIGINT', () => {
      console.log('\n⚠️  Arrêt demandé...');
      manager.close();
      process.exit(0);
    });

    // Mode automatique ou manuel
    if (CONFIG.AUTO_MODE) {
      manager.startAutoBackup();
    } else {
      console.log('📝 Mode manuel - Sauvegarde unique');
      const success = await manager.createBackup();
      manager.close();
      process.exit(success ? 0 : 1);
    }
    
  } catch (error) {
    console.error('❌ Erreur fatale:', error.message);
    manager.close();
    process.exit(1);
  }
}

// Exécuter si appelé directement
if (require.main === module) {
  main();
}

module.exports = { LocalBackupManager, CONFIG };
