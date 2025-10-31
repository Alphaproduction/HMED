#!/bin/bash

# ====================================================================
# SCRIPT D'ANALYSE DES MÉTHODES DE app.js
# Catégorise automatiquement les méthodes pour la refactorisation
# ====================================================================

echo "🔍 ANALYSE DES MÉTHODES DE app.js"
echo "=================================="
echo ""

APP_FILE="public/static/app.js"

if [ ! -f "$APP_FILE" ]; then
  echo "❌ Fichier $APP_FILE introuvable"
  exit 1
fi

# ====================================================================
# 1. STATISTIQUES GLOBALES
# ====================================================================
echo "📊 STATISTIQUES GLOBALES"
echo "------------------------"

TOTAL_LINES=$(wc -l < "$APP_FILE")
TOTAL_METHODS=$(grep -c "^\s*[a-zA-Z_][a-zA-Z0-9_]*(" "$APP_FILE")
ASYNC_METHODS=$(grep -c "^\s*async\s" "$APP_FILE")
FILE_SIZE=$(du -h "$APP_FILE" | cut -f1)

echo "Lignes totales:     $TOTAL_LINES"
echo "Méthodes totales:   $TOTAL_METHODS"
echo "Méthodes async:     $ASYNC_METHODS"
echo "Taille fichier:     $FILE_SIZE"
echo ""

# ====================================================================
# 2. CATÉGORISATION DES MÉTHODES
# ====================================================================

echo "📦 CATÉGORISATION DES MÉTHODES"
echo "------------------------------"
echo ""

# Méthodes DATA (chargement, sauvegarde, suppression)
echo "🗄️  MÉTHODES DATA (Candidats pour data-service.js):"
grep -n "^\s*\(async\s\)\?\(load\|fetch\|save\|delete\|get\|set\|update\)" "$APP_FILE" | \
  grep -o ":\s*[a-zA-Z_][a-zA-Z0-9_]*(" | \
  sed 's/:\s*//' | sed 's/($//' | sort -u | head -30
echo ""

# Méthodes UI (render, update, show, hide)
echo "🎨 MÉTHODES UI (Candidats pour ui/ modules):"
grep -n "^\s*\(render\|update.*Display\|show\|hide\|toggle\|create.*HTML\)" "$APP_FILE" | \
  grep -o ":\s*[a-zA-Z_][a-zA-Z0-9_]*(" | \
  sed 's/:\s*//' | sed 's/($//' | sort -u | head -30
echo ""

# Méthodes CALCUL (calculate, compute)
echo "🧮 MÉTHODES CALCUL (Candidats pour calculations/ modules):"
grep -n "^\s*\(calculate\|compute\|get.*Target\|is.*Time\)" "$APP_FILE" | \
  grep -o ":\s*[a-zA-Z_][a-zA-Z0-9_]*(" | \
  sed 's/:\s*//' | sed 's/($//' | sort -u | head -20
echo ""

# Méthodes CHART (graphiques)
echo "📈 MÉTHODES CHART (Candidats pour ui/chart-manager.js):"
grep -n "^\s*\(.*Chart\|.*Graph\|updateRealtime\)" "$APP_FILE" | \
  grep -o ":\s*[a-zA-Z_][a-zA-Z0-9_]*(" | \
  sed 's/:\s*//' | sed 's/($//' | sort -u | head -20
echo ""

# Méthodes AI (intelligence artificielle)
echo "🤖 MÉTHODES AI (Candidats pour features/ai-*.js):"
grep -n "^\s*\(.*AI\|.*Chat\|.*Diagnostic\|.*Report\|.*Solution\)" "$APP_FILE" | \
  grep -o ":\s*[a-zA-Z_][a-zA-Z0-9_]*(" | \
  sed 's/:\s*//' | sed 's/($//' | sort -u | head -20
echo ""

# Méthodes DOWNTIME (temps d'arrêt)
echo "⏱️  MÉTHODES DOWNTIME (Candidats pour features/downtime-management.js):"
grep -n "^\s*\(.*Downtime\|.*Justification\|.*Arrêt\)" "$APP_FILE" | \
  grep -o ":\s*[a-zA-Z_][a-zA-Z0-9_]*(" | \
  sed 's/:\s*//' | sed 's/($//' | sort -u | head -20
echo ""

# Méthodes TEAM (équipes)
echo "👥 MÉTHODES TEAM (Candidats pour features/team-management.js):"
grep -n "^\s*\(.*Team\|.*Équipe\|filter.*Team\)" "$APP_FILE" | \
  grep -o ":\s*[a-zA-Z_][a-zA-Z0-9_]*(" | \
  sed 's/:\s*//' | sed 's/($//' | sort -u | head -15
echo ""

# Méthodes MODAL (modales)
echo "🪟 MÉTHODES MODAL (Candidats pour ui/modal-manager.js):"
grep -n "^\s*\(open.*Modal\|close.*Modal\|show.*Modal\|create.*Modal\)" "$APP_FILE" | \
  grep -o ":\s*[a-zA-Z_][a-zA-Z0-9_]*(" | \
  sed 's/:\s*//' | sed 's/($//' | sort -u | head -15
echo ""

# Méthodes CACHE (localStorage)
echo "💾 MÉTHODES CACHE (Candidats pour data/cache-service.js):"
grep -n "^\s*\(.*Cache\|.*Storage\|restore\|backup\)" "$APP_FILE" | \
  grep -o ":\s*[a-zA-Z_][a-zA-Z0-9_]*(" | \
  sed 's/:\s*//' | sed 's/($//' | sort -u | head -15
echo ""

# Méthodes KPI (indicateurs)
echo "📊 MÉTHODES KPI (Candidats pour ui/kpi-display.js):"
grep -n "^\s*\(.*TRS\|.*TRG\|.*TRQ\|.*KPI\|.*Performance\)" "$APP_FILE" | \
  grep -o ":\s*[a-zA-Z_][a-zA-Z0-9_]*(" | \
  sed 's/:\s*//' | sed 's/($//' | sort -u | head -20
echo ""

# ====================================================================
# 3. COMPLEXITÉ PAR MÉTHODE (top 20)
# ====================================================================

echo "🔥 TOP 20 MÉTHODES LES PLUS LONGUES"
echo "------------------------------------"
echo ""

# Trouver les méthodes les plus longues (approximation par nombre de lignes entre définition et fin)
# Note: Ceci est une approximation simple

awk '
/^\s*[a-zA-Z_][a-zA-Z0-9_]*\(/ {
  if (method_name != "") {
    lines = NR - method_start
    print lines " lignes : " method_name " (ligne " method_start ")"
  }
  method_name = $0
  gsub(/^\s*/, "", method_name)
  gsub(/\(.*/, "", method_name)
  method_start = NR
}
END {
  if (method_name != "") {
    lines = NR - method_start
    print lines " lignes : " method_name " (ligne " method_start ")"
  }
}
' "$APP_FILE" | sort -rn | head -20

echo ""
echo "✅ Analyse terminée !"
echo ""
echo "📋 RECOMMANDATIONS:"
echo "  1. Commencer par extraire les modules DATA (base des autres)"
echo "  2. Ensuite les modules UI (table-renderer en priorité)"
echo "  3. Puis les features métier (downtime, team, production)"
echo "  4. Enfin les modules AI (plus complexes)"
