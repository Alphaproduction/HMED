#!/bin/bash
# ===============================================================================
# start-dev.sh - Démarrage intelligent avec vérification D1 automatique
# ===============================================================================
#
# SOLUTION AU PROBLÈME D1:
# wrangler pages dev crée parfois une base vide au démarrage
# Ce script garantit que les migrations sont toujours appliquées
#
# USAGE:
#   npm run dev:smart    # Lance ce script via package.json
#   ./scripts/start-dev.sh
#
# ===============================================================================

set -e

# Couleurs
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}🚀 [Smart Dev] Démarrage intelligent du serveur...${NC}"

# ===============================================================================
# ÉTAPE 1: Vérifier et corriger D1
# ===============================================================================
echo -e "${BLUE}📋 [Smart Dev] Vérification de la base D1...${NC}"

if ./scripts/check-d1.sh; then
  echo -e "${GREEN}✅ [Smart Dev] Base D1 opérationnelle${NC}"
else
  echo -e "${YELLOW}⚠️  [Smart Dev] Problème D1 détecté, tentative de récupération...${NC}"
  ./scripts/check-d1.sh --reset
  
  if [ $? -ne 0 ]; then
    echo -e "${RED}❌ [Smart Dev] Impossible de récupérer la base D1${NC}"
    exit 1
  fi
fi

# ===============================================================================
# ÉTAPE 2: Démarrer wrangler pages dev avec PM2
# ===============================================================================
echo -e "${BLUE}🔄 [Smart Dev] Nettoyage du port 3000...${NC}"
fuser -k 3000/tcp 2>/dev/null || true
sleep 1

echo -e "${BLUE}🚀 [Smart Dev] Démarrage de PM2...${NC}"
pm2 start ecosystem.config.cjs

# ===============================================================================
# ÉTAPE 3: Attendre démarrage et initialiser D1 via API
# ===============================================================================
echo -e "${YELLOW}⏳ [Smart Dev] Attente du démarrage (5s)...${NC}"
sleep 5

echo -e "${BLUE}🔧 [Smart Dev] Initialisation D1 via endpoint /api/db-init...${NC}"
# Appeler l'endpoint d'init qui crée les tables avec IF NOT EXISTS
INIT_RESPONSE=$(curl -s -X POST http://localhost:3000/api/db-init)
if echo "$INIT_RESPONSE" | grep -q '"success":true'; then
  echo -e "${GREEN}✅ [Smart Dev] Base D1 initialisée avec succès${NC}"
  echo "$INIT_RESPONSE" | grep -o '"tables":\[.*\]' || true
else
  echo -e "${RED}❌ [Smart Dev] Échec initialisation D1${NC}"
  echo "$INIT_RESPONSE"
  exit 1
fi

# ===============================================================================
# ÉTAPE 4: Test HTTP
# ===============================================================================
echo -e "${BLUE}🌐 [Smart Dev] Test HTTP...${NC}"
sleep 2
HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3000)

if [ "$HTTP_CODE" == "200" ]; then
  echo -e "${GREEN}✅ [Smart Dev] Serveur opérationnel ! (HTTP $HTTP_CODE)${NC}"
  echo -e "${GREEN}🔗 URL: http://localhost:3000${NC}"
  echo -e "${BLUE}📊 Logs: pm2 logs tableau-production --nostream${NC}"
else
  echo -e "${RED}❌ [Smart Dev] Erreur HTTP $HTTP_CODE${NC}"
  pm2 logs tableau-production --nostream --lines 20
  exit 1
fi

echo -e "${GREEN}🎉 [Smart Dev] Démarrage terminé avec succès !${NC}"
