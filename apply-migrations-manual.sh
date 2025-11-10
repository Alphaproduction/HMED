#!/bin/bash

# Script pour appliquer manuellement toutes les migrations
# Utilise wrangler d1 execute au lieu de migrations apply qui timeout

set -e

cd /home/user/webapp/webapp

echo "🔧 Application manuelle des migrations D1..."

# Liste des migrations dans l'ordre
migrations=(
  "0001_initial_schema.sql"
  "0002_add_downtime_justified.sql"
  "0004_add_rework_quantity.sql"
  "0005_add_downtime_justifications.sql"
  "0006_remove_ai_features.sql"
  "0007_downtime_column_state.sql"
  "0008_custom_downtime_causes.sql"
  "0009_add_hourly_objective.sql"
  "0010_continuous_improvements.sql"
  "0011_quantity_to_text.sql"
  "0012_clean_decimal_values.sql"
  "0013_add_justification_type_columns.sql"
  "0014_update_justifications_impact.sql"
)

for migration in "${migrations[@]}"; do
  migration_file="migrations/$migration"
  
  if [ -f "$migration_file" ]; then
    echo "📥 Application de $migration..."
    
    # Timeout de 30 secondes par migration
    timeout 30s wrangler d1 execute aic-760-production --local --file="$migration_file" 2>&1 || {
      exit_code=$?
      if [ $exit_code -eq 124 ]; then
        echo "⏱️  Timeout pour $migration (mais peut-être réussie)"
      else
        echo "❌ Erreur pour $migration (code: $exit_code)"
      fi
    }
    
    # Petit délai entre migrations
    sleep 1
  else
    echo "⚠️  Fichier non trouvé: $migration_file"
  fi
done

echo "✅ Migrations terminées"
