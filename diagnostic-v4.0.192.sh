#!/bin/bash

# ====================================================================
# 🔍 SCRIPT DIAGNOSTIC v4.0.192
# Vérifie que tous les fichiers contiennent les bonnes versions
# ====================================================================

echo "======================================================================"
echo "🔍 DIAGNOSTIC DÉPLOIEMENT v4.0.192"
echo "======================================================================"
echo ""

# Couleurs
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

cd /home/user/webapp

# 1. Vérifier version backend
echo "1️⃣ Version Backend (src/index.tsx)"
echo "======================================================================"
APP_VERSION=$(grep "APP_VERSION = " src/index.tsx | grep -o "'[^']*'" | tr -d "'")
if [ "$APP_VERSION" = "4.0.192" ]; then
  echo -e "${GREEN}✅ Backend version: $APP_VERSION${NC}"
else
  echo -e "${RED}❌ Backend version: $APP_VERSION (attendu: 4.0.192)${NC}"
fi
echo ""

# 2. Vérifier fichiers statiques sources
echo "2️⃣ Fichiers Statiques Sources"
echo "======================================================================"

# app.js
if grep -q "v4.0.190" public/static/app.js && grep -q "v4.0.191" public/static/app.js; then
  echo -e "${GREEN}✅ public/static/app.js: Contient v4.0.190 + v4.0.191${NC}"
  
  # Vérifier modification critique mergeData
  if grep -q "v4.0.190.*CRITIQUE.*is_justified dans freshData" public/static/app.js; then
    echo -e "${GREEN}   ✅ mergeData(): is_justified ajouté à freshData${NC}"
  else
    echo -e "${RED}   ❌ mergeData(): Modification is_justified ABSENTE${NC}"
  fi
  
  # Vérifier modification saveRowData
  if grep -q "v4.0.191 DIAGNOSTIC.*saveRowData" public/static/app.js; then
    echo -e "${GREEN}   ✅ saveRowData(): Logs diagnostics v4.0.191 présents${NC}"
  else
    echo -e "${RED}   ❌ saveRowData(): Logs v4.0.191 ABSENTS${NC}"
  fi
else
  echo -e "${RED}❌ public/static/app.js: Versions v4.0.190/191 ABSENTES${NC}"
fi
echo ""

# multi-downtime-justification.js
if grep -q "v4.0.192" public/static/multi-downtime-justification.js; then
  echo -e "${GREEN}✅ public/static/multi-downtime-justification.js: Contient v4.0.192${NC}"
  
  # Vérifier fallback API
  if grep -q "v4.0.192.*AppContext indisponible, fallback API" public/static/multi-downtime-justification.js; then
    echo -e "${GREEN}   ✅ saveToSystem(): Fallback API BDD présent${NC}"
  else
    echo -e "${RED}   ❌ saveToSystem(): Fallback API ABSENT${NC}"
  fi
else
  echo -e "${RED}❌ public/static/multi-downtime-justification.js: Version v4.0.192 ABSENTE${NC}"
fi
echo ""

# 3. Vérifier modifications backend production.ts
echo "3️⃣ Backend Routes (src/routes/production.ts)"
echo "======================================================================"
if grep -q "v4.0.192.*Calculer is_justified depuis justifications" src/routes/production.ts; then
  echo -e "${GREEN}✅ POST /api/production/ensure: v4.0.192 présent${NC}"
  
  # Vérifier requête COUNT justifications
  if grep -q "SELECT COUNT.*FROM downtime_justifications" src/routes/production.ts; then
    echo -e "${GREEN}   ✅ Requête COUNT justifications présente${NC}"
  else
    echo -e "${RED}   ❌ Requête COUNT justifications ABSENTE${NC}"
  fi
  
  # Vérifier INSERT avec is_justified
  if grep -q "INSERT OR IGNORE INTO production_data.*is_justified" src/routes/production.ts; then
    echo -e "${GREEN}   ✅ INSERT inclut is_justified calculé${NC}"
  else
    echo -e "${RED}   ❌ INSERT sans is_justified${NC}"
  fi
else
  echo -e "${RED}❌ POST /api/production/ensure: Modification v4.0.192 ABSENTE${NC}"
fi
echo ""

# 4. Vérifier build dist
echo "4️⃣ Build (dist/)"
echo "======================================================================"
if [ -f "dist/_worker.js" ]; then
  echo -e "${GREEN}✅ dist/_worker.js existe (build OK)${NC}"
  
  # Vérifier timestamp récent
  BUILD_TIME=$(stat -c %Y dist/_worker.js 2>/dev/null || stat -f %m dist/_worker.js 2>/dev/null)
  NOW=$(date +%s)
  AGE=$((NOW - BUILD_TIME))
  
  if [ $AGE -lt 600 ]; then  # Moins de 10 minutes
    echo -e "${GREEN}   ✅ Build récent (il y a $((AGE/60)) minutes)${NC}"
  else
    echo -e "${YELLOW}   ⚠️  Build ancien (il y a $((AGE/60)) minutes)${NC}"
    echo -e "${YELLOW}   → Recommandé: npm run build${NC}"
  fi
else
  echo -e "${RED}❌ dist/_worker.js absent - BUILD REQUIS${NC}"
fi
echo ""

# 5. Vérifier PM2
echo "5️⃣ Processus PM2"
echo "======================================================================"
if pm2 list | grep -q "webapp-dev.*online"; then
  PID=$(pm2 list | grep webapp-dev | awk '{print $10}')
  echo -e "${GREEN}✅ PM2 webapp-dev actif (PID: $PID)${NC}"
  
  # Vérifier uptime
  UPTIME=$(pm2 list | grep webapp-dev | awk '{print $12}')
  echo -e "   Uptime: $UPTIME"
else
  echo -e "${RED}❌ PM2 webapp-dev INACTIF${NC}"
  echo -e "${YELLOW}   → Démarrer: pm2 start ecosystem.config.cjs${NC}"
fi
echo ""

# 6. Tester serveur HTTP
echo "6️⃣ Serveur HTTP"
echo "======================================================================"
if curl -s -f http://localhost:3000 > /dev/null; then
  echo -e "${GREEN}✅ Serveur répond sur http://localhost:3000${NC}"
  
  # Tester version servie
  SERVED_VERSION=$(curl -s http://localhost:3000 | grep -o "app.js?v=[0-9.]*" | grep -o "[0-9.]*")
  if [ "$SERVED_VERSION" = "4.0.192" ]; then
    echo -e "${GREEN}   ✅ HTML sert version: v=$SERVED_VERSION${NC}"
  else
    echo -e "${YELLOW}   ⚠️  HTML sert version: v=$SERVED_VERSION (attendu: 4.0.192)${NC}"
  fi
  
  # Tester fichier app.js servi
  if curl -s "http://localhost:3000/static/app.js?v=4.0.192" | grep -q "v4.0.191"; then
    echo -e "${GREEN}   ✅ /static/app.js sert code v4.0.191${NC}"
  else
    echo -e "${RED}   ❌ /static/app.js NE SERT PAS v4.0.191${NC}"
  fi
else
  echo -e "${RED}❌ Serveur HTTP ne répond pas${NC}"
  echo -e "${YELLOW}   → Vérifier PM2: pm2 logs webapp-dev --nostream${NC}"
fi
echo ""

# 7. Vérifier cache wrangler
echo "7️⃣ Cache Wrangler"
echo "======================================================================"
if [ -d ".wrangler" ]; then
  CACHE_SIZE=$(du -sh .wrangler | awk '{print $1}')
  echo -e "${YELLOW}⚠️  Cache wrangler existe ($CACHE_SIZE)${NC}"
  echo -e "${YELLOW}   → Si problème persiste: rm -rf .wrangler && npm run build${NC}"
else
  echo -e "${GREEN}✅ Pas de cache wrangler (clean)${NC}"
fi
echo ""

# 8. Résumé final
echo "======================================================================"
echo "📊 RÉSUMÉ"
echo "======================================================================"

ERRORS=0

# Compter les erreurs
grep -q "APP_VERSION = '4.0.192'" src/index.tsx || ((ERRORS++))
grep -q "v4.0.190" public/static/app.js || ((ERRORS++))
grep -q "v4.0.191" public/static/app.js || ((ERRORS++))
grep -q "v4.0.192" public/static/multi-downtime-justification.js || ((ERRORS++))
grep -q "v4.0.192.*Calculer is_justified" src/routes/production.ts || ((ERRORS++))
[ -f "dist/_worker.js" ] || ((ERRORS++))
pm2 list | grep -q "webapp-dev.*online" || ((ERRORS++))

if [ $ERRORS -eq 0 ]; then
  echo -e "${GREEN}✅ DÉPLOIEMENT VALIDE${NC}"
  echo ""
  echo "Tous les fichiers contiennent les modifications v4.0.190-192."
  echo ""
  echo "🧪 PROCHAINE ÉTAPE:"
  echo "   1. Vider cache navigateur (Ctrl+Shift+R)"
  echo "   2. Ouvrir http://localhost:3000"
  echo "   3. Ouvrir DevTools (F12) → Console"
  echo "   4. Chercher logs '[v4.0.191 DIAGNOSTIC]'"
  echo ""
  echo "📄 Voir INSTRUCTIONS_TEST_v4.0.192.md pour protocole complet"
else
  echo -e "${RED}❌ PROBLÈMES DÉTECTÉS: $ERRORS erreur(s)${NC}"
  echo ""
  echo "🔧 ACTIONS CORRECTIVES:"
  echo "   1. Vérifier erreurs ci-dessus"
  echo "   2. Si build ancien: npm run build"
  echo "   3. Si PM2 inactif: pm2 start ecosystem.config.cjs"
  echo "   4. Si serveur ne répond pas: pm2 logs webapp-dev --nostream"
  echo "   5. Si cache problème: rm -rf .wrangler && npm run build"
fi

echo "======================================================================"
