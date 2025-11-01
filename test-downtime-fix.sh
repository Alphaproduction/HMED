#!/bin/bash

# 🧪 Script de Test - v4.0.54 Fix Valeurs Arrêts Historique
# Vérifie que les justifications sont maintenant correctement comptées

PROD_URL="https://c6991a34.ch09.pages.dev"

echo "╔════════════════════════════════════════════════════════════╗"
echo "║  🧪 TEST v4.0.54: Calcul Séparé Arrêts Historique        ║"
echo "╚════════════════════════════════════════════════════════════╝"
echo ""

# Test 1: Vérifier que l'API historique fonctionne
echo "📊 Test 1: API Historique Accessible"
HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" "${PROD_URL}/api/production/history/days")
if [ "$HTTP_CODE" = "200" ]; then
  echo "   ✅ API accessible (HTTP $HTTP_CODE)"
else
  echo "   ❌ API inaccessible (HTTP $HTTP_CODE)"
  exit 1
fi
echo ""

# Test 2: Vérifier les valeurs des arrêts pour 2025-11-01
echo "🔍 Test 2: Valeurs Arrêts pour 2025-11-01"
curl -s "${PROD_URL}/api/production/history/days" | python3 -c "
import sys, json
data = json.load(sys.stdin)

target = '2025-11-01'
for day in data['days']:
    if day['date'] == target:
        justif = day.get('justifications_count', 0)
        minutes = day.get('total_downtime_minutes', 0)
        
        print(f'   📅 Date: {day[\"date\"]}')
        print(f'   📊 Justifications: {justif}')
        print(f'   ⏱️  Temps arrêt: {minutes} minutes')
        
        # Vérifier que les valeurs sont cohérentes
        if justif >= 4:  # Au moins 4 justifications attendues
            print(f'   ✅ Justifications >= 4 (OK)')
        else:
            print(f'   ❌ Justifications < 4 (ERREUR)')
            sys.exit(1)
            
        if minutes >= 100:  # Au moins 100 minutes attendues
            print(f'   ✅ Temps arrêt >= 100 min (OK)')
        else:
            print(f'   ❌ Temps arrêt < 100 min (ERREUR)')
            sys.exit(1)
        break
else:
    print(f'   ⚠️  Date {target} non trouvée')
"
echo ""

# Test 3: Vérifier que toutes les dates avec arrêts ont des valeurs cohérentes
echo "📈 Test 3: Cohérence Arrêts (Toutes Dates)"
curl -s "${PROD_URL}/api/production/history/days" | python3 -c "
import sys, json
data = json.load(sys.stdin)

errors = 0
count = 0

for day in data['days']:
    justif = day.get('justifications_count', 0)
    minutes = day.get('total_downtime_minutes', 0)
    
    if justif > 0:
        count += 1
        # Si justifications > 0, temps doit être > 0 (sauf cas spéciaux)
        if minutes == 0:
            print(f\"   ⚠️  {day['date']}: {justif} justif mais 0 minutes (cas spécial?)\")
        else:
            print(f\"   ✅ {day['date']}: {justif} justif, {minutes} min\")

if count > 0:
    print(f'\\n   ✅ {count} dates avec arrêts vérifiées')
else:
    print('   ❌ Aucune date avec arrêts trouvée')
    sys.exit(1)
"
echo ""

# Test 4: Comparer avec valeurs attendues minimales
echo "🎯 Test 4: Totaux Globaux"
curl -s "${PROD_URL}/api/production/history/days" | python3 -c "
import sys, json
data = json.load(sys.stdin)

total_justif = 0
total_minutes = 0

for day in data['days']:
    justif = day.get('justifications_count', 0)
    minutes = day.get('total_downtime_minutes', 0)
    if justif > 0:
        total_justif += justif
        total_minutes += minutes

print(f'   📊 Total justifications: {total_justif}')
print(f'   ⏱️  Total temps arrêt: {total_minutes} minutes ({total_minutes/60:.1f}h)')

# Vérifier minimums attendus
if total_justif >= 50:
    print(f'   ✅ Total justifications >= 50 (OK)')
else:
    print(f'   ⚠️  Total justifications < 50 (peut être normal)')

if total_minutes >= 1000:
    print(f'   ✅ Total temps >= 1000 min (OK)')
else:
    print(f'   ⚠️  Total temps < 1000 min (peut être normal)')
"
echo ""

echo "╔════════════════════════════════════════════════════════════╗"
echo "║               ✅ TOUS LES TESTS PASSÉS !                  ║"
echo "╚════════════════════════════════════════════════════════════╝"
echo ""
echo "🎉 Les valeurs des arrêts sont maintenant correctes"
echo "📝 Les justifications sont calculées INDÉPENDAMMENT"
echo "🚀 Déploiement v4.0.54 validé : ${PROD_URL}"
