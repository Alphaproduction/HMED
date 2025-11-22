#!/bin/bash

# 🛡️ Script de Build Sécurisé v9.3.15
# Évite les conflits esbuild lors du build

set -e  # Exit on error

echo "🛡️  [SAFE BUILD] Démarrage..."

# 1️⃣ Arrêter PM2 proprement
echo "🛑 [STOP] Arrêt du serveur PM2..."
pm2 stop webapp-dev 2>/dev/null || echo "   ℹ️  PM2 déjà arrêté"
sleep 1

# 2️⃣ Tuer les processus résiduels (au cas où)
echo "🧹 [CLEANUP] Nettoyage des processus résiduels..."
pkill -9 -f "esbuild.*service" 2>/dev/null || true
pkill -9 -f "workerd" 2>/dev/null || true
sleep 1

# 3️⃣ Vérifier qu'aucun processus n'est actif
ACTIVE_PROCESSES=$(ps aux | grep -E "(esbuild.*service|workerd)" | grep -v grep | wc -l)
if [ "$ACTIVE_PROCESSES" -gt 0 ]; then
    echo "⚠️  [WARNING] $ACTIVE_PROCESSES processus encore actifs, attente..."
    sleep 2
fi

# 4️⃣ Build Vite
echo "📦 [BUILD] Lancement de Vite..."
npx vite build

# 5️⃣ Redémarrer PM2
echo "🚀 [START] Redémarrage du serveur..."
pm2 restart webapp-dev

echo "✅ [SUCCESS] Build terminé avec succès !"
echo ""
echo "📍 Application disponible sur:"
echo "   http://localhost:3000"
