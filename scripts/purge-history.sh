#!/usr/bin/env bash
# purge-history.sh - PREPARATION SEULEMENT, NON EXECUTE.
# Reecrit l'historique git pour retirer les artefacts sensibles de tous les commits.
# A VALIDER ET EXECUTER PAR UN HUMAIN, sur un clone de travail dedie, jamais en production.
#
# AVANT EXECUTION :
#   1. SAUVEGARDE COMPLETE du depot : le script cree un bundle git --all dans le dossier parent.
#      Le bundle contient encore les secrets : le conserver dans un emplacement securise.
#   2. COORDINATION EQUIPE : la reecriture change tous les hashes ; un force-push
#      (--force-with-lease) sera necessaire et tous les postes devront re-cloner.
#   3. VERIFICATION POST-PURGE : `git log --all -- core` doit etre vide, de meme que
#      `git log --all -- backups coverage '*.har' 'logs-*.txt'`.
# Prerequis : git-filter-repo installe (pip install git-filter-repo).
set -euo pipefail

if ! command -v git-filter-repo >/dev/null 2>&1 && ! git filter-repo --version >/dev/null 2>&1; then
  echo "ERREUR: git-filter-repo est introuvable. Installer avec: pip install git-filter-repo" >&2
  exit 1
fi

if [ -n "$(git status --porcelain)" ]; then
  echo "ERREUR: arbre de travail sale. Commiter ou stasher avant toute reecriture." >&2
  exit 1
fi

echo "ATTENTION: cette operation REECRIT TOUT L'HISTORIQUE (hashes, branches, tags)."
echo "Sauvegarde complete (bundle) creee avant modification. Le bundle contient encore les secrets."
read -r -p "Tapez exactement PURGE-HISTORY pour continuer: " CONFIRM
if [ "$CONFIRM" != "PURGE-HISTORY" ]; then
  echo "Annule."
  exit 1
fi

TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP="../webapp-backup-before-filter-repo-${TIMESTAMP}.bundle"
git bundle create "$BACKUP" --all
echo "Sauvegarde creee: $BACKUP"
echo "Verifiez-la avant de poursuivre: git bundle verify \"$BACKUP\""

# git-filter-repo retire automatiquement le remote origin apres reecriture.
git filter-repo --force --invert-paths \
  --path core \
  --path backups/local_backup.db \
  --path coverage \
  --path debug-persistance-issue.har \
  --path debug-race-condition.har \
  --path logs-vide-puis-42.txt \
  --path-glob '*.har' \
  --path-glob 'logs-*.txt'

echo "Historique reecrit localement. Aucun push n'a ete effectue."
echo "Etapes humaines restantes :"
echo "  1. Verifier l'absence des artefacts: git log --all --stat -- core backup coverage"
echo "  2. Reconfigurer le remote: git remote add origin <URL_DU_DEPOT>"
echo "  3. Forcer la mise a jour apres coordination de l'equipe (jamais sans validation) :"
echo "     git push --force-with-lease origin main"
echo "     git push --force-with-lease origin fix/security-remediation-2026-12"
echo "  4. Faire re-cloner tous les postes de travail et supprimer le bundle de sauvegarde une fois valide."