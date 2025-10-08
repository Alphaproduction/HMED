#!/bin/bash

# Script de déploiement pour Ch09 Cloudflare Pages
# Utilisation: ./deploy.sh

echo "🚀 Déploiement Application Ch09 - Tableau Production Cosmétique"
echo "📅 Date: $(date)"
echo ""

# Vérifier que le build existe
if [ ! -d "dist" ]; then
    echo "📦 Building project..."
    npm run build
fi

echo "📂 Contenu du répertoire dist:"
ls -la dist/

echo ""
echo "🔧 Configuration wrangler:"
cat wrangler.jsonc

echo ""
echo "📊 Taille des fichiers de déploiement:"
du -h dist/*

echo ""
echo "✅ Projet prêt pour déploiement!"
echo ""
echo "📋 Instructions de déploiement manuel:"
echo "1. Aller sur https://dash.cloudflare.com/login"
echo "2. Créer nouveau projet Pages nommé 'ch09-stable'"
echo "3. Uploader le contenu du dossier 'dist/'"
echo "4. Configurer les variables d'environnement si nécessaire"
echo ""
echo "🌐 Le projet sera disponible à:"
echo "https://ch09-stable.pages.dev"
echo ""
echo "📋 Fichiers à uploader:"
find dist/ -type f | head -20

echo ""
echo "🎯 Projet configuré pour: ch09-stable"
echo "⚡ Application: Tableau Production Cosmétique (Solution Finale - Indicateurs Stables)"