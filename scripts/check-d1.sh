#!/bin/bash
# ===============================================================================
# check-d1.sh - Script de vérification et récupération automatique D1
# ===============================================================================
# 
# PROBLÈME RÉSOLU:
# Wrangler crée parfois des bases D1 vides au démarrage, causant "no such table"
# 
# SOLUTION:
# - Vérifier si la table production_data existe
# - Si absente, réappliquer automatiquement les migrations
# - Garantir que la base est toujours dans un état opérationnel
# 
# USAGE:
#   ./scripts/check-d1.sh                    # Vérifier et corriger
#   ./scripts/check-d1.sh --force-migrate    # Forcer réapplication migrations
#   ./scripts/check-d1.sh --reset            # Reset complet + migrations
# 
# ===============================================================================

set -e  # Arrêter en cas d'erreur

# Couleurs pour output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
DB_NAME="aic-760-production"
REQUIRED_TABLES=("production_data" "team_config" "break_config" "system_config" "downtime_justifications")

echo -e "${BLUE}🔍 [D1 Health Check] Vérification de la base D1 locale...${NC}"

# ===============================================================================
# Fonction: Vérifier si une table existe
# ===============================================================================
check_table_exists() {
  local table_name=$1
  local result=$(npx wrangler d1 execute "$DB_NAME" --local --command="SELECT name FROM sqlite_master WHERE type='table' AND name='$table_name'" 2>&1)
  
  if echo "$result" | grep -q "\"name\": \"$table_name\""; then
    return 0  # Table existe
  else
    return 1  # Table n'existe pas
  fi
}

# ===============================================================================
# Fonction: Appliquer les migrations
# ===============================================================================
apply_migrations() {
  echo -e "${YELLOW}🔧 Application des migrations D1...${NC}"
  
  if npx wrangler d1 migrations apply "$DB_NAME" --local 2>&1 | tee /tmp/d1_migration.log; then
    echo -e "${GREEN}✅ Migrations appliquées avec succès${NC}"
    return 0
  else
    echo -e "${RED}❌ Échec de l'application des migrations${NC}"
    cat /tmp/d1_migration.log
    return 1
  fi
}

# ===============================================================================
# Fonction: Reset complet de la base
# ===============================================================================
reset_database() {
  echo -e "${RED}🗑️  Reset complet de la base D1 locale...${NC}"
  
  # Supprimer la base SQLite locale
  rm -rf .wrangler/state/v3/d1/*.sqlite* 2>/dev/null || true
  
  echo -e "${YELLOW}🔄 Base supprimée, réapplication des migrations...${NC}"
  apply_migrations
}

# ===============================================================================
# MAIN: Logique principale
# ===============================================================================

# Traiter les arguments
case "${1:-}" in
  --force-migrate)
    echo -e "${YELLOW}⚠️  Mode: Force Migration${NC}"
    apply_migrations
    exit $?
    ;;
  --reset)
    echo -e "${RED}⚠️  Mode: Reset Complet${NC}"
    reset_database
    exit $?
    ;;
  --help|-h)
    echo "Usage: $0 [--force-migrate|--reset|--help]"
    echo ""
    echo "Options:"
    echo "  (aucun)          Vérification et correction automatique"
    echo "  --force-migrate  Forcer réapplication des migrations"
    echo "  --reset          Reset complet + migrations"
    echo "  --help           Afficher ce message"
    exit 0
    ;;
esac

# ===============================================================================
# Vérification des tables requises
# ===============================================================================
MISSING_TABLES=()

echo -e "${BLUE}📋 Vérification des tables requises...${NC}"

for table in "${REQUIRED_TABLES[@]}"; do
  if check_table_exists "$table"; then
    echo -e "${GREEN}  ✓ $table${NC}"
  else
    echo -e "${RED}  ✗ $table (MANQUANTE)${NC}"
    MISSING_TABLES+=("$table")
  fi
done

# ===============================================================================
# Décision: Corriger ou OK
# ===============================================================================
if [ ${#MISSING_TABLES[@]} -eq 0 ]; then
  echo -e "${GREEN}✅ [D1 Health Check] Toutes les tables sont présentes !${NC}"
  echo -e "${GREEN}✅ La base D1 est opérationnelle${NC}"
  exit 0
else
  echo -e "${RED}❌ [D1 Health Check] ${#MISSING_TABLES[@]} table(s) manquante(s)${NC}"
  echo -e "${YELLOW}🔧 Application automatique des migrations...${NC}"
  
  if apply_migrations; then
    echo -e "${GREEN}✅ [D1 Health Check] Base D1 récupérée avec succès !${NC}"
    
    # Vérification post-migration
    echo -e "${BLUE}🔍 Vérification post-migration...${NC}"
    STILL_MISSING=()
    for table in "${REQUIRED_TABLES[@]}"; do
      if ! check_table_exists "$table"; then
        STILL_MISSING+=("$table")
      fi
    done
    
    if [ ${#STILL_MISSING[@]} -eq 0 ]; then
      echo -e "${GREEN}✅ Toutes les tables sont maintenant présentes !${NC}"
      exit 0
    else
      echo -e "${RED}❌ Erreur: ${#STILL_MISSING[@]} table(s) toujours manquante(s) après migration${NC}"
      echo -e "${RED}   Tables: ${STILL_MISSING[*]}${NC}"
      echo -e "${YELLOW}💡 Essayez: ./scripts/check-d1.sh --reset${NC}"
      exit 1
    fi
  else
    echo -e "${RED}❌ [D1 Health Check] Échec de la récupération${NC}"
    echo -e "${YELLOW}💡 Essayez: ./scripts/check-d1.sh --reset${NC}"
    exit 1
  fi
fi
