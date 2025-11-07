#!/bin/bash
# Script de restauration DB locale depuis production Cloudflare

DATE=${1:-$(date +%Y-%m-%d)}
DB_NAME="aic-760-production"

echo "🔄 Restauration données depuis production pour date: $DATE"

# 1. Export depuis production
echo "📤 Export depuis production..."
npx wrangler d1 execute $DB_NAME --remote \
  --command="SELECT * FROM production_data WHERE production_date = '$DATE'" \
  --json > /tmp/prod_backup_$DATE.json

npx wrangler d1 execute $DB_NAME --remote \
  --command="SELECT * FROM downtime_justifications WHERE production_date = '$DATE'" \
  --json > /tmp/justif_backup_$DATE.json

# 2. Créer scripts SQL
echo "📝 Création scripts SQL..."
cat /tmp/prod_backup_$DATE.json | jq -r '.[0].results[] | "INSERT INTO production_data (id, production_date, hour, team_number, quantity_produced, quantity_compliant, downtime_minutes, operator_comment, created_at, updated_at, fabrication_order, batch_number, downtime_justified, rework_quantity, hourly_objective) VALUES (\(.id), '\''\(.production_date)'\'', '\''\(.hour)'\'', \(.team_number), \(.quantity_produced // 0), \(.quantity_compliant // 0), \(.downtime_minutes // 0), \(if .operator_comment then "'\''"+(.operator_comment | gsub("'\''"; "'\'''\''"))+"'\''" else "NULL" end), '\''\(.created_at)'\'', '\''\(.updated_at)'\'', '\''\(.fabrication_order // "")'\'', '\''\(.batch_number // "")'\'', \(.downtime_justified // 0), \(.rework_quantity // 0), \(.hourly_objective // 2400));"' > /tmp/restore_prod.sql

cat /tmp/justif_backup_$DATE.json | jq -r '.[0].results[] | "INSERT INTO downtime_justifications (id, production_date, hour, team_number, category, reason, duration_minutes, priority, status, created_at, updated_at, production_id) VALUES (\(.id), '\''\(.production_date)'\'', '\''\(.hour)'\'', \(.team_number), '\''\(.category | gsub("'\''"; "'\'''\''"))'\'', '\''\(.reason | gsub("'\''"; "'\'''\''"))'\'', \(.duration_minutes), '\''\(.priority)'\'', '\''\(.status)'\'', '\''\(.created_at)'\'', '\''\(.updated_at)'\'', \(.production_id // "NULL"));"' > /tmp/restore_justif.sql

# 3. Nettoyer base locale
echo "🗑️  Nettoyage base locale..."
npx wrangler d1 execute $DB_NAME --local \
  --command="DELETE FROM production_data WHERE production_date = '$DATE'"

npx wrangler d1 execute $DB_NAME --local \
  --command="DELETE FROM downtime_justifications WHERE production_date = '$DATE'"

# 4. Import dans base locale
echo "📥 Import dans base locale..."
npx wrangler d1 execute $DB_NAME --local --file=/tmp/restore_prod.sql
npx wrangler d1 execute $DB_NAME --local --file=/tmp/restore_justif.sql

# 5. Vérifier
echo "✅ Vérification..."
PROD_COUNT=$(npx wrangler d1 execute $DB_NAME --local --command="SELECT COUNT(*) as total FROM production_data WHERE production_date = '$DATE'" --json | jq '.[0].results[0].total')
JUSTIF_COUNT=$(npx wrangler d1 execute $DB_NAME --local --command="SELECT COUNT(*) as total FROM downtime_justifications WHERE production_date = '$DATE'" --json | jq '.[0].results[0].total')

echo "📊 Résultat:"
echo "  - Données production: $PROD_COUNT lignes"
echo "  - Justifications: $JUSTIF_COUNT lignes"
echo "✅ Restauration terminée !"
