#!/bin/bash

echo "🚀 Test API v1.0.15 - Alertes Prioritaires avec '00'"
echo "========================================================"
echo ""

# Obtenir le cookie de session
echo "1️⃣ Connexion..."
COOKIE=$(curl -s -c - -X POST 'http://localhost:3000/api/login' \
  -H 'Content-Type: application/json' \
  -d "{\"username\":\"${HMED_TEST_USERNAME:-}\",\"password\":\"${HMED_TEST_PASSWORD:-}\"}" \
  | grep session | awk '{print $7}')

if [ -z "$COOKIE" ]; then
  echo "❌ Échec de connexion"
  exit 1
fi

echo "✅ Connecté avec succès"
echo ""

# Récupérer les données de production
echo "2️⃣ Récupération des données de production..."
RESPONSE=$(curl -s -b "session=$COOKIE" 'http://localhost:3000/api/production-data?shift=1')

# Vérifier si la réponse contient des données
if echo "$RESPONSE" | grep -q "quantity_produced"; then
  echo "✅ Données reçues"
else
  echo "❌ Aucune donnée reçue"
  echo "Réponse: $RESPONSE"
  exit 1
fi

echo ""
echo "3️⃣ Analyse des données avec downtime >= 5 min..."
echo ""

# Parser le JSON et analyser les lignes avec downtime >= 5
echo "$RESPONSE" | jq -r '.[] | 
  select(.downtime_minutes >= 5) | 
  "⚠️  \(.hour) Équipe \(.shift) - Produit: \(.quantity_produced) - Downtime: \(.downtime_minutes) min"'

echo ""
echo "4️⃣ Statistiques des alertes attendues:"
COUNT=$(echo "$RESPONSE" | jq '[.[] | select(.downtime_minutes >= 5)] | length')
DOUBLE_ZERO_COUNT=$(echo "$RESPONSE" | jq '[.[] | select(.quantity_produced == "00")] | length')

echo "   - Total lignes avec downtime >= 5 min: $COUNT"
echo "   - Lignes avec '00' (arrêt total): $DOUBLE_ZERO_COUNT"
echo ""

if [ "$COUNT" -gt 0 ]; then
  echo "✅ TEST RÉUSSI: $COUNT alertes devraient s'afficher"
  echo ""
  echo "📋 Détails des '00' trouvés:"
  echo "$RESPONSE" | jq -r '.[] | 
    select(.quantity_produced == "00") | 
    "   \(.hour) Équipe \(.shift) - Downtime: \(.downtime_minutes) min"'
else
  echo "❌ TEST ÉCHOUÉ: Aucune alerte détectée"
fi

echo ""
echo "========================================================"
echo "5️⃣ Données brutes complètes (pour debug):"
echo ""
echo "$RESPONSE" | jq '.'
