# Registre de décision P0 — H-MED Desktop V1

**Version** : 1.0 — 2026-12-23
**Statut** : ouvert — à signer à l'atelier de cadrage du **J0 proposé : lundi 11 janvier 2027** (date cible, à confirmer par le Sponsor ; voir §Dates).
**Références** : décision d'architecture Electron/Hono loopback/better-sqlite3, revue critique, rapport de remédiation `bd820d5`.
**Règle P0** : toute réponse contraire à la recommandation sur **P0-1, P0-2 ou P0-3** déclenche un **No-Go sur l'enveloppe 55–80 j-h** et un **re-chiffrage avant tout engagement**. Les autres réponses contraires déclenchent un avenant de périmètre/calendrier/budget.
**Aucun défaut n'est appliqué en silence** : chaque défaut est nommé, daté, signé dans ce registre et reporté dans l'ADR.

## Mécanisme de décision

1. **Atelier de cadrage de 2 h à J0** (ordre du jour : P0-1 à P0-9 ; 10 min par question, 20 min de synthèse/signature). Participants : Sponsor Direction industrielle, DSI/RSSI, Responsable Qualité, Responsable production/Data owner, Achats, Architecte/Chef de projet.
2. **Registre signé** : ce document + ADR `docs/adr/0001-desktop-local-architecture.md` (à créer/signer) + compte rendu d'atelier horodaté. Chaque ligne porte : réponse retenue, décideur nommé, date, signature, défaut éventuellement appliqué.
3. **Avant tout développement** : les décisions P0-1 à P0-4 et P0-7 (demande de certificat) sont prises à J0/J0+1. Le Lot 0 (2–3 j) ne démarre qu'après G0 (registre signé + exports/staging disponibles).
4. **Changement ultérieur** : toute modification d'une réponse P0 passe par un avenant écrit (analyse d'impact `change-impact`, coût, calendrier), approuvé par le même décideur + Sponsor. Une réponse contraire sur P0-1/P0-2/P0-3 arrête l'engagement en cours et déclenche un re-chiffrage.
5. **Règle du défaut** : si le décideur ne répond pas à la date cible, le défaut listé s'applique automatiquement, est signé par le Sponsor dans le compte rendu, et est mentionné au contrat. Un défaut n'autorise jamais une pratique interdite (ex. compte partagé non attribuable pour un usage réglementé).
6. **Contingence** : la réserve 20 % (capacité 65–95 j-h) n'est consommée que par décision écrite du Sponsor + DSI à un gate (voir `docs/desktop/CONTINGENCY_AND_CERTIFICATE_PLAN.md`). Elle ne finance pas un changement de périmètre P0.

## Dates cibles

| Jalon | Date proposée | Contenu |
|---|---|---|
| J0 | **lundi 11 janvier 2027** | Atelier P0 2 h, signatures, démarrage effectif (après fêtes de fin d'année, hors fermeture) |
| J0+1 | mardi 12 janvier 2027 | P0-3, P0-4 ; inventaire données initial |
| J0+2 | mercredi 13 janvier 2027 | Dépôt dossier certificat Authenticode ; exports D1/D2 attendus |
| J0+5 | lundi 18 janvier 2027 | Go/No-Go données P0-5 ; P0-6, P0-8, P0-9 |
| Cible certificat | **mardi 26 janvier 2027** (J0+15 calendaires) | Certificat utilisable si validation rapide (≈10 jours ouvrés) |
| Limite certificat | **jeudi 18 février 2027** | Fin des 25 jours ouvrés après dépôt (13 janv. → 18 févr., en tenant compte du Presidents' Day US du 15 févr. 2027) ; au-delà, L6/pilote glissent jour pour jour |
| Premier build signé | dès que possible après L2 | Lancement du compteur SmartScreen ; tests VM D+1, D+7, D+14 |

**Vérification des fermetures** : entre le 13 janvier et le 18 février 2027, aucun jour férié français (prochain : lundi de Pâques 29 mars 2027). Le 15 février 2027 (Presidents' Day, férié US) est pris en compte dans la borne du 18 février. Éviter un J0 en décembre 2026/janvier 1–3 2027 : validation certificateur ralentie par les fêtes et fermetures. Si J0 est décalé, toutes les dates glissent du même nombre de jours ouvrés, sauf P0-7 à recalculer avec le certificateur.

---

## P0-1 — Multi-postes

| Champ | Contenu |
|---|---|
| **Identifiant** | P0-1 |
| **Question exacte** | H-MED Desktop V1 doit-il fonctionner sur plusieurs postes (même site ou multi-sites) avec écritures simultanées dès la V1, ou la V1 est-elle strictement mono-poste hors ligne, la synchronisation étant une phase 2 ? |
| **Pourquoi bloquante** | Le schéma actuel n'a ni UUID stables, ni versions/tombstones, ni identité d'appareil ; l'ancienne « sync » D1→D2 est une archive quotidienne non atomique. Un multi-postes en V1 exige outbox runtime + arbitre central + identités + tests concurrence : **+35–60 j** et un changement de périmètre/calendrier. Le logement « outbox » existe mais n'est pas activé. |
| **Décideur nommé** | Sponsor Direction industrielle : ______________________ ; DSI : ______________________ |
| **Date cible** | **J0 — 11 janvier 2027** (avant tout engagement) |
| **Recommandation** | V1 strictement mono-poste, sans synchronisation runtime ; outbox/arbitre central en phase 2. Si plusieurs postes sont nécessaires, proposer d'abord un serveur de site unique (hub-and-spoke, un seul écrivain) plutôt qu'un multi-maître. |
| **Défaut si pas de réponse** | V1 mono-poste ; aucune synchronisation runtime ; outbox cible non activée ; toute demande multi-postes ultérieure = avenant. |
| **Impact si réponse contraire** | **No-Go sur l'enveloppe 55–80 j-h** ; re-chiffrage : +35–60 j pour 3 familles d'entités sur un site, davantage en multi-site ; Q1 contraire déclenche la règle P0 (re-chiffrage avant engagement). |
| **Clause contractuelle proposée** | « La V1 livrée est strictement mono-poste et hors ligne. Toute fonctionnalité multi-postes, synchronisation multi-maîtres ou accès concurrent hors ligne constitue un changement de périmètre soumis à avenant écrit et re-chiffrage ; l'acceptation de la V1 n'implique aucune obligation de fourniture multi-postes. » |

## P0-2 — Définition « 100 % hors ligne » + IA

| Champ | Contenu |
|---|---|
| **Identifiant** | P0-2 |
| **Question exacte** | Que signifie exactement « 100 % hors ligne » pour le client : installation, exécution, mises à jour, licence et IA doivent-ils fonctionner sans Internet ? L'IA hors ligne (LLM local) est-elle exigée, ou l'IA cloud reste-t-elle optionnelle, désactivée par défaut ? |
| **Pourquoi bloquante** | L'IA locale est un changement majeur : modèle plusieurs Go, 8–16 Go de RAM/VRAM à qualifier, licence modèle, packaging, +20–40 j minimum hors matériel ; l'IA cloud implique consentement/DPA et clés DPAPI. Le code actuel est déjà sans IA externe (handler offline, chat neutralisé). |
| **Décideur nommé** | Sponsor Direction industrielle : ______________________ ; DSI : ______________________ ; DPO/Qualité si données hors site : ______________________ |
| **Date cible** | **J0 — 11 janvier 2027** |
| **Recommandation** | Cœur applicatif 100 % hors ligne dès le premier lancement (aucun DNS/CDN/réseau requis). IA **hors V1** : désactivée par défaut, message explicite ; IA cloud optionnelle plus tard via moteur réseau séparé, consentement écrit, aucune écriture automatique ; LLM local = lot séparé. Mises à jour manuelles signées, pas d'auto-update réseau en V1. |
| **Défaut si pas de réponse** | Application sans IA, `connect-src 'self'`, handler `POST /api/ai-suggestions` local déterministe (`offline:true`, `suggestions:[]`), chat hors ligne ; aucune télémétrie ; mises à jour manuelles signées. |
| **Impact si réponse contraire** | IA locale exigée en V1 : **No-Go sur l'enveloppe 55–80 j-h**, re-chiffrage +20–40 j minimum + matériel/licence/modèle, audit sécurité et validation métier ; Q2 contraire déclenche la règle P0. IA cloud autorisée : avenant DPA/consentement/clés DPAPI. |
| **Clause contractuelle proposée** | « La V1 est livrée sans fonction d'intelligence artificielle et sans dépendance réseau en fonctionnement nominal. Toute IA locale ou cloud, tout transfert de données vers un tiers ou toute mise à jour automatique fera l'objet d'un avenant écrit distinct précisant périmètre, sécurité, données et responsabilités. » |

## P0-3 — Périmètre réglementaire

| Champ | Contenu |
|---|---|
| **Identifiant** | P0-3 |
| **Question exacte** | H-MED Desktop est-il utilisé comme système d'enregistrement réglementé BPF cosmétique / Annexe 11 / 21 CFR Part 11, avec exigence de validation informatisée, identités nominatives, signatures électroniques et audit opposable, ou comme outil de pilotage non réglementé en V1 ? |
| **Pourquoi bloquante** | L'application n'a ni table `users`/`roles`, ni compte nominatif, ni signature électronique, ni ancrage externe WORM ; les triggers D2 n'empêchent pas un administrateur local de restaurer une sauvegarde ou modifier le fichier. Si H-MED est réglementé, l'auth et l'audit doivent être conçus autrement **avant** tout pilote sur production. |
| **Décideur nommé** | Responsable Qualité : ______________________ ; Direction : ______________________ (avec avis DPO/RSSI si applicable) |
| **Date cible** | **J0+1 — mardi 12 janvier 2027** (signature avant Lot 0/G0) |
| **Recommandation** | Option (a) : V1 non déclarée système réglementé, sans revendication GMP/Part 11, déployée sur base vierge/pilote non critique uniquement. Si Qualité confirme un usage réglementé, appliquer l'option (b) **avant tout pilote de production réglementée** ; l'option (c) est refusée pour un usage réglementé. |
| **Défaut si pas de réponse** | Option (a) : aucune revendication de conformité ; pilote limité à des données non réglementées ; mention explicite au contrat. Toute utilisation en production réglementée est subordonnée à l'option (b). |
| **Impact si réponse contraire** | Option (b) : **+15–30 j**, changement d'architecture auth/audit (identités nominatives, RBAC, signatures, journal append-only, archivage WORM/ancrage externe, procédures de validation) ; Q3 contraire déclenche la règle P0 (No-Go enveloppe 55–80 j-h et re-chiffrage). |
| **Clause contractuelle proposée** | « Sauf qualification écrite contraire du Responsable Qualité, H-MED V1 est un outil de pilotage de production non réglementé et ne constitue ni un enregistrement BPF/21 CFR Part 11 validé, ni une signature électronique, ni une preuve d'audit opposable. Toute utilisation réglementée nécessite l'option (b) et un lot de validation dédié avant mise en production. » |

## P0-4 — Poste Windows / identités

| Champ | Contenu |
|---|---|
| **Identifiant** | P0-4 |
| **Question exacte** | Le poste est-il mono-utilisateur Windows avec comptes nominatifs, ou partagé entre plusieurs opérateurs sur le même compte Windows ? Quelles versions/architectures Windows, droits (utilisateur standard/admin), RAM/disque, AppLocker/WDAC, antivirus, OneDrive ? |
| **Pourquoi bloquante** | Sur un compte Windows partagé, DPAPI/`safeStorage` et les ACL du profil n'isolent pas les opérateurs : il faut des comptes applicatifs nominatifs + verrouillage (+10–15 j). Les droits/admin, AppLocker et OneDrive conditionnent packaging, installation et stockage des données. |
| **Décideur nommé** | DSI/RSSI : ______________________ ; Responsable production : ______________________ |
| **Date cible** | **J0+1 — mardi 12 janvier 2027** |
| **Recommandation** | Windows 10/11 x64, utilisateur standard, **comptes Windows nominatifs** ; base dans `%LOCALAPPDATA%\H-MED\data`, jamais OneDrive. Si poste partagé : comptes applicatifs nominatifs PBKDF2, verrouillage auto 5–10 min, ré-authentification admin, audit `operator_id` ; base `%PROGRAMDATA%\H-MED` + ACL + BitLocker. |
| **Défaut si pas de réponse** | Windows 10/11 x64, installation par utilisateur, comptes Windows nominatifs recommandés ; si partage de compte Windows constaté, appliquer les comptes applicatifs nominatifs (+10–15 j) ; aucun support de base dans OneDrive. |
| **Impact si réponse contraire** | Poste partagé : +10–15 j (schéma users/rôles, UI login/verrouillage, tests d'attribution) ; si refus de comptes nominatifs sur usage réglementé : **No-Go pilote réglementé** ; architecture ARM/32 bits : hors périmètre V1, avenant. |
| **Clause contractuelle proposée** | « Le client fournit des postes Windows 10/11 x64 avec utilisateur standard et compte nominatif par opérateur, ou accepte par écrit le lot ‘comptes applicatifs nominatifs’ (+10–15 j). Le client s'engage à ne pas synchroniser le dossier de données H-MED via OneDrive ou un partage cloud. » |

## P0-5 — Données historiques

| Champ | Contenu |
|---|---|
| **Identifiant** | P0-5 |
| **Question exacte** | Où sont les exports complets D1/D2 et archives historiques, quel est le volume réel (lignes, Mo), la période couverte, les pièces jointes éventuelles et la qualité des données ? Qui les fournit et dans quel format ? |
| **Pourquoi bloquante** | Les D1/D2 actuelles ne contiennent pas l'historique complet et le backup legacy de 45 Ko (16 lignes `production_backup`, 1 justification, 1 snapshot) est un fixture incomplet absent du clone. Sans données, impossible de dimensionner l'ETL, de garantir la restauration ou de promettre un cutover. |
| **Décideur nommé** | Data owner/Responsable production : ______________________ ; DSI : ______________________ ; Responsable Qualité : ______________________ |
| **Date cible** | **Inventaire J0+1 (12 janv.), exports J0+2 (13 janv.), Go/No-Go J0+5 (18 janv. 2027)** |
| **Recommandation** | Inventaire read-only signé (comptages par table, min/max dates, volumes, SHA-256), exports gelés, dry-run d'import staging, rapprochement compteurs/sommes/intégrité. Importer l'historique seulement après validation contradictoire. |
| **Défaut si pas de réponse** | **Pas de cutover ni de promesse de restauration historique** : pilote V1 sur base vierge uniquement, import/ETL en lot séparé non chiffré. Le backup 45 Ko n'est jamais utilisé comme référence de volume. |
| **Impact si réponse contraire** | Données disponibles <100 Mo/<100 k lignes : 2–4 j ; 100 Mo–1 Go/3–10 ans : 5–10 j ; >1 Go, >10 ans ou pièces jointes : lot dédié hors 55–80 j. Données tardives : L3 décalé d'autant. |
| **Clause contractuelle proposée** | « Le client fournit à J0+2 un export complet, cohérent et horodaté des données D1/D2 et archives, avec volume et format. À défaut, la V1 est livrée sur base vierge sans engagement de reprise d'historique ; tout ETL/historique fera l'objet d'un avenant chiffré après inventaire. » |

## P0-6 — Chiffrement au repos, RPO/RTO, sauvegardes

| Champ | Contenu |
|---|---|
| **Identifiant** | P0-6 |
| **Question exacte** | Le chiffrement au repos par BitLocker/EFS du disque suffit-il, ou un chiffrement applicatif SQLCipher est-il exigé ? Quels sont les RPO/RTO, la fréquence et le support des sauvegardes (disque local, externe, NAS, serveur site) ? |
| **Pourquoi bloquante** | SQLite/`better-sqlite3` n'est pas chiffré par défaut ; SQLCipher impose un build natif et une gestion de clé (+coût, complexité, risques de restauration). RPO/RTO et support déterminent la stratégie de backup/restauration testée. |
| **Décideur nommé** | Direction : ______________________ ; Responsable Qualité : ______________________ ; DSI/RSSI : ______________________ |
| **Date cible** | **J0+5 — lundi 18 janvier 2027** |
| **Recommandation** | BitLocker/EFS obligatoire sur tous les postes ; SQLite dans `%LOCALAPPDATA%\H-MED\data` (ou `%PROGRAMDATA%` si poste partagé), jamais OneDrive. SQLCipher hors V1 sauf exigence écrite. Sauvegarde quotidienne automatique 30 jours + hebdomadaire 12 semaines, copie secondaire sur disque externe/NAS chiffré. |
| **Défaut si pas de réponse** | Défaut provisoire : BitLocker obligatoire, SQLCipher non retenu en V1, sauvegarde quotidienne 30 j + hebdo 12 sem., RPO 24 h/RTO 4 h, restauration testée avant pilote. |
| **Impact si réponse contraire** | SQLCipher exigé : avenant chiffré (build natif, dérivation/gestion de clé, tests récupération) et risque de sortie d'enveloppe ; RPO <1 h ou zéro perte : réplication/serveur local ou backup plus fréquent à chiffrer. |
| **Clause contractuelle proposée** | « La protection au repos repose sur BitLocker/EFS du poste, H-MED n'étant pas un coffre-fort cryptographique applicatif en V1. Le client définit RPO/RTO et fournit un support de sauvegarde secondaire ; la restauration est testée et documentée avant mise en production. » |

## P0-7 — Certificat Authenticode et signature

| Champ | Contenu |
|---|---|
| **Identifiant** | P0-7 |
| **Question exacte** | Quelle entité légale porte le certificat, OV ou EV, quel budget, quel mode de signature (HSM/token ou signature cloud), et le dossier peut-il être déposé à J0+2 (13 janvier 2027) ? |
| **Pourquoi bloquante** | Le certificat Authenticode est un chemin critique calendaire exogène : validation 5–25 jours ouvrés, inscription/onboarding HSM + jours, budget annuel et identité juridique à fournir. Sans certificat, pas de pilote signé ni de test SmartScreen. |
| **Décideur nommé** | Direction : ______________________ ; DSI : ______________________ ; Achats : ______________________ ; Juridique : ______________________ |
| **Date cible** | **Décision à J0 (11 janv. 2027), dossier déposé à J0+2 (13 janv. 2027)** |
| **Recommandation** | OV ou EV auprès d'une autorité reconnue (DigiCert, Sectigo, GlobalSign) ou Azure Artifact Signing (Trusted Signing) si l'entité est éligible (service limité aux organisations US/Canada avec ≥3 ans d'historique vérifiable selon les sources Microsoft, à vérifier au portail). Dépôt immédiat, clé privée en HSM/token/cloud signing, MFA, horodatage RFC 3161, signature de l'exe, des binaires natifs, de l'installateur, du désinstalleur et du manifeste de mise à jour. |
| **Défaut si pas de réponse** | Aucun pilote signé sans certificat ; développement interne autorisé avec binaire non signé uniquement. Si le certificat n'est pas utilisable à la limite du **18 février 2027**, le pilote signé est reporté jour pour jour (No-Go pilote). |
| **Impact si réponse contraire / coût** | Fourchettes publiques relevées le 2026-12-23 (USD HT, hors taxes/onboarding/token) : DigiCert OV à partir de **44 $/mois soit 696 $/an**, EV à partir de **62 $/mois soit 972 $/an** ; Sectigo OV **715 $/an**, EV **829 $/an** (remises multi-années) ; GlobalSign OV à partir de **529 $/an**, EV à partir de **669 $/an** ; Azure Artifact Signing Basic **9,99 $/mois** (5 000 signatures incluses) ou Premium **99,99 $/mois**, sous réserve d'éligibilité. Enveloppe indicative annuelle : **~530 à ~970 $ HT** selon OV/EV et autorité, hors onboarding. |
| **Clause contractuelle proposée** | « Le client fournit l'identité légale, les justificatifs et le budget du certificat de signature de code et désigne le détenteur de la clé/HSM. Le calendrier de mise en pilote signé est conditionné à l'obtention du certificat ; aucun engagement de zéro avertissement SmartScreen n'est donné avant construction de la réputation. » |

## P0-8 — Budget refactor frontend

| Champ | Contenu |
|---|---|
| **Identifiant** | P0-8 |
| **Question exacte** | Le client accepte-t-il un budget séparé pour R2 (inventaire/migration `localStorage`/`IndexedDB`/état métier, 10–15 j) et R3 (CSP `unsafe-inline`, `innerHTML`, monolithes `app.js`/`dashboard.js`, 12–20 j), hors enveloppe 55–80 j-h de la V1 ? |
| **Pourquoi bloquante** | 354 références `localStorage`, 41 `sessionStorage`, ≈20 `IndexedDB`, 77 `innerHTML`, `'unsafe-inline'` et deux monolithes non couverts restent des risques de sécurité et de perte d'état. Le refactor n'est pas nécessaire pour livrer le socle local, mais conditionne la dette et la sécurité du renderer. |
| **Décideur nommé** | Sponsor Direction industrielle : ______________________ ; DSI : ______________________ |
| **Date cible** | **J0+5 — lundi 18 janvier 2027** |
| **Recommandation** | Voter R2–R3 comme lot séparé (22–35 j-h hors R1 déjà dans L2, ou 25–40 j R1 inclus), planifié après le pilote V1 ou en parallèle si capacité disponible. R2 est bloquant si l'inventaire révèle des données métier non persistées côté serveur (15–25 j). |
| **Défaut si pas de réponse** | R1 (`eval`/`unsafe-eval`) reste inclus dans L2 ; R2–R3 différés, risques XSS/état navigateur actés par écrit ; aucune migration de stockage silencieuse. |
| **Impact si réponse contraire** | Refus du budget : dette documentée acceptée par le Sponsor, risque de sécurité résiduel ; demande de refactor avant pilote : recalcul du chemin critique (+22–35 j ou parallélisation). |
| **Clause contractuelle proposée** | « La V1 conserve l'interface et le stockage navigateur existants sans refonte des monolithes. Le lot de remédiation frontend R2–R3 (22–35 j-h) est hors enveloppe V1 et fait l'objet d'un devis séparé ; les risques résiduels CSP/innerHTML sont acceptés par écrit à défaut de budget. » |

## P0-9 — Capacités, performances et calendrier

| Champ | Contenu |
|---|---|
| **Identifiant** | P0-9 |
| **Question exacte** | Quels sont les volumes attendus (lignes/jour, taille base, historique), les cibles de latence/démarrage/RAM/disque, le nombre d'utilisateurs simultanés, la date d'échéance, le périmètre du pilote (poste, durée) et la fenêtre de rollback acceptée ? |
| **Pourquoi bloquante** | Les seuils G4/G5/G6 (GET p95 ≤100 ms à 30 req/s, POST ≤150 ms, rafale 50 req/s GET p95 ≤250 ms, main p95 ≤20 ms, RSS main ≤150 Mo, moteur ≤300 Mo) et le dimensionnement des tests 10k/100k/500k lignes en dépendent. Le pilote et le rollback doivent être planifiés avec le métier. |
| **Décideur nommé** | DSI : ______________________ ; Responsable production : ______________________ ; QA : ______________________ ; Sponsor : ______________________ |
| **Date cible** | **J0+5 — lundi 18 janvier 2027** |
| **Recommandation** | Valider les cibles du runbook L1 ; pilote sur 1 poste pendant 5 jours ouvrés sans incident P1, puis généralisation progressive ; rollback = retour à l'installateur précédent signé + restauration sauvegarde vérifiée, données conservées. |
| **Défaut si pas de réponse** | Cibles provisoires du runbook : GET p95 ≤100 ms, POST ≤150 ms, démarrage <3 s, main ≤150 Mo, local ≤300 Mo, soak 8 h ; pilote 5 jours sur un poste ; rollback par sauvegarde/version précédente. |
| **Impact si réponse contraire** | Volumes >500 k lignes ou >1 Go : benchmark/optimisation dédiés (+3–8 j) ; contrainte RAM <300 Mo ou démarrage <1 s : revoir périmètre Electron (hors enveloppe) ; échéance plus courte : arbitrage sponsor sur périmètre/budget. |
| **Clause contractuelle proposée** | « Les performances sont appréciées sur la base des benchmarks du runbook L1 exécutés sur le poste de référence du client. Le pilote se déroule sur un poste pendant cinq jours ouvrés ; toute généralisation anticipée ou contrainte de performance hors cibles fait l'objet d'un avenant. » |

---

## Feuille de signature

| Rôle | Nom | P0-1 | P0-2 | P0-3 | P0-4 | P0-5 | P0-6 | P0-7 | P0-8 | P0-9 | Date | Signature |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Sponsor Direction industrielle | | | | | | | | | | | | |
| DSI/RSSI | | | | | | | | | | | | |
| Responsable Qualité | | | | | | | | | | | | |
| Responsable production / Data owner | | | | | | | | | | | | |
| Achats / Juridique | | | | | | | | | | | | |
| Architecte / Chef de projet | | | | | | | | | | | | |

## Sources tarifaires (consultées le 2026-12-23)

- DigiCert — Code Signing Certificates : https://www.digicert.com/signing/code-signing-certificates (OV à partir de 44 $/mois, 696 $/an ; EV à partir de 62 $/mois, 972 $/an ; abonnements 12 mois auto-renouvelables, prix susceptibles d'évoluer).
- Sectigo — Code Signing : https://www.sectigo.com/ssl-certificates-tls/code-signing (OV 715 $/an ; EV 829 $/an ; remises multi-années indicatives).
- GlobalSign — Code Signing Certificates : https://www.globalsign.com/en/code-signing-certificate (OV à partir de 529 $/an ; EV à partir de 669 $/an selon tarification publique consultée ; validité 1 an/366 jours depuis le 26 décembre 2025).
- Microsoft Azure Artifact Signing (formerly Trusted Signing) : https://azure.microsoft.com/en-us/products/artifact-signing (Basic 9,99 $/mois jusqu'à 5 000 signatures, Premium 99,99 $/mois jusqu'à 100 000 signatures, 0,005 $/signature supplémentaire). Éligibilité : organisations US/Canada avec historique vérifiable de 3 ans selon les réponses Microsoft Q&A (à vérifier au portail avant de retenir cette option).