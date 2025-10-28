#!/bin/bash

echo "🧪 TEST DE PERSISTENCE DES DONNÉES APRÈS FERMETURE NAVIGATEUR"
echo "=============================================================="
echo ""

# 1. Vérifier les données initiales dans la DB
echo "1️⃣ Vérification des données dans la DB..."
INITIAL_DATA=$(curl -s http://localhost:3000/api/production/2025-10-28 | grep -c "quantity_produced")
echo "   ✅ Lignes trouvées: $INITIAL_DATA"
echo ""

# 2. Simuler modification via API (comme si l'utilisateur avait saisi)
echo "2️⃣ Modification d'une ligne (simulation saisie utilisateur)..."
curl -s -X PUT http://localhost:3000/api/production/3 \
  -H "Content-Type: application/json" \
  -d '{
    "quantity_produced": 2100,
    "quantity_compliant": 2050,
    "operator_comment": "Test persistence",
    "fabrication_order": "OF-TEST-001",
    "batch_number": "LOT-TEST-001",
    "downtime_justified": 0
  }' > /dev/null
echo "   ✅ Ligne ID=3 modifiée (quantity_produced=2100)"
echo ""

# 3. Vérifier immédiatement dans la DB
echo "3️⃣ Vérification immédiate dans la DB..."
DB_VALUE=$(curl -s http://localhost:3000/api/production/2025-10-28 | python3 -c "import sys, json; data = json.load(sys.stdin)['data']; row = next((r for r in data if r['id'] == 3), None); print(row['quantity_produced'] if row else 'NOT FOUND')")
echo "   ✅ Valeur DB: $DB_VALUE"
echo ""

# 4. Attendre 35 secondes (expiration cache 30s)
echo "4️⃣ Attente 35 secondes (expiration du cache)..."
for i in {35..1}; do
  echo -ne "   ⏳ $i secondes restantes...\r"
  sleep 1
done
echo ""
echo "   ✅ Cache expiré (> 30s)"
echo ""

# 5. Vérifier que les données sont toujours dans la DB
echo "5️⃣ Vérification finale dans la DB..."
FINAL_VALUE=$(curl -s http://localhost:3000/api/production/2025-10-28 | python3 -c "import sys, json; data = json.load(sys.stdin)['data']; row = next((r for r in data if r['id'] == 3), None); print(row['quantity_produced'] if row else 'NOT FOUND')")
echo "   ✅ Valeur DB après expiration cache: $FINAL_VALUE"
echo ""

# 6. Résultat
echo "=============================================================="
if [ "$FINAL_VALUE" = "2100" ]; then
  echo "✅ TEST RÉUSSI: Les données sont préservées après expiration du cache!"
  echo "   → La correction v2.6.6 fonctionne correctement"
  echo "   → Le cache n'écrase plus les données DB après fermeture navigateur"
else
  echo "❌ TEST ÉCHOUÉ: Les données ont été perdues"
  echo "   Initial: 2100"
  echo "   Final: $FINAL_VALUE"
fi
echo "=============================================================="
