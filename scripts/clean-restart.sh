#!/bin/bash
# 🚀 Script de Redémarrage Propre
# Nettoie le cache Wrangler et redémarre le service PM2

cd /home/user/webapp

echo "🛑 Arrêt du service..."
pm2 delete tableau-production 2>/dev/null || true

echo "🧹 Nettoyage du cache Wrangler..."
rm -rf .wrangler/tmp

echo "🔌 Libération du port 3000..."
fuser -k 3000/tcp 2>/dev/null || true

echo "⏳ Attente de 2 secondes..."
sleep 2

echo "🚀 Redémarrage du service..."
pm2 start ecosystem.config.cjs

echo "✅ Service redémarré !"
pm2 list

echo ""
echo "🏥 Health Check..."
sleep 3
curl -s http://localhost:3000/api/production/2025-10-31 | jq -r '.success' && echo "✅ API fonctionne !" || echo "❌ API ne répond pas"
