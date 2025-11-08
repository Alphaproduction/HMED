#!/bin/bash

# Script de test complet du système de production
# v4.0.119 - Test de A à Z

echo "╔══════════════════════════════════════════════════════════════════════════════╗"
echo "║           🧪 TEST COMPLET DU SYSTÈME DE PRODUCTION v4.0.119                 ║"
echo "╚══════════════════════════════════════════════════════════════════════════════╝"
echo ""

BASE_URL="http://localhost:3000"
DATE=$(date +%Y-%m-%d)
TIMESTAMP=$(date +%s)

# Couleurs
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Compteurs
TESTS_PASSED=0
TESTS_FAILED=0

# Fonction de test
test_api() {
    local name="$1"
    local method="$2"
    local endpoint="$3"
    local data="$4"
    local expected_status="$5"
    
    echo -n "  ➤ $name... "
    
    if [ "$method" = "GET" ]; then
        response=$(curl -s -w "\n%{http_code}" "$BASE_URL$endpoint")
    else
        response=$(curl -s -w "\n%{http_code}" -X "$method" -H "Content-Type: application/json" -d "$data" "$BASE_URL$endpoint")
    fi
    
    status_code=$(echo "$response" | tail -n1)
    body=$(echo "$response" | head -n-1)
    
    if [ "$status_code" = "$expected_status" ]; then
        echo -e "${GREEN}✓ PASS${NC} (HTTP $status_code)"
        ((TESTS_PASSED++))
        return 0
    else
        echo -e "${RED}✗ FAIL${NC} (HTTP $status_code, expected $expected_status)"
        echo "     Response: $body"
        ((TESTS_FAILED++))
        return 1
    fi
}

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "📋 PHASE 1: TESTS DE BASE"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

test_api "Health Check" "GET" "/api/health" "" "200"
test_api "Page d'accueil" "GET" "/" "" "200"
test_api "Static Assets" "GET" "/static/app.js" "" "200"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "📊 PHASE 2: TESTS API PRODUCTION"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Test 1: Créer une entrée de production
test_api "Création entrée 09:00 Équipe 1" "POST" "/api/production/ensure" \
    "{\"date\":\"$DATE\",\"hour\":\"09:00\",\"team_number\":1}" "200"

# Test 2: Vérifier que la duplication ne cause pas d'erreur
test_api "Duplication entrée (doit ignorer)" "POST" "/api/production/ensure" \
    "{\"date\":\"$DATE\",\"hour\":\"09:00\",\"team_number\":1}" "200"

# Test 3: Récupérer les données de production
test_api "Récupération données du jour" "GET" "/api/production/$DATE" "" "200"

# Test 4: Mettre à jour une entrée
test_api "Mise à jour quantité produite" "PUT" "/api/production/1" \
    "{\"quantity_produced\":1800,\"quantity_compliant\":1750}" "200"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "⚙️ PHASE 3: TESTS API JUSTIFICATIONS"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Test justification
JUSTIF_DATA='{
  "hour":"09:00",
  "team":1,
  "downtime":15,
  "type":"planned",
  "impactTRS":false,
  "impactTRG":true,
  "justifications":[{
    "equipment":"Pause Opérateur",
    "cause":"Pause café",
    "duration":15,
    "category":"pause_operateur",
    "type":"planned"
  }]
}'

test_api "Ajout justification pause" "POST" "/api/justifications/save" "$JUSTIF_DATA" "200"
test_api "Récupération justifications" "GET" "/api/justifications/$DATE" "" "200"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🔄 PHASE 4: TESTS DE SYNCHRONISATION"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

test_api "Vérification sync" "POST" "/api/production/sync/check" \
    "{\"date\":\"$DATE\",\"timestamp\":$TIMESTAMP}" "200"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "📈 RÉSUMÉ DES TESTS"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

TOTAL=$((TESTS_PASSED + TESTS_FAILED))
SUCCESS_RATE=$((TESTS_PASSED * 100 / TOTAL))

echo "  Total: $TOTAL tests"
echo -e "  ${GREEN}Réussis: $TESTS_PASSED${NC}"
echo -e "  ${RED}Échoués: $TESTS_FAILED${NC}"
echo "  Taux de réussite: $SUCCESS_RATE%"
echo ""

if [ $TESTS_FAILED -eq 0 ]; then
    echo -e "${GREEN}╔══════════════════════════════════════════╗${NC}"
    echo -e "${GREEN}║  ✓ TOUS LES TESTS ONT RÉUSSI !          ║${NC}"
    echo -e "${GREEN}╚══════════════════════════════════════════╝${NC}"
    exit 0
else
    echo -e "${RED}╔══════════════════════════════════════════╗${NC}"
    echo -e "${RED}║  ✗ CERTAINS TESTS ONT ÉCHOUÉ            ║${NC}"
    echo -e "${RED}╚══════════════════════════════════════════╝${NC}"
    exit 1
fi
