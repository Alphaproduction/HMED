#!/bin/bash
# 🚀 BUILD RAPIDE v9.2.4
# Skip Tailwind si CSS existe déjà

set -e

echo "🚀 [BUILD FAST] Démarrage build rapide..."

# Vérifier si tailwind-output.css existe
if [ -f "./public/static/tailwind-output.css" ]; then
  echo "✅ [SKIP TAILWIND] CSS existe déjà ($(du -h ./public/static/tailwind-output.css | cut -f1))"
else
  echo "🎨 [BUILD TAILWIND] CSS manquant, génération..."
  npm run build:tailwind
fi

# Build Vite uniquement
echo "📦 [BUILD VITE] Compilation TypeScript..."
npx vite build

echo "✅ [BUILD FAST] Terminé avec succès!"
