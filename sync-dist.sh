#!/bin/bash
# Script de synchronisation public/ → dist/
# Évite le timeout de `npm run build` en copiant manuellement les fichiers statiques

set -e

echo "🔄 Synchronisation public/ → dist/static/"

# Supprimer l'ancien dist/static
if [ -d "dist/static" ]; then
    echo "🗑️  Suppression de l'ancien dist/static..."
    rm -rf dist/static
fi

# Copier public/static vers dist/
echo "📋 Copie de public/static vers dist/..."
cp -r public/static dist/

# Supprimer les fichiers obsolètes si présents (sécurité)
echo "🧹 Nettoyage des fichiers obsolètes..."
rm -f dist/static/utils/atomic-data-manager.js \
      dist/static/utils/queueManager*.js \
      dist/static/utils/SaveMonitor.js \
      dist/static/utils/data-preservation.js \
      dist/static/components/SaveStatusIndicator.js \
      2>/dev/null || true

# Compter les fichiers synchronisés
FILES_COUNT=$(find dist/static -type f | wc -l)
echo "✅ Synchronisation terminée : $FILES_COUNT fichiers"

# Afficher les nouveaux fichiers core/
echo ""
echo "📦 Fichiers core v4.0.267 :"
ls -lh dist/static/core/*.js 2>/dev/null | awk '{print "  - " $9 " (" $5 ")"}'

echo ""
echo "🎯 Redémarrez PM2 pour appliquer les changements :"
echo "   pm2 restart webapp-dev"
