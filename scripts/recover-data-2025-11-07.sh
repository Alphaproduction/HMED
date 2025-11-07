#!/bin/bash

# 🚨 SCRIPT DE RÉCUPÉRATION D'URGENCE
# Restaure les données corrompues du 7 Novembre 2025, Équipe 1
# Version: v4.0.96
# Date: 2025-11-07

set -e

# Configuration
DATE="2025-11-07"
TEAM=1
API_URL="${1:-http://localhost:3000}"

echo "🚨 =========================================="
echo "   RÉCUPÉRATION DE DONNÉES D'URGENCE v4.0.96"
echo "=========================================="
echo ""
echo "📅 Date: ${DATE}"
echo "👥 Équipe: ${TEAM}"
echo "🌐 API: ${API_URL}"
echo ""

# Demander confirmation
read -p "⚠️  Voulez-vous restaurer les données corrompues ? (oui/non) " -r
echo ""

if [[ ! $REPLY =~ ^[Oo]ui$ ]]; then
  echo "❌ Opération annulée par l'utilisateur"
  exit 1
fi

echo "🔧 Exécution de la récupération..."
echo ""

# Appeler l'endpoint de récupération
RESPONSE=$(curl -s -X POST "${API_URL}/api/emergency/recover-data" \
  -H "Content-Type: application/json" \
  -d "{\"date\": \"${DATE}\", \"team\": ${TEAM}, \"confirm\": true}")

# Afficher la réponse formatée
echo "📊 RÉSULTAT:"
echo "============"
echo "${RESPONSE}" | jq '.'

# Vérifier le succès
SUCCESS=$(echo "${RESPONSE}" | jq -r '.success')

if [ "$SUCCESS" = "true" ]; then
  echo ""
  echo "✅ =========================================="
  echo "   RÉCUPÉRATION RÉUSSIE !"
  echo "=========================================="
  
  RECOVERED=$(echo "${RESPONSE}" | jq -r '.stats.recovered')
  ALREADY_OK=$(echo "${RESPONSE}" | jq -r '.stats.already_ok')
  
  echo ""
  echo "📊 Statistiques:"
  echo "   - Créneaux récupérés: ${RECOVERED}"
  echo "   - Créneaux déjà OK: ${ALREADY_OK}"
  echo ""
  echo "💡 Prochaines étapes:"
  echo "   1. Vérifier les données dans le tableau de bord"
  echo "   2. Valider les métriques TRS"
  echo "   3. Surveiller les prochaines justifications"
  
  exit 0
else
  echo ""
  echo "❌ =========================================="
  echo "   ERREUR LORS DE LA RÉCUPÉRATION"
  echo "=========================================="
  
  ERROR=$(echo "${RESPONSE}" | jq -r '.error // "Unknown error"')
  echo ""
  echo "Message: ${ERROR}"
  echo ""
  echo "💡 Actions possibles:"
  echo "   1. Vérifier que l'API est accessible"
  echo "   2. Vérifier les logs du serveur"
  echo "   3. Contacter le support technique"
  
  exit 1
fi
