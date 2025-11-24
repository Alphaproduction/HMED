#!/bin/bash
# 🚀 BUILD OPTIMISÉ v9.2.4
# Gère les timeouts et optimise le processus

set -e

echo "🚀 [BUILD OPTIMIZED] Démarrage..."

# Fonction pour vérifier si un processus tourne
check_process() {
  if pgrep -f "$1" > /dev/null; then
    echo "⚠️  Processus '$1' détecté, arrêt..."
    pkill -f "$1" || true
    sleep 2
  fi
}

# Nettoyer processus qui peuvent bloquer
echo "🧹 [CLEAN] Nettoyage processus..."
check_process "tailwindcss"
check_process "vite build"

# Étape 1: Tailwind (avec timeout)
if [ -f "./public/static/tailwind-output.css" ]; then
  AGE=$(find ./public/static/tailwind-output.css -mtime +1 2>/dev/null | wc -l)
  if [ "$AGE" -eq "0" ]; then
    echo "✅ [SKIP TAILWIND] CSS récent (< 24h)"
    SKIP_TAILWIND=true
  fi
fi

if [ "$SKIP_TAILWIND" != "true" ]; then
  echo "🎨 [TAILWIND] Génération CSS (timeout 60s)..."
  timeout 60s npm run build:tailwind || {
    echo "⏱️  [TAILWIND] Timeout, utilisation CSS existant"
  }
fi

# Étape 2: Vite (avec retry)
echo "📦 [VITE] Build (3 tentatives max)..."
RETRY=0
MAX_RETRY=3

while [ $RETRY -lt $MAX_RETRY ]; do
  if timeout 120s npx vite build; then
    echo "✅ [BUILD] Succès!"
    
    # 🔥 v9.3.63: COPIER FICHIERS STATIC (critical pour app.js, production-sync.js, etc.)
    echo "📁 [COPY] Copie public/static → dist/static..."
    rm -rf dist/static
    cp -r public/static dist/
    echo "✅ [COPY] Fichiers static copiés!"
    
    exit 0
  else
    RETRY=$((RETRY+1))
    if [ $RETRY -lt $MAX_RETRY ]; then
      echo "⚠️  [RETRY] Tentative $RETRY/$MAX_RETRY..."
      sleep 5
    fi
  fi
done

echo "❌ [BUILD] Échec après $MAX_RETRY tentatives"
echo "💡 [HINT] Le dist existant sera utilisé"
exit 1
