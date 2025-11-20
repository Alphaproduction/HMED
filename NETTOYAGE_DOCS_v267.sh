#!/bin/bash
# Script de nettoyage de la documentation obsolète - v4.0.267
# Garde uniquement la documentation de la version actuelle

echo "🧹 Nettoyage de la documentation obsolète..."
echo ""

# Garder uniquement:
# - README.md (documentation principale)
# - RESUME_v4.0.267_FINAL.md (résumé actuel)
# - ANALYSE_ARCHITECTURALE_v4.0.267.md (analyse actuelle)
# - GUIDE_MIGRATION_v4.0.267.md (guide actuel)
# - NETTOYAGE_v4.0.267.sh (script de nettoyage précédent)
# - NETTOYAGE_DOCS_v267.sh (ce script)

# Compter avant
BEFORE_COUNT=$(find . -maxdepth 1 -name "*.md" | wc -l)
echo "📊 Fichiers MD avant: $BEFORE_COUNT"

# Supprimer toutes les anciennes documentations SAUF celles listées
cd /home/user/webapp

# Liste des fichiers à GARDER (expressions régulières)
KEEP_FILES=(
  "README.md"
  "RESUME_v4.0.267_FINAL.md"
  "ANALYSE_ARCHITECTURALE_v4.0.267.md"
  "GUIDE_MIGRATION_v4.0.267.md"
)

# Trouver tous les .md et supprimer ceux qui ne sont pas dans KEEP_FILES
for file in *.md; do
  # Ignorer si le fichier n'existe pas
  [ -f "$file" ] || continue
  
  # Vérifier si le fichier est dans la liste à garder
  KEEP=false
  for keep in "${KEEP_FILES[@]}"; do
    if [ "$file" = "$keep" ]; then
      KEEP=true
      break
    fi
  done
  
  # Supprimer si pas dans la liste
  if [ "$KEEP" = false ]; then
    echo "  🗑️  Suppression: $file"
    rm -f "$file"
  else
    echo "  ✅ Conservation: $file"
  fi
done

# Compter après
AFTER_COUNT=$(find . -maxdepth 1 -name "*.md" | wc -l)
DELETED=$((BEFORE_COUNT - AFTER_COUNT))

echo ""
echo "✅ Nettoyage terminé!"
echo "   Fichiers MD supprimés: $DELETED"
echo "   Fichiers MD restants: $AFTER_COUNT"
echo ""
echo "📋 Fichiers conservés:"
ls -1 *.md 2>/dev/null || echo "  (aucun)"
