# 🧪 Test Workflow Complet v2.3.19

## Scénario Utilisateur

1. **Utilisateur ouvre l'application**
2. **Clique sur un arrêt non justifié** (ex: 19h-20h, équipe 1, 45 min)
3. **Remplit formulaire justification** :
   - Équipement: "Remplisseuse ligne 3"
   - Cause: "Panne capteur température - Remplacement sonde PT100"
   - Durée: 45 minutes
4. **Valide la justification**
5. **Actualise la page (F5)**
6. **Vérifie que les détails sont toujours là**

## Test Automatisé (Simulation API)

```bash
#!/bin/bash

echo "🧪 TEST WORKFLOW v2.3.19: Simulation utilisateur complet"
echo "========================================================"

# 1. Créer justification via API (simule formulaire multi-downtime)
echo ""
echo "📝 Étape 1: Utilisateur valide justification..."
curl -s -X POST http://localhost:3000/api/downtime-justifications \
  -H "Content-Type: application/json" \
  -d '{
    "date": "2025-10-26",
    "hour": "19:00-20:00",
    "team": 1,
    "justifications": [{
      "category": "Équipement - Remplisseuse ligne 3",
      "reason": "Panne capteur température - Remplacement sonde PT100",
      "duration": 45,
      "priority": "high",
      "status": "justified"
    }]
  }' | jq '.'

# 2. Attendre persistance
echo ""
echo "⏳ Étape 2: Attente 2s (écriture D1)..."
sleep 2

# 3. Actualiser (F5) - Charger justifications
echo ""
echo "🔄 Étape 3: ACTUALISATION F5 - Chargement justifications..."
JUSTIFS=$(curl -s "http://localhost:3000/api/downtime-justifications/2025-10-26?team=1")

# 4. Trouver notre justification
JUST=$(echo "$JUSTIFS" | jq '.data[] | select(.hour == "19:00-20:00")')

echo ""
echo "📊 Données chargées après F5:"
echo "$JUST" | jq '{
  hour,
  category,
  reason,
  duration_minutes,
  priority
}'

# 5. Vérifications
echo ""
echo "✅ Vérifications:"

CATEGORY=$(echo "$JUST" | jq -r '.category')
REASON=$(echo "$JUST" | jq -r '.reason')

if echo "$CATEGORY" | grep -q "Remplisseuse ligne 3"; then
  echo "  ✅ Catégorie complète trouvée"
else
  echo "  ❌ Catégorie perdue: $CATEGORY"
  exit 1
fi

if echo "$REASON" | grep -q "Remplacement sonde PT100"; then
  echo "  ✅ Raison détaillée trouvée"
else
  echo "  ❌ Raison perdue: $REASON"
  exit 1
fi

if [ "$(echo "$JUST" | jq -r '.duration_minutes')" = "45" ]; then
  echo "  ✅ Durée correcte (45 min)"
else
  echo "  ❌ Durée incorrecte"
  exit 1
fi

echo ""
echo "🎉 TEST RÉUSSI: Workflow utilisateur complet fonctionne !"
```

## Tests Manuels Requis

### Test 1 : Vider cache navigateur
1. Ouvrez Chrome DevTools (F12)
2. Onglet Network
3. Cochez "Disable cache"
4. Rechargez (Ctrl+R)

### Test 2 : Vérifier console navigateur
Après validation justification, vous devez voir :
```
💾 [v2.3.19] Sauvegarde des DÉTAILS justification...
✅ [v2.3.19] Détails justification sauvegardés: Remplisseuse ligne 3, Panne capteur...
```

Si vous voyez :
```
⚠️ [v2.3.19] saveJustificationToDatabase n'existe pas
```
→ Problème : fichier app.js pas chargé ou version obsolète en cache

### Test 3 : Après F5, vérifier logs
```
📥 [v1.4.12] Chargement justifications depuis DB...
✅ 1 justifications chargées depuis DB
✅ Justification restaurée pour 19:00-20:00_1: Panne capteur température...
```

## Dépannage

### Symptôme : Détails toujours perdus
**Cause** : Cache navigateur
**Solution** : 
1. Ctrl+Shift+R (hard refresh)
2. Ou Navigation Privée (Ctrl+Shift+N)

### Symptôme : Erreur 500 lors de POST
**Cause** : Format JSON invalide
**Solution** : Vérifier que `category` et `reason` sont des strings

### Symptôme : Justification pas trouvée après F5
**Cause** : Date ou équipe incorrecte
**Solution** : Vérifier `production_date` et `team_number` matchent

## Versions

- v2.3.17 : Fix arrow function d1-session.js
- v2.3.18 : Fix chargement depuis downtime_justifications
- v2.3.19 : **Fix sauvegarde détails justifications** ✨

---

**Date** : 2025-10-26 17:40 UTC
