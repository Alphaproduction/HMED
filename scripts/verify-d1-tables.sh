#!/bin/bash
# Script de vérification des tables D1 (local et remote)
# Usage: ./scripts/verify-d1-tables.sh

set -e

echo "🔍 VÉRIFICATION TABLES D1 - Architecture D3"
echo "==========================================="
echo ""

# Couleurs
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Variables
DB_NAME="aic-760-production"
REQUIRED_TABLES=("production_data" "comments_store")

echo "📊 Base de données: $DB_NAME"
echo ""

# ========================================
# VÉRIFICATION LOCAL
# ========================================
echo "🏠 VÉRIFICATION LOCAL (.wrangler/state/v3/d1)"
echo "----------------------------------------------"

LOCAL_TABLES=$(npx wrangler d1 execute $DB_NAME --local --command="SELECT name FROM sqlite_master WHERE type='table' AND name IN ('production_data', 'comments_store') ORDER BY name;" 2>/dev/null | grep -E "(production_data|comments_store)" || echo "")

if echo "$LOCAL_TABLES" | grep -q "production_data"; then
    echo -e "${GREEN}✅ Table production_data${NC} (quantités)"
else
    echo -e "${RED}❌ Table production_data MANQUANTE${NC}"
fi

if echo "$LOCAL_TABLES" | grep -q "comments_store"; then
    echo -e "${GREEN}✅ Table comments_store${NC} (commentaires)"
else
    echo -e "${RED}❌ Table comments_store MANQUANTE${NC}"
fi

echo ""

# ========================================
# VÉRIFICATION REMOTE
# ========================================
echo "☁️  VÉRIFICATION REMOTE (Production D1)"
echo "----------------------------------------------"

REMOTE_TABLES=$(npx wrangler d1 execute $DB_NAME --remote --command="SELECT name FROM sqlite_master WHERE type='table' AND name IN ('production_data', 'comments_store') ORDER BY name;" 2>/dev/null | grep -E "(production_data|comments_store)" || echo "")

if echo "$REMOTE_TABLES" | grep -q "production_data"; then
    echo -e "${GREEN}✅ Table production_data${NC} (quantités)"
else
    echo -e "${RED}❌ Table production_data MANQUANTE${NC}"
fi

if echo "$REMOTE_TABLES" | grep -q "comments_store"; then
    echo -e "${GREEN}✅ Table comments_store${NC} (commentaires)"
else
    echo -e "${RED}❌ Table comments_store MANQUANTE${NC}"
    echo ""
    echo -e "${YELLOW}⚠️  ACTION REQUISE:${NC}"
    echo "   La table comments_store n'existe PAS en production."
    echo ""
    echo "   📋 SOLUTION:"
    echo "   1. Aller sur: https://dash.cloudflare.com"
    echo "   2. Workers & Pages → D1 → $DB_NAME"
    echo "   3. Console → Exécuter SQL de migrations/0026_create_comments_store.sql"
    echo ""
    echo "   📖 Voir guide complet: URGENCE_CREER_TABLE_D3.md"
fi

echo ""
echo "==========================================="
echo "🏁 Vérification terminée"
echo ""

# Vérifier si les deux tables existent en remote
if echo "$REMOTE_TABLES" | grep -q "production_data" && echo "$REMOTE_TABLES" | grep -q "comments_store"; then
    echo -e "${GREEN}✅ Architecture D3 complète en production !${NC}"
    echo ""
    echo "🧪 PROCHAINE ÉTAPE: Tester l'application"
    echo "   URL: https://9aefbdf3.ch09.pages.dev"
    echo "   Test: Saisir commentaire et vérifier pas d'erreur HTTP 500"
else
    echo -e "${RED}❌ Architecture D3 incomplète${NC}"
    echo ""
    echo "🚨 ACTION URGENTE:"
    echo "   Créer la table comments_store en production (5 min)"
    echo "   Guide: URGENCE_CREER_TABLE_D3.md"
fi
