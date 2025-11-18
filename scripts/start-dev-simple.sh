#!/bin/bash

echo "🚀 Démarrage Dev Server v4.0.228 (Simple Mode)"

# 1. Tuer processus existants proprement
echo "⏹️ Arrêt des processus existants..."
fuser -k 3000/tcp 2>/dev/null || true
pkill -f "wrangler.*pages.*dev" 2>/dev/null || true
sleep 2
echo "✅ Port 3000 libéré"

# 2. Vérifier que dist existe
if [ ! -d "/home/user/webapp/dist" ]; then
  echo "❌ Erreur: dist/ n'existe pas"
  echo "💡 Exécutez d'abord: npm run build:fast"
  exit 1
fi

# 3. Démarrer Wrangler en background
echo "⏳ Démarrage Wrangler..."
cd /home/user/webapp
nohup npx wrangler pages dev dist --d1=aic-760-production --local --ip 0.0.0.0 --port 3000 > /tmp/wrangler.log 2>&1 &

WRANGLER_PID=$!
echo "✅ Serveur démarré (PID: $WRANGLER_PID)"
echo "📋 Logs: tail -f /tmp/wrangler.log"
echo "🌐 URL: http://localhost:3000"
echo ""
echo "⏳ Attente initialisation (10s)..."
sleep 10

# 4. Test connexion
if curl -s -o /dev/null -w "%{http_code}" http://localhost:3000 | grep -q 200; then
  echo "✅ Serveur opérationnel!"
  echo "🌐 Accès: http://localhost:3000"
else
  echo "⚠️ Serveur pas encore prêt"
  echo "💡 Attendez 10s de plus et testez: curl http://localhost:3000"
fi
