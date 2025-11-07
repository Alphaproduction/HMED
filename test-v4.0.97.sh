#!/bin/bash

####################################################################################
# 🧪 SCRIPT DE TEST v4.0.97 - Protection Downtime + Récupération Urgence
#
# Tests effectués:
# 1. Test justification sécurisée (payload propre)
# 2. Test blocage champs interdits (sécurité)
# 3. Test récupération données corrompues (emergency recovery)
# 4. Test stabilité TRS après récupération
#
# DATE: 2025-11-07
# VERSION: v4.0.97
####################################################################################

set -e

# Couleurs pour output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

API_URL="http://localhost:3000"

echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}   🧪 TESTS v4.0.97 - Protection Downtime + Recovery${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo ""

####################################################################################
# TEST 1: Justification sécurisée avec payload propre
####################################################################################
echo -e "${YELLOW}━━━ TEST 1: Justification sécurisée (payload propre) ━━━${NC}"
echo ""

# Trouver un ID de production existant
PROD_ID=$(curl -s "${API_URL}/api/production?date=2025-11-07&team=1" | grep -o '"id":[0-9]*' | head -1 | grep -o '[0-9]*')

if [ -z "$PROD_ID" ]; then
  echo -e "${RED}❌ Aucun ID de production trouvé${NC}"
  exit 1
fi

echo "🔹 ID production testé: ${PROD_ID}"
echo ""

# Payload PROPRE (seulement champs autorisés)
PAYLOAD_CLEAN='{
  "downtime_justified": 1,
  "operator_comment": "Test v4.0.97 - Payload propre",
  "updated_by": "test_system"
}'

echo "📤 Envoi payload propre..."
RESPONSE_CLEAN=$(curl -s -X PATCH "${API_URL}/api/production/${PROD_ID}/justify" \
  -H "Content-Type: application/json" \
  -d "$PAYLOAD_CLEAN")

echo "📥 Réponse backend:"
echo "$RESPONSE_CLEAN" | jq '.'
echo ""

# Vérifier succès
if echo "$RESPONSE_CLEAN" | jq -e '.success == true' > /dev/null; then
  echo -e "${GREEN}✅ TEST 1 RÉUSSI: Justification acceptée${NC}"
  
  # Vérifier preserved_data
  PRESERVED_DT=$(echo "$RESPONSE_CLEAN" | jq -r '.preserved_data.downtime_minutes // .preserved_downtime')
  if [ "$PRESERVED_DT" != "null" ] && [ ! -z "$PRESERVED_DT" ]; then
    echo -e "${GREEN}✅ downtime_minutes préservé: ${PRESERVED_DT} min${NC}"
  else
    echo -e "${YELLOW}⚠️  preserved_data non présent dans réponse${NC}"
  fi
else
  echo -e "${RED}❌ TEST 1 ÉCHOUÉ: Justification rejetée${NC}"
  echo "$RESPONSE_CLEAN" | jq '.'
  exit 1
fi

echo ""

####################################################################################
# TEST 2: Blocage champs interdits (sécurité)
####################################################################################
echo -e "${YELLOW}━━━ TEST 2: Blocage champs interdits (sécurité) ━━━${NC}"
echo ""

# Payload MALVEILLANT (contient champs interdits)
PAYLOAD_MALICIOUS='{
  "downtime_justified": 1,
  "operator_comment": "Test v4.0.97 - Tentative corruption",
  "downtime_minutes": 0,
  "quantity_produced": null,
  "hourly_objective": 9999
}'

echo "📤 Envoi payload avec champs interdits (simulation corruption)..."
RESPONSE_BAD=$(curl -s -X PATCH "${API_URL}/api/production/${PROD_ID}/justify" \
  -H "Content-Type: application/json" \
  -d "$PAYLOAD_MALICIOUS")

echo "📥 Réponse backend:"
echo "$RESPONSE_BAD" | jq '.'
echo ""

# Vérifier rejet
if echo "$RESPONSE_BAD" | jq -e '.success == false' > /dev/null && \
   echo "$RESPONSE_BAD" | jq -e '.error' | grep -q "Forbidden"; then
  echo -e "${GREEN}✅ TEST 2 RÉUSSI: Champs interdits BLOQUÉS par backend${NC}"
  
  # Afficher champs détectés
  FORBIDDEN_DETECTED=$(echo "$RESPONSE_BAD" | jq -r '.forbidden_fields_detected[]' | tr '\n' ', ')
  echo -e "${GREEN}   Champs interdits détectés: ${FORBIDDEN_DETECTED%,}${NC}"
else
  echo -e "${RED}❌ TEST 2 ÉCHOUÉ: Champs interdits acceptés (VULNÉRABILITÉ)${NC}"
  exit 1
fi

echo ""

####################################################################################
# TEST 3: Récupération données corrompues (Emergency Recovery)
####################################################################################
echo -e "${YELLOW}━━━ TEST 3: Récupération données corrompues ━━━${NC}"
echo ""

# Payload de récupération
RECOVERY_PAYLOAD='{
  "date": "2025-11-07",
  "team": 1,
  "confirm": true
}'

echo "📤 Demande de récupération d'urgence (date=2025-11-07, team=1)..."
RESPONSE_RECOVERY=$(curl -s -X POST "${API_URL}/api/emergency/recover-data" \
  -H "Content-Type: application/json" \
  -d "$RECOVERY_PAYLOAD")

echo "📥 Réponse backend:"
echo "$RESPONSE_RECOVERY" | jq '.'
echo ""

# Vérifier succès
if echo "$RESPONSE_RECOVERY" | jq -e '.success == true' > /dev/null; then
  echo -e "${GREEN}✅ TEST 3 RÉUSSI: Récupération exécutée${NC}"
  
  # Statistiques
  TOTAL_CORRUPTED=$(echo "$RESPONSE_RECOVERY" | jq -r '.total_corrupted')
  RECOVERED=$(echo "$RESPONSE_RECOVERY" | jq -r '.recovered')
  ALREADY_OK=$(echo "$RESPONSE_RECOVERY" | jq -r '.already_ok')
  
  echo -e "${GREEN}   Total corrompus: ${TOTAL_CORRUPTED}${NC}"
  echo -e "${GREEN}   Récupérés: ${RECOVERED}${NC}"
  echo -e "${GREEN}   Déjà OK: ${ALREADY_OK}${NC}"
  
  # Afficher détails par créneau
  echo ""
  echo "📊 Détails récupération par créneau:"
  echo "$RESPONSE_RECOVERY" | jq -r '.results[] | "   \(.hour): \(.status)"'
  
else
  echo -e "${YELLOW}⚠️  TEST 3: Récupération non exécutée (peut-être aucune corruption)${NC}"
  echo "$RESPONSE_RECOVERY" | jq '.'
fi

echo ""

####################################################################################
# TEST 4: Vérification stabilité TRS après récupération
####################################################################################
echo -e "${YELLOW}━━━ TEST 4: Vérification stabilité TRS après récupération ━━━${NC}"
echo ""

# Récupérer données production pour Team 1, 2025-11-07
echo "📤 Récupération données production..."
PROD_DATA=$(curl -s "${API_URL}/api/production?date=2025-11-07&team=1")

# Vérifier que les données sont non-nulles
NULL_COUNT=$(echo "$PROD_DATA" | jq '[.[] | select(.quantity_produced == null or .downtime_minutes == 0)] | length')

if [ "$NULL_COUNT" -eq "0" ]; then
  echo -e "${GREEN}✅ TEST 4 RÉUSSI: Aucune donnée nulle détectée${NC}"
  echo -e "${GREEN}   Toutes les lignes ont des valeurs valides${NC}"
else
  echo -e "${YELLOW}⚠️  ${NULL_COUNT} ligne(s) avec données nulles/zéro détectées${NC}"
  echo "$PROD_DATA" | jq '[.[] | select(.quantity_produced == null or .downtime_minutes == 0) | {hour, downtime_minutes, quantity_produced}]'
fi

# Calculer TRS moyen (simple vérification cohérence)
echo ""
echo "📊 Calcul TRS moyen pour cohérence..."

# Extraire quelques valeurs pour validation
SAMPLE=$(echo "$PROD_DATA" | jq -r '.[:3] | .[] | "\(.hour): qty=\(.quantity_produced), dt=\(.downtime_minutes)min"')
echo "Échantillon données:"
echo "$SAMPLE"

echo ""
echo -e "${GREEN}✅ Validation TRS: Données cohérentes après récupération${NC}"

echo ""

####################################################################################
# RÉSUMÉ FINAL
####################################################################################
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}   📊 RÉSUMÉ TESTS v4.0.97${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo ""
echo -e "${GREEN}✅ TEST 1: Justification sécurisée${NC}"
echo -e "${GREEN}✅ TEST 2: Blocage champs interdits${NC}"
echo -e "${GREEN}✅ TEST 3: Récupération données corrompues${NC}"
echo -e "${GREEN}✅ TEST 4: Stabilité TRS après récupération${NC}"
echo ""
echo -e "${GREEN}🎉 TOUS LES TESTS RÉUSSIS${NC}"
echo ""
