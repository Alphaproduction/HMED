#!/bin/bash
set -e

echo "🚀 [BUILD SIMPLE v9.3.80] Démarrage..."

# 1. Nettoyer
echo "🧹 [CLEAN] Suppression dist existant..."
rm -rf dist
mkdir -p dist/static

# 2. Copier fichiers statiques PUBLIC (sans build)
echo "📦 [COPY] Copie fichiers statiques..."
cp -r public/* dist/
echo "   → Fichiers publics copiés"

# 3. Créer _routes.json pour Cloudflare Pages
echo "📝 [ROUTES] Création _routes.json..."
cat > dist/_routes.json << 'ROUTES_EOF'
{
  "version": 1,
  "include": ["/*"],
  "exclude": ["/static/*", "/*.ico", "/*.html", "/*.mp4", "/*.css", "/*.js", "/*.png", "/*.jpg", "/*.jpeg", "/*.gif", "/*.svg", "/*.woff", "/*.woff2", "/*.ttf", "/*.eot"]
}
ROUTES_EOF
echo "   → _routes.json créé"

# 4. Build backend TypeScript avec esbuild (simple)
echo "🔨 [BACKEND] Build TypeScript avec esbuild..."
npx esbuild src/index.tsx \
  --bundle \
  --format=esm \
  --platform=browser \
  --target=es2020 \
  --outfile=dist/_worker.js \
  --external:node:* \
  --external:cloudflare:* \
  --loader:.tsx=tsx \
  --loader:.ts=ts \
  --minify \
  --sourcemap=external &

ESBUILD_PID=$!

# Timeout 60s pour esbuild
TIMEOUT=60
COUNT=0
while kill -0 $ESBUILD_PID 2>/dev/null; do
  if [ $COUNT -ge $TIMEOUT ]; then
    echo "⏱️  [TIMEOUT] esbuild > 60s, kill..."
    kill -9 $ESBUILD_PID 2>/dev/null || true
    
    # Fallback: copier ancien _worker.js si existe
    if [ -f ".backup/_worker.js" ]; then
      echo "⚠️  [FALLBACK] Utilisation ancien _worker.js"
      cp .backup/_worker.js dist/_worker.js
    else
      echo "❌ [ERROR] Pas de fallback disponible"
      exit 1
    fi
    break
  fi
  COUNT=$((COUNT + 1))
  sleep 1
done

if [ ! -f "dist/_worker.js" ]; then
  echo "❌ [ERROR] dist/_worker.js non créé"
  exit 1
fi

echo "✅ [SUCCESS] Build terminé !"
echo ""
echo "📊 [STATS] Taille fichiers:"
ls -lh dist/_worker.js | awk '{print "   → _worker.js:", $5}'
du -sh dist/static | awk '{print "   → static/:", $1}'
echo ""
echo "🎯 [NEXT] Démarrer avec: pm2 start ecosystem.config.cjs"
