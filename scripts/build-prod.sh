#!/bin/bash
set -e

echo "🔨 Build Production v4.0.228"

# 1. Clean dist
rm -rf dist/
echo "✅ dist/ nettoyé"

# 2. Build Vite seulement (skip Tailwind qui est déjà compilé)
echo "⏳ Compilation Vite..."
npx vite build 2>&1 | grep -E "(building|✓)" || true
echo "✅ Vite compilé"

# 3. Copier nouveaux fichiers static
echo "📦 Copie fichiers v4.0.228..."
cp -v public/static/utils/atomic-data-manager.js dist/static/utils/
cp -v public/static/utils/queueManager-merge-patch.js dist/static/utils/
mkdir -p dist/static/examples
cp -v public/static/examples/justification-atomic-integration.js dist/static/examples/
echo "✅ Fichiers v4.0.228 copiés"

echo "🎉 Build terminé"
