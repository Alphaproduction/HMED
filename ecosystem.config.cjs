/**
 * Configuration PM2 pour le serveur de développement
 * Version robuste avec timeouts appropriés
 */

module.exports = {
  apps: [
    {
      name: 'webapp-dev',
      script: 'npx',
      args: 'wrangler pages dev dist --d1=aic-760-production --local --ip 0.0.0.0 --port 3000',
      cwd: '/home/user/webapp/webapp',
      env: {
        NODE_ENV: 'development',
        PORT: 3000
      },
      // PM2 options - Configuration robuste
      instances: 1,
      exec_mode: 'fork',
      watch: false,
      autorestart: false, // 🚀 DÉSACTIVÉ pour éviter les boucles de redémarrage
      max_restarts: 1, // Maximum 1 restart automatique
      min_uptime: '5s',
      restart_delay: 3000, // Attendre 3s avant restart
      
      // Logs
      error_file: '/home/user/.pm2/logs/webapp-error.log',
      out_file: '/home/user/.pm2/logs/webapp-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
      
      // Timeouts augmentés pour Wrangler (compilation lente)
      kill_timeout: 10000, // 10s pour tuer proprement
      listen_timeout: 30000, // 30s pour démarrer (wrangler compile)
      shutdown_with_message: false,
      
      // Signaux de contrôle
      kill_signal: 'SIGTERM', // Signal propre d'abord
      wait_ready: false // Ne pas attendre signal "ready"
    }
  ]
};
