#!/bin/bash

####################################################################################
# 🌱 SCRIPT DE SEED - Données de test pour v4.0.97
#
# Crée 7 entrées production pour 2025-11-07, Équipe 1
# avec les données historiques fournies par l'utilisateur
####################################################################################

API_URL="http://localhost:3000"

echo "🌱 Injection données de test (2025-11-07, Équipe 1)..."
echo ""

# Données historiques (7 créneaux)
declare -a HOURS=("05h-06h" "06h-07h" "07h-08h" "08h-09h" "09h-10h" "10h-11h" "11h-11h45")
declare -a QTY=(1503 149 1498 2 1499 149 1587)
declare -a COMPLIANT=(1503 149 1498 2 1499 149 1587)
declare -a DOWNTIME=(22.425 56.275 22.55 59.95 22.525 56.275 5.325)
declare -a OBJECTIVE=(2400 2400 2400 2400 2400 2400 1800)

for i in {0..6}; do
  HOUR="${HOURS[$i]}"
  QTY_VAL="${QTY[$i]}"
  COMPL_VAL="${COMPLIANT[$i]}"
  DT_VAL="${DOWNTIME[$i]}"
  OBJ_VAL="${OBJECTIVE[$i]}"
  
  echo "📤 Création ${HOUR}: qty=${QTY_VAL}, dt=${DT_VAL}min"
  
  # Payload pour /api/production/ensure (crée ou trouve l'entrée)
  PAYLOAD=$(cat <<EOF
{
  "date": "2025-11-07",
  "hour": "${HOUR}",
  "team_number": 1
}
EOF
)
  
  # Créer l'entrée
  RESPONSE=$(curl -s -X POST "${API_URL}/api/production/ensure" \
    -H "Content-Type: application/json" \
    -d "$PAYLOAD")
  
  ID=$(echo "$RESPONSE" | jq -r '.id')
  
  if [ "$ID" != "null" ] && [ ! -z "$ID" ]; then
    echo "   ✅ Entrée créée ID=${ID}"
    
    # Mettre à jour avec vraies données
    UPDATE_PAYLOAD=$(cat <<EOF
{
  "quantity_produced": ${QTY_VAL},
  "quantity_compliant": ${COMPL_VAL},
  "downtime_minutes": ${DT_VAL},
  "hourly_objective": ${OBJ_VAL},
  "production_date": "2025-11-07",
  "hour": "${HOUR}",
  "team_number": 1
}
EOF
)
    
    curl -s -X PUT "${API_URL}/api/production/${ID}" \
      -H "Content-Type: application/json" \
      -d "$UPDATE_PAYLOAD" > /dev/null
    
    echo "   ✅ Données injectées"
  else
    echo "   ❌ Échec création entrée"
  fi
done

echo ""
echo "✅ Seed terminé! Vérification..."
echo ""

# Vérifier données
curl -s "${API_URL}/api/production?date=2025-11-07&team=1" | jq '.[] | {hour, quantity_produced, downtime_minutes}'
