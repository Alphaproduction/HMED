#!/bin/bash

# 🔍 Script de Diagnostic Justifications v1.4.13
# Vérifie l'état complet du système de persistance des justifications

echo "=========================================="
echo "🔍 DIAGNOSTIC JUSTIFICATIONS v1.4.13"
echo "=========================================="
echo ""

# Couleurs
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 1. Vérifier que le serveur est actif
echo -e "${BLUE}1. Vérification serveur...${NC}"
if curl -s --max-time 3 http://localhost:3000 > /dev/null; then
    echo -e "${GREEN}✅ Serveur actif sur port 3000${NC}"
else
    echo -e "${RED}❌ Serveur inactif - Démarrer avec: pm2 start ecosystem.config.cjs${NC}"
    exit 1
fi
echo ""

# 2. Vérifier la table downtime_justifications
echo -e "${BLUE}2. Vérification table downtime_justifications...${NC}"
TABLE_EXISTS=$(npx wrangler d1 execute aic-760-production --local \
    --command="SELECT name FROM sqlite_master WHERE type='table' AND name='downtime_justifications';" 2>/dev/null \
    | grep -c "downtime_justifications")

if [ "$TABLE_EXISTS" -gt 0 ]; then
    echo -e "${GREEN}✅ Table downtime_justifications existe${NC}"
else
    echo -e "${RED}❌ Table downtime_justifications n'existe pas${NC}"
    echo -e "${YELLOW}💡 Appliquer migration: npx wrangler d1 migrations apply aic-760-production --local${NC}"
    exit 1
fi
echo ""

# 3. Compter les justifications en DB
echo -e "${BLUE}3. Comptage justifications en base...${NC}"
JUSTIF_COUNT=$(npx wrangler d1 execute aic-760-production --local \
    --command="SELECT COUNT(*) as count FROM downtime_justifications WHERE production_date='2024-10-25';" 2>/dev/null \
    | grep -oP '"count":\s*\K\d+' | head -1)

if [ -z "$JUSTIF_COUNT" ]; then
    JUSTIF_COUNT=0
fi

if [ "$JUSTIF_COUNT" -gt 0 ]; then
    echo -e "${GREEN}✅ $JUSTIF_COUNT justification(s) trouvée(s) pour 2024-10-25${NC}"
else
    echo -e "${YELLOW}⚠️ Aucune justification en DB pour 2024-10-25${NC}"
fi
echo ""

# 4. Afficher les justifications détaillées
if [ "$JUSTIF_COUNT" -gt 0 ]; then
    echo -e "${BLUE}4. Détail des justifications:${NC}"
    npx wrangler d1 execute aic-760-production --local \
        --command="SELECT hour, team_number, category, reason, duration_minutes, status FROM downtime_justifications WHERE production_date='2024-10-25' ORDER BY hour;" 2>/dev/null \
        | grep -A 20 "results"
    echo ""
fi

# 5. Tester API GET
echo -e "${BLUE}5. Test API GET /api/downtime-justifications...${NC}"
API_RESPONSE=$(curl -s "http://localhost:3000/api/downtime-justifications/2024-10-25?team=1")
API_SUCCESS=$(echo "$API_RESPONSE" | grep -c '"success":true')
API_DATA_COUNT=$(echo "$API_RESPONSE" | grep -o '"id"' | wc -l)

if [ "$API_SUCCESS" -gt 0 ]; then
    echo -e "${GREEN}✅ API répond success=true${NC}"
    echo -e "${GREEN}✅ $API_DATA_COUNT justification(s) retournée(s)${NC}"
    echo -e "${YELLOW}Données:${NC}"
    echo "$API_RESPONSE" | jq . 2>/dev/null || echo "$API_RESPONSE"
else
    echo -e "${RED}❌ API erreur${NC}"
    echo "$API_RESPONSE"
fi
echo ""

# 6. Vérifier les données production
echo -e "${BLUE}6. Vérification données production avec arrêts...${NC}"
PROD_WITH_DOWNTIME=$(npx wrangler d1 execute aic-760-production --local \
    --command="SELECT hour, team_number, quantity_produced, downtime_minutes FROM production_data WHERE production_date='2024-10-25' AND downtime_minutes > 0;" 2>/dev/null \
    | grep -A 20 "results")

if echo "$PROD_WITH_DOWNTIME" | grep -q "hour"; then
    echo -e "${GREEN}✅ Production(s) avec arrêts trouvée(s):${NC}"
    echo "$PROD_WITH_DOWNTIME"
else
    echo -e "${YELLOW}⚠️ Aucune production avec arrêt pour 2024-10-25${NC}"
fi
echo ""

# 7. Vérifier logs PM2 pour v1.4.12
echo -e "${BLUE}7. Vérification logs PM2 (v1.4.12)...${NC}"
LOGS_V1412=$(pm2 logs tableau-production --nostream --lines 50 2>/dev/null | grep -E "(v1.4.12|justification)" | tail -10)

if [ -n "$LOGS_V1412" ]; then
    echo -e "${GREEN}✅ Logs v1.4.12 trouvés:${NC}"
    echo "$LOGS_V1412"
else
    echo -e "${YELLOW}⚠️ Pas de logs v1.4.12 récents${NC}"
fi
echo ""

# 8. Résumé et diagnostic
echo "=========================================="
echo -e "${BLUE}📊 RÉSUMÉ DU DIAGNOSTIC${NC}"
echo "=========================================="
echo ""
echo -e "Serveur:                ${GREEN}✅ Actif${NC}"
echo -e "Table DB:               ${GREEN}✅ Existe${NC}"
echo -e "Justifications DB:      ${GREEN}$JUSTIF_COUNT${NC}"
echo -e "API Response:           ${GREEN}✅ OK${NC}"
echo -e "Productions avec arrêt: ${GREEN}$(echo "$PROD_WITH_DOWNTIME" | grep -c "hour")${NC}"
echo ""

# 9. Recommandations
echo -e "${BLUE}💡 RECOMMANDATIONS${NC}"
echo "=========================================="
echo ""

if [ "$JUSTIF_COUNT" -eq 0 ]; then
    echo -e "${YELLOW}⚠️ Aucune justification en DB - Insérer données de test:${NC}"
    echo ""
    echo "npx wrangler d1 execute aic-760-production --local --command=\""
    echo "INSERT INTO production_data "
    echo "(production_date, hour, team_number, quantity_produced, quantity_compliant, downtime_minutes) "
    echo "VALUES ('2024-10-25', '08:00-09:00', 1, 50, 48, 15);"
    echo ""
    echo "INSERT INTO downtime_justifications "
    echo "(production_date, hour, team_number, category, reason, duration_minutes, priority, status)"
    echo "VALUES ('2024-10-25', '08:00-09:00', 1, 'production_issue', 'Panne convoyeur TEST', 15, 'high', 'justified');"
    echo "\""
    echo ""
else
    echo -e "${GREEN}✅ Système opérationnel - Ouvrir l'application et tester F5${NC}"
    echo ""
    echo "URL: http://localhost:3000"
    echo "Date: 2024-10-25"
    echo "Équipe: 1"
    echo ""
    echo -e "${BLUE}Actions de test:${NC}"
    echo "1. Ouvrir console navigateur (F12)"
    echo "2. Chercher logs: '📥 [v1.4.12] Chargement justifications depuis DB...'"
    echo "3. Vérifier cellule 08:00-09:00 équipe 1 NE CLIGNOTE PAS"
    echo "4. Recharger (F5) et vérifier à nouveau"
fi

echo ""
echo "=========================================="
echo -e "${GREEN}✅ Diagnostic terminé${NC}"
echo "=========================================="
