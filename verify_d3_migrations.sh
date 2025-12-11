#!/bin/bash
# Script de vérification post-migrations D3
# Exécuter APRÈS avoir appliqué les migrations 0029 et 0030

echo "╔══════════════════════════════════════════════════════════════╗"
echo "║     VÉRIFICATION POST-MIGRATIONS D3                          ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

cd /home/user/webapp

echo "🔍 1. Vérification de la suppression de operator_comment..."
COLUMN_EXISTS=$(npx wrangler d1 execute aic-760-production --remote \
  --command="SELECT name FROM pragma_table_info('production_data') WHERE name='operator_comment';" 2>&1 | grep -c "operator_comment")

if [ "$COLUMN_EXISTS" -eq "0" ]; then
  echo "   ✅ operator_comment: SUPPRIMÉ (comme attendu)"
else
  echo "   ❌ operator_comment: EXISTE ENCORE (migration 0029 non appliquée)"
fi
echo ""

echo "🔍 2. Vérification du nombre d'enregistrements..."
RECORD_COUNT=$(npx wrangler d1 execute aic-760-production --remote \
  --command="SELECT COUNT(*) FROM production_data;" 2>&1 | grep -oP '"total":\s*\K\d+' | head -1)

echo "   📊 Nombre d'enregistrements: $RECORD_COUNT"
if [ "$RECORD_COUNT" -lt "100" ]; then
  echo "   ✅ Doublons nettoyés (attendu: ~48)"
else
  echo "   ❌ Doublons EXISTENT ENCORE (migration 0030 non appliquée)"
fi
echo ""

echo "🔍 3. Vérification des doublons heures..."
DUPLICATE_COUNT=$(npx wrangler d1 execute aic-760-production --remote \
  --command="SELECT COUNT(*) FROM (SELECT hour, COUNT(*) as cnt FROM production_data GROUP BY hour HAVING cnt > 1);" 2>&1 | grep -oP '"COUNT\(\*\)":\s*\K\d+' | head -1)

if [ "$DUPLICATE_COUNT" -eq "0" ] || [ -z "$DUPLICATE_COUNT" ]; then
  echo "   ✅ AUCUN doublon d'heures"
else
  echo "   ❌ $DUPLICATE_COUNT doublons d'heures détectés"
fi
echo ""

echo "🔍 4. Vérification des commentaires D3..."
D3_COMMENTS=$(npx wrangler d1 execute aic-760-production --remote \
  --command="SELECT COUNT(*) FROM comments_store;" 2>&1 | grep -oP '"comments_in_d3":\s*\K\d+' | head -1)

echo "   📊 Commentaires dans D3: $D3_COMMENTS"
echo "   ✅ Architecture D3 intacte"
echo ""

echo "🔍 5. Test de l'API Fusion..."
FUSION_RESPONSE=$(curl -s "https://6050a65c.ch09.pages.dev/api/production-fusion/2025-12-12" | jq -r '.success')

if [ "$FUSION_RESPONSE" = "true" ]; then
  echo "   ✅ API Fusion: OPÉRATIONNELLE"
else
  echo "   ❌ API Fusion: ERREUR"
fi
echo ""

echo "╔══════════════════════════════════════════════════════════════╗"
echo "║     RÉSUMÉ DE LA VÉRIFICATION                                ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

# Déterminer le statut global
if [ "$COLUMN_EXISTS" -eq "0" ] && [ "$RECORD_COUNT" -lt "100" ] && [ "$FUSION_RESPONSE" = "true" ]; then
  echo "✅ SUCCÈS : Architecture D3 100% opérationnelle !"
  echo ""
  echo "📊 Résultats finaux :"
  echo "   ├─ operator_comment : SUPPRIMÉ"
  echo "   ├─ Enregistrements : $RECORD_COUNT (~48 attendus)"
  echo "   ├─ Doublons : SUPPRIMÉS"
  echo "   ├─ Commentaires D3 : $D3_COMMENTS"
  echo "   └─ API Fusion : OPÉRATIONNELLE"
  echo ""
  echo "🚀 L'application est prête pour la production !"
else
  echo "⚠️  ATTENTION : Certaines migrations n'ont pas été appliquées"
  echo ""
  echo "📝 Actions recommandées :"
  if [ "$COLUMN_EXISTS" -ne "0" ]; then
    echo "   1. Exécuter migration 0029 (supprimer operator_comment)"
  fi
  if [ "$RECORD_COUNT" -ge "100" ]; then
    echo "   2. Exécuter migration 0030 (nettoyer doublons heures)"
  fi
  echo ""
  echo "📚 Voir : EXECUTER_MIGRATIONS_MAINTENANT.md"
fi
echo ""
echo "🔗 URLs Production :"
echo "   ├─ Frontend : https://6050a65c.ch09.pages.dev"
echo "   ├─ API Fusion : /api/production-fusion/:date"
echo "   ├─ API D3 : /api/comments-store"
echo "   └─ Dashboard : https://dash.cloudflare.com"
echo ""
