# Migrations locales H-MED Desktop (Lot A)

Deux chaînes canoniques et séparées, car les bases D1 et D2 partagent des noms de tables (`production_data`, `downtime_justifications`, `team_config`) :

- `desktop/migrations/production/0001_baseline.sql` → `production.db` (ex-D1)
- `desktop/migrations/history/0001_baseline.sql` → `history.db` (ex-D2, triggers d'immuabilité inclus)

## Statut

- Les baselines sont **reconstituées en lecture seule à partir des migrations et rapports du dépôt** (31 SQL D1 + 4 SQL D2 ; état D1 0001→0030, D2 0001→0004). Elles n'ont **pas** été confrontées à une introspection live des bases Cloudflare (accès distant non utilisé dans cette session). Avant tout pilote, exécuter l'introspection read-only et comparer `sqlite_master`/PRAGMA ; corriger la baseline si écart.
- Les migrations historiques de `migrations/` restent la référence du déploiement Cloudflare. Elles ne sont **pas rejouées** comme baseline locale : doublons historiques `0012`/`0020`, fichiers `.disabled`, reconstructions destructives `0025`/`0029`. La baseline locale est la référence desktop ; toute évolution ultérieure utilise `desktop/migrations/{production,history}/000N_*.sql` avec checksums.
- `0025` déclare `quantity_produced`/`quantity_compliant` en `INTEGER` alors que les routes manipulent `'00'`/`'0'` ; la baseline reproduit le schéma existant sans décision métier implicite (à arbitrer avec introspection réelle).
- Le backup legacy de 45 Ko (16 lignes `production_backup`, 1 justification, 1 snapshot) est un fixture de fumée incomplet et absent du nouveau clone : aucune donnée historique n'est inventée. Voir `docs/security/DESKTOP_SECURITY_DECISIONS.md` §8 pour la procédure d'inventaire/import.

## Runner

`desktop/storage/migrations.cjs` : table `schema_migrations(version, checksum, applied_at)`, checksum SHA-256, ordre strict, refus des checksums modifiés, transaction par migration. `desktop/storage/import-export.cjs` gère le format JSON portable `hmed-export-v1` (dry-run, transactionnel, idempotent) ; les exports SQL Wrangler exigent une étape de staging SQLite préalable (non automatisée ici).