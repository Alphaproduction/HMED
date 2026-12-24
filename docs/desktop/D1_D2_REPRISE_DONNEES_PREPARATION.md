# Préparation P0-5 — reprise des données historiques D1/D2 (demandes et dry-run)

**Document de travail — 24 décembre 2026**  
Destinataires : **Data owner / Responsable production, DSI, Responsable Qualité, Sponsor**. Ce document prépare la demande d’informations et la procédure de dry-run d’import ; **aucun export D1/D2 n’est disponible à ce jour et aucune importation n’est exécutée**.

## 1. Constat actuel (vérifié en lecture seule)

| Élément | Constat |
|---|---|
| Variables Cloudflare dans l’environnement | `CLOUDFLARE_API_TOKEN`, `CF_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `CF_ACCOUNT_ID` : **absentes** ; `CLOUDFLARE_API_KEY` absente |
| Fichiers de secrets locaux projet | `.dev.vars` et `.env` absents dans `repo-main` ; `%USERPROFILE%\.wrangler` absent |
| Configuration Wrangler | le dossier `%APPDATA%\xdg.config\.wrangler` existe (`config`, `logs`, `registry`, `metrics.json`) ; **authentification non testée** (aucun secret lu) |
| Exports D1/D2 | **aucun** dans `repo-main\artifacts` (seuls journaux/JSON de benchmarks et soak) ; aucun export D1/D2 fourni sur le poste |
| Décision P0-5 | non signée (registre P0 vierge) ; dates cibles : inventaire J0+1, exports J0+2, Go/No-Go J0+5 |

**Conséquence** : le dry-run d’import et la reprise historique sont **NON EXÉCUTÉS** ; ils ne pourront l’être qu’après fourniture par le Data owner/DSI des exports complets et de leur manifeste. Le backup legacy de 45 Ko (16 lignes, 1 justification, 1 snapshot) est un fixture incomplet à ne jamais utiliser comme référence de volume.

## 2. Liste exacte des informations à demander

### 2.1 Inventaire des données (à livrer à J0+1 — 12 janvier 2027)

| # | Information demandée | Format attendu / précision | Responsable |
|---|---|---|---|
| I1 | Périmètre des sources | Nom des bases D1 (production) et D2 (historique/audit), environnements concernés (prod, préprod), schéma/migrations appliqués, date d’inventaire | DSI |
| I2 | Inventaire par table | Liste des tables, nombre de lignes exact par table, taille en Mo/Go, nombre de colonnes, clés primaires/index | DSI + Data owner |
| I3 | Période couverte | Date min et max par table métier (au minimum `production_data`, `downtime_justifications`, `custom_downtime_causes`, historique/audit) ; années couvertes ; jours/équipes distincts | Responsable production/Data owner |
| I4 | Volumes de référence | Total lignes production, total lignes justifications, total causes personnalisées, volume des tables d’historique/audit ; nombre de pièces jointes et volume | Data owner |
| I5 | Pièces jointes / documents | Existent-elles ? type (PDF, images, commentaires, sauvegardes), où sont-elles stockées, taille, format, faut-il les reprendre ? | Data owner / Qualité |
| I6 | Périmètre fonctionnel à reprendre | Production, justifications d’arrêts, causes personnalisées, commentaires (`comments_store`), palettisation, objectifs/améliorations continues, historique/audit (`production_history`, `downtime_justifications_history`), utilisateurs/équipes/config ; indiquer ce qui doit être repris ou peut rester hors V1 | Sponsor + Data owner + DSI |
| I7 | Inventaire signé | Document d’inventaire horodaté et signé par le Data owner/DSI/Qualité, avec méthode d’extraction read-only utilisée | Data owner/DSI |

### 2.2 Exports D1/D2 (à livrer à J0+2 — 13 janvier 2027)

| # | Information demandée | Format attendu / précision | Responsable |
|---|---|---|---|
| E1 | Nature des exports | Exports **complets** (pas d’échantillons) des bases D1 et D2, dump SQL ou export JSON/CSV compatible avec les tables H-MED ; préciser l’outil et la commande d’export | DSI/Data owner |
| E2 | Manifeste des fichiers | Nom de chaque fichier, taille, nombre de lignes par table, date/heure d’export, **SHA-256** de chaque fichier, signature ou accusé de réception | DSI/Data owner |
| E3 | Format et encodage | UTF-8, séparateur/délimiteur, en-têtes, format des dates (`YYYY-MM-DD`), heures (`HHh-HHh` ou format legacy à normaliser), valeurs nulles/décimales, échappement ; pour SQL : ordre et intégrité des `CREATE TABLE`/`INSERT`, triggers exclus ou documentés | DSI/Data owner |
| E4 | Schéma et version | Schéma SQL complet ou version des migrations ; tables supplémentaires/inconnues listées ; colonnes sans équivalent dans H-MED V1 signalées | DSI |
| E5 | Cohérence et intégrité à la source | `PRAGMA integrity_check`/équivalent, `foreign_key_check` si applicable, contrôle des triggers, résultats de `COUNT(*)` par table au moment de l’export | DSI/Data owner |
| E6 | Canal de transfert sécurisé | Support chiffré/HTTPS interne, dossier dédié, accusé de réception, durée de conservation ; **aucun secret Cloudflare/API dans les exports** ; données limitées au périmètre autorisé (RGPD/confidentialité) | DSI/RSSI + Data owner |
| E7 | Contact en cas d’écart | Nom et contact du Data owner/DSI pour questions et compléments ; procédure si un export doit être refait | Sponsor/DSI |

### 2.3 Qualité des données

| # | Question / contrôle | Attendu | Responsable |
|---|---|---|---|
| Q1 | Doublons | Identifier les doublons de production sur `(production_date, hour, team_number)` ; nombre, exemples, règle de résolution (dernier `updated_at` le plus récent ?) | Data owner + Qualité |
| Q2 | Trous / périodes manquantes | Dates/heures/équipes absentes, jours non saisis, années incomplètes ; liste ou statistiques | Responsable production/Data owner |
| Q3 | Formats d’heures | Répartition des formats (`08h-09h`, `08:00`, `8h`, etc.) ; règle de normalisation à valider (référence `0022_normalize_all_hour_formats.sql`) | Data owner/DSI |
| Q4 | Types et valeurs | Quantités numériques vs texte/décimales, zéros et `NULL`, « double zéro » (0/0) : règles de conservation/blocage de la V1 à confronter aux données réelles ; valeurs hors bornes, texte libre | Data owner + Qualité |
| Q5 | Référentiels / intégrité référentielle | Justifications orphelines (`production_id` absent), causes personnalisées sans catégorie, équipes inconnues, utilisateurs/audit, commentaires, palettisation, historiques ; taux d’orphelins | DSI/Data owner |
| Q6 | Pièces jointes et contenus | Nombre/type/taille, caractères spéciaux/encodage, documents manquants ou corrompus | Data owner/Qualité |
| Q7 | Secrets et données sensibles | Vérifier qu’aucun mot de passe/token/clé n’est présent dans les exports ; identifier les données personnelles éventuelles (RGPD) | DSI/RSSI + DPO/Qualité |
| Q8 | Rapport de qualité | Rapport horodaté listant anomalies, volumes, règles de correction proposées et impact sur le planning/ETL | Data owner + Qualité + DSI |

### 2.4 Décision Go/No-Go

- **J0+5 — lundi 18 janvier 2027** : Go/No-Go données P0-5 sur la base de l’inventaire, des exports SHA-256, du rapport de qualité et du dry-run staging.
- **Critères de Go** : exports complets reçus et vérifiés (SHA-256), inventaire concordant, dry-run staging avec rapprochement compteurs/sommes/intégrité sans écart P1 non résolu, procédure de rollback testée, décision signée Data owner/Qualité/DSI/Sponsor.
- **Si No-Go / absence de réponse** : défaut P0-5 = **pas de cutover ni de promesse de restauration historique** ; pilote sur **base vierge uniquement**, import/ETL en lot séparé non chiffré ; aucune reprise partielle silencieuse.

## 3. Procédure de dry-run d’import (staging) — à exécuter uniquement après réception des exports

> **Interdits pendant le dry-run** : écrire dans `%LOCALAPPDATA%\H-MED\data\*.db` du poste (bases utilisateur/installées), supprimer une base existante, importer un export non vérifié, journaliser des secrets. Toutes les opérations se font dans un répertoire de staging isolé et sur des copies.

### Étape 0 — Réception et gel des fichiers

1. Déposer les fichiers reçus dans un dossier quarantaine dédié (hors OneDrive, ex. `artifacts\d1d2-import\received\`), avec le manifeste et l’accusé de réception.
2. Calculer `Get-FileHash -Algorithm SHA256` de chaque fichier et comparer au manifeste E2 ; consigner le résultat ; **STOP** si un hash ou un fichier manque.
3. Vérifier qu’aucun fichier ne contient de secret (scan/revue DSI) ; classer les données personnelles éventuelles.

### Étape 1 — Contrôle d’inventaire pré-import

1. Créer un dossier de travail isolé `artifacts\d1d2-import\staging-<date>\` avec `data\` et `config\` séparés ; ne jamais pointer `HMED_DATA_DIR`/`HMED_CONFIG_DIR` vers `%LOCALAPPDATA%\H-MED`.
2. Lire les exports en lecture seule : pour un export JSON H-MED (`exportDatabaseToFile`), décompter les tables/lignes sans importer ; pour un dump SQL, analyser les `CREATE TABLE`/`INSERT` et compter les lignes par table (outil d’analyse read-only).
3. Rapprocher l’inventaire pré-import de I1–I4/E2 : tables présentes/manquantes, lignes par table, période min/max, colonnes inconnues ; consigner les écarts.

### Étape 2 — Initialisation du staging

1. Ouvrir une base staging neuve avec les modules de l’application (`openLocalDatabases({ dataDir: staging\data })`), appliquer les migrations `applyProductionMigrations` / `applyHistoryMigrations` ; vérifier les checksums `0001_baseline` (`39415b50…` / `c160d43d…`) et `integrity_check = ok`.
2. Prendre une sauvegarde de référence de la base staging vide (`backupDatabase`) avant import.

### Étape 3 — Import staging

1. Importer D1 (production) puis D2 (historique/audit) dans le staging isolé, via `importDatabase(targetDb, source, options)` (`desktop/storage/import-export.cjs`) pour un bundle JSON validé, ou via l’outil d’import SQL pour un dump après normalisation dans une base temporaire ; journaliser pour chaque table : lues, insérées, ignorées, conflits, erreurs.
2. Respecter les règles métier existantes (aucune écriture dans les tables D2 protégées par triggers en dehors du chemin prévu ; ne pas désactiver les triggers/contraintes) ; si un dump contient des triggers, les exclure de l’import et vérifier que les triggers H-MED restent actifs (`migrations-d2/0004_nuclear_protection_triggers.sql`).
3. En cas d’échec : **ne pas corriger la base réelle**, revenir à la sauvegarde staging, corriger le mapping dans un nouveau staging, consigner l’écart.

### Étape 4 — Rapprochement contradictoire

| Contrôle | Attendu |
|---|---|
| Compteurs par table | Lignes importées = inventaire validé (ou écart justifié/accepté par écrit) |
| Sommes de contrôle | Sommes `quantity_produced`, `quantity_compliant`, durée de downtime, nombre de justifications par jour/équipe, min/max dates, nb de jours/équipes distincts = source |
| Doublons / clés | Aucune violation de contrainte ; nombre de doublons sur `(production_date, hour, team_number)` = 0 ou règle validée |
| Intégrité | `PRAGMA integrity_check = ok` et `PRAGMA foreign_key_check` vide sur production et history staging ; `checkDatabaseIntegrity` |
| Orphelins | Justifications sans production, causes inconnues, équipes inconnues : comptés et acceptés/écartés selon règle validée |
| Triggers/audit D2 | Triggers toujours actifs ; audit/chaîne d’historique cohérent ; aucune modification des archives après import |
| Sauvegarde/export | Sauvegarde et export du staging relus, SHA-256, compteurs ; restauration testée sur une copie staging |

### Étape 5 — Validation fonctionnelle staging

1. Lancer l’application en mode isolé (variables `HMED_DATA_DIR`/`HMED_CONFIG_DIR` pointant vers le staging) ou via script de lecture ; se connecter, vérifier l’affichage des données historiques, des justifications et des agrégats (TRS/TRG si applicables), sans toucher aux bases réelles.
2. Vérifier absence de `MIGRATION_CHECKSUM_MISMATCH`, de crash et d’erreur 5xx ; tester export/sauvegarde/restauration sur staging.

### Étape 6 — Rapport et décision Go/No-Go J0+5

1. Produire le rapport de dry-run : manifeste/hash, inventaire, log d’import, tableau de rapprochement, écarts, anomalies, copies d’écran, durées, décision recommandée.
2. Faire signer Go/No-Go par Data owner, Qualité, DSI, Sponsor à **J0+5 (18 janvier 2027)**.
3. Si Go : planifier un cutover contrôlé avec sauvegarde vérifiée de la cible, fenêtre d’intervention, procédure de rollback testée et communication ; ne jamais importer directement dans la base d’un poste pilote sans sauvegarde et accord écrit.
4. Si No-Go/absence de réponse : appliquer le défaut P0-5 (pilote base vierge uniquement, ETL en lot séparé) et le mentionner au contrat.

### Étape 7 — Traçabilité

Conserver dans `artifacts\d1d2-import\` : manifeste SHA-256, inventaire signé, rapport de qualité, logs d'import, rapport de rapprochement, preuves d'intégrité, décision Go/No-Go signée. Ne jamais conserver de secrets/identifiants Cloudflare dans ces artefacts.

## 4. Modèle de demande à envoyer (résumé)

> « Merci de fournir pour **J0+1 (12 janvier 2027)** l’inventaire read-only signé (tables, lignes, tailles, période, pièces jointes, schéma/migrations) et pour **J0+2 (13 janvier 2027)** les exports complets D1/D2 avec manifeste SHA-256, format/encodage, comptages par table et rapport de qualité (doublons, trous, formats d’heures, valeurs nulles/décimales, orphelins, données sensibles). Le dry-run d’import sera réalisé en staging isolé sans toucher aux bases réelles ; la décision Go/No-Go est fixée à **J0+5 (18 janvier 2027)**. Contacts attendus : Data owner/Responsable production, DSI, Responsable Qualité, Sponsor. »
