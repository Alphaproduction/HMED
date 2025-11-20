#!/bin/bash
# 🧹 NETTOYAGE COMPLET v4.0.267
# Suppression fichiers obsolètes/dupliqués/non fonctionnels
# Date: 2025-11-20

set -e  # Arrêter si erreur

echo "════════════════════════════════════════════════════════════"
echo "🧹 NETTOYAGE CHANTIER v4.0.267"
echo "════════════════════════════════════════════════════════════"
echo ""

WEBAPP_DIR="/home/user/webapp"
cd "$WEBAPP_DIR"

# Compteurs
DELETED_COUNT=0
TOTAL_SIZE=0

# Fonction pour supprimer avec log
delete_file() {
  local file="$1"
  if [ -f "$file" ]; then
    local size=$(stat -f%z "$file" 2>/dev/null || stat -c%s "$file" 2>/dev/null)
    echo "  🗑️  Suppression: $file ($(numfmt --to=iec-i --suffix=B $size 2>/dev/null || echo "$size bytes"))"
    rm -f "$file"
    DELETED_COUNT=$((DELETED_COUNT + 1))
    TOTAL_SIZE=$((TOTAL_SIZE + size))
  fi
}

delete_dir() {
  local dir="$1"
  if [ -d "$dir" ]; then
    local size=$(du -sb "$dir" 2>/dev/null | cut -f1)
    echo "  🗑️  Suppression dossier: $dir ($(numfmt --to=iec-i --suffix=B $size 2>/dev/null || echo "$size bytes"))"
    rm -rf "$dir"
    DELETED_COUNT=$((DELETED_COUNT + 1))
    TOTAL_SIZE=$((TOTAL_SIZE + size))
  fi
}

echo "📋 ÉTAPE 1: ANCIENS GESTIONNAIRES QUEUE"
echo "════════════════════════════════════════════════════════════"
# Remplacés par ProductionSync v4.0.267
delete_file "public/static/utils/atomic-data-manager.js"
delete_file "public/static/utils/queueManager.js"
delete_file "public/static/utils/queueManager-merge-patch.js"
delete_file "public/static/utils/SaveMonitor.js"
delete_file "public/static/utils/data-preservation.js"
echo ""

echo "📋 ÉTAPE 2: FICHIERS TEST/DEBUG OBSOLÈTES"
echo "════════════════════════════════════════════════════════════"
delete_file "public/static/test-alerts-debug.html"
delete_file "public/static/test-alerts.html"
delete_file "public/static/test-hourly-reminder.html"
delete_file "public/static/test-justification-system.html"
delete_file "public/static/test-logger.html"
delete_file "public/static/test-queue.html"
delete_file "public/static/test-version-integrity.js"
delete_file "public/static/test-payload-integrity.js"
# Garder test-v267.html (nouveau système)
echo "  ✅ Conservé: test-v267.html (nouveau système)"
echo ""

echo "📋 ÉTAPE 3: ANCIENNES VERSIONS MULTI-DOWNTIME"
echo "════════════════════════════════════════════════════════════"
delete_file "public/static/multi-downtime-v193-1763224368.js"
delete_file "public/static/multi-downtime-v194-1763225238655.js"
echo "  ✅ Conservé: multi-downtime-justification.js (version actuelle)"
echo ""

echo "📋 ÉTAPE 4: DOCUMENTATION OBSOLÈTE (avant v4.0.267)"
echo "════════════════════════════════════════════════════════════"
delete_file "ACTION_REQUISE_NETTOYAGE_PRODUCTION.md"
delete_file "ACTION_REQUISE_v4.0.94.md"
delete_file "AIC_REPORT_REWORK_GUIDE.md"
delete_file "ALLÈGEMENT_HEURES_SUP_v1.5.1.md"
delete_file "AMELIORATIONS_GRAPHIQUE_TRS_TRG.md"
delete_file "AMELIORATION_CONTINUE.md"
delete_file "ANALYSE_APPROFONDIE_AMELIORATIONS.md"
delete_file "ANALYSE_ARCHITECTURE_COMPLETE.md"
delete_file "ANALYSE_CAUSES_RACINES.md"
delete_file "ANALYSE_CAUSE_RACINE_JUSTIFICATION.md"
delete_file "ANALYSE_COMPLETE_A_Z.md"
delete_file "ANALYSE_COMPLETE_SYSTEMES_PERSISTENCE_V2.3.24.md"
delete_file "ANALYSE_DEFAUT_SYNCHRONISATION_v2.6.36.2.md"
delete_file "ANALYSE_PERTE_DONNEES.md"
delete_file "ANALYSE_RACE_CONDITION_v4.0.74.md"
delete_file "ANALYSE_SYSTEME_v4.0.98.md"
delete_file "ANALYSE_TRS_TRG_ARRETS_v4.0.117.md"
delete_file "ANALYSE_v4.0.266_GRAPHIQUE_TRS_TRG.md"
delete_file "ARCHITECTURE_ES6.md"
delete_file "ARCHITECTURE_EVENT_DRIVEN.md"
echo "  ✅ Conservés: README.md + ANALYSE_ARCHITECTURALE_v4.0.267.md + GUIDE_MIGRATION_v4.0.267.md + RESUME_v4.0.267_FINAL.md"
echo ""

echo "📋 ÉTAPE 5: BACKUPS/ANCIENS FICHIERS SOURCE"
echo "════════════════════════════════════════════════════════════"
delete_file "src/index.tsx.backup-v4.0.82"
echo ""

echo "📋 ÉTAPE 6: MODULES OBSOLÈTES (remplacés par v4.0.267)"
echo "════════════════════════════════════════════════════════════"
# Vérifier si utilisés avant suppression
echo "  ⚠️  À VÉRIFIER MANUELLEMENT (peuvent être référencés):"
echo "      - public/static/modules/empty-fields-patch.js"
echo "      - public/static/modules/double-zero-persistence.js"
echo "      - public/static/modules/kpi-patches.js"
echo "      - public/static/examples/justification-atomic-integration.js"
echo ""

echo "📋 ÉTAPE 7: FICHIERS TEMPORAIRES"
echo "════════════════════════════════════════════════════════════"
find . -name "*~" -type f -exec rm -f {} \;
find . -name "*.swp" -type f -exec rm -f {} \;
find . -name ".DS_Store" -type f -exec rm -f {} \;
echo "  ✅ Fichiers temporaires supprimés"
echo ""

echo "════════════════════════════════════════════════════════════"
echo "✅ NETTOYAGE TERMINÉ"
echo "════════════════════════════════════════════════════════════"
echo ""
echo "📊 STATISTIQUES:"
echo "   Fichiers supprimés: $DELETED_COUNT"
if command -v numfmt &> /dev/null; then
  echo "   Espace libéré: $(numfmt --to=iec-i --suffix=B $TOTAL_SIZE)"
else
  echo "   Espace libéré: $TOTAL_SIZE bytes"
fi
echo ""
echo "📁 FICHIERS CONSERVÉS (v4.0.267):"
echo "   ✅ public/static/core/production-state.js"
echo "   ✅ public/static/core/production-sync.js"
echo "   ✅ public/static/core/bootstrap-v267.js"
echo "   ✅ public/static/test-v267.html"
echo "   ✅ ANALYSE_ARCHITECTURALE_v4.0.267.md"
echo "   ✅ GUIDE_MIGRATION_v4.0.267.md"
echo "   ✅ RESUME_v4.0.267_FINAL.md"
echo ""
echo "⚠️  PROCHAINE ÉTAPE:"
echo "   1. Vérifier que l'app fonctionne: curl http://localhost:3000/api/health"
echo "   2. Rebuild si nécessaire: npm run build"
echo "   3. Restart PM2: pm2 restart webapp-dev"
echo ""
