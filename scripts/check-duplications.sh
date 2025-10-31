#!/bin/bash
# Script de vérification des duplications de fonctions
# Usage: npm run check:duplications

echo "🔍 Recherche des duplications de fonctions critiques..."
echo ""

# Couleurs
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Compteurs
DUPLICATIONS=0

# Fonctions à vérifier (définies dans production-calculations.js)
FUNCTIONS=(
  "calculateDowntime"
  "isBreakTime"
  "calculatePerformance"
  "getTheoreticalTargetForHour"
  "calculateConformityRate"
  "calculateEfficiency"
)

echo "📦 Fonctions centralisées dans modules/production-calculations.js:"
for func in "${FUNCTIONS[@]}"; do
  echo "  - $func()"
done
echo ""

# Rechercher les définitions dupliquées
for func in "${FUNCTIONS[@]}"; do
  echo "🔎 Recherche de '$func'..."
  
  # Compter les définitions (exclure le module central)
  # Utiliser \b pour match exact (éviter calculatePerformanceLevel)
  COUNT=$(grep -r "^function $func\b\|^const $func\b\|^  $func\b.*=.*function\|^export function $func\b" \
    --include="*.js" \
    public/static/ \
    | grep -v "modules/production-calculations.js" \
    | wc -l)
  
  if [ "$COUNT" -gt 0 ]; then
    echo -e "${RED}❌ DUPLICATION DÉTECTÉE: $COUNT définition(s) trouvée(s)${NC}"
    grep -rn "^function $func\b\|^const $func\b\|^  $func\b.*=.*function\|^export function $func\b" \
      --include="*.js" \
      public/static/ \
      | grep -v "modules/production-calculations.js" \
      | sed 's/^/     /'
    DUPLICATIONS=$((DUPLICATIONS + 1))
  else
    echo -e "${GREEN}✅ OK - Aucune duplication${NC}"
  fi
  echo ""
done

# Résumé
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
if [ "$DUPLICATIONS" -eq 0 ]; then
  echo -e "${GREEN}✅ Aucune duplication détectée !${NC}"
  echo ""
  echo "Le code utilise correctement les modules centralisés."
  exit 0
else
  echo -e "${RED}❌ $DUPLICATIONS fonction(s) dupliquée(s) détectée(s)${NC}"
  echo ""
  echo "Actions recommandées:"
  echo "  1. Supprimer les définitions dupliquées"
  echo "  2. Importer depuis modules/production-calculations.js"
  echo "  3. Consulter public/static/modules/README-MODULES.md"
  exit 1
fi
