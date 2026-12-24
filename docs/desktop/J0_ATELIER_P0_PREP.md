# Atelier J0 — préparation P0 (résumé décideurs, ordre du jour, dates clés)

**Document de travail — 24 décembre 2026**  
Source de vérité : `docs/desktop/P0_DECISION_REGISTER.md` (version 1.0, statut ouvert). Ce document est une synthèse de préparation destinée à être envoyée aux décideurs **avant l’atelier J0 du lundi 11 janvier 2027** ; en cas de divergence, le registre P0 signé fait foi.

**Rappel** : aucune décision P0 n’est signée à ce jour (feuille de signature vide, décideurs non nommés). Toute réponse contraire sur **P0-1, P0-2 ou P0-3** déclenche un No-Go sur l’enveloppe 55–80 j-h et un re-chiffrage avant tout engagement. Les autres réponses contraires déclenchent un avenant de périmètre/calendrier/budget. Chaque défaut éventuellement appliqué doit être nommé, daté et signé.

## 1. Résumé décideurs — les 9 questions P0

> Les questions, défauts et impacts ci-dessous reprennent le contenu du registre P0. Les champs « décideur nommé » sont à compléter en séance (les lignes du registre sont vierges).

### P0-1 — Multi-postes
- **Question exacte** : « H-MED Desktop V1 doit-il fonctionner sur plusieurs postes (même site ou multi-sites) avec écritures simultanées dès la V1, ou la V1 est-elle strictement mono-poste hors ligne, la synchronisation étant une phase 2 ? »
- **Décideur nommé** : Sponsor Direction industrielle ________________ ; DSI ________________.
- **Date cible** : **J0 — 11 janvier 2027** (avant tout engagement).
- **Défaut si pas de réponse** : V1 mono-poste ; aucune synchronisation runtime ; outbox cible non activée ; toute demande multi-postes ultérieure = avenant.
- **Impact si réponse contraire** : **No-Go sur l’enveloppe 55–80 j-h** ; re-chiffrage : +35–60 j pour 3 familles d’entités sur un site, davantage en multi-site ; déclenche la règle P0 (re-chiffrage avant engagement).

### P0-2 — Définition « 100 % hors ligne » + IA
- **Question exacte** : « Que signifie exactement "100 % hors ligne" pour le client : installation, exécution, mises à jour, licence et IA doivent-ils fonctionner sans Internet ? L'IA hors ligne (LLM local) est-elle exigée, ou l'IA cloud reste-t-elle optionnelle, désactivée par défaut ? »
- **Décideur nommé** : Sponsor Direction industrielle ________________ ; DSI ________________ ; DPO/Qualité si données hors site ________________.
- **Date cible** : **J0 — 11 janvier 2027**.
- **Défaut si pas de réponse** : application sans IA, `connect-src 'self'`, handler `POST /api/ai-suggestions` local déterministe (`offline:true`, `suggestions:[]`), chat hors ligne ; aucune télémétrie ; mises à jour manuelles signées.
- **Impact si réponse contraire** : IA locale exigée en V1 : **No-Go sur l’enveloppe 55–80 j-h**, re-chiffrage +20–40 j minimum + matériel/licence/modèle, audit sécurité et validation métier ; IA cloud autorisée : avenant DPA/consentement/clés DPAPI.

### P0-3 — Périmètre réglementaire
- **Question exacte** : « H-MED Desktop est-il utilisé comme système d'enregistrement réglementé BPF cosmétique / Annexe 11 / 21 CFR Part 11, avec exigence de validation informatisée, identités nominatives, signatures électroniques et audit opposable, ou comme outil de pilotage non réglementé en V1 ? »
- **Décideur nommé** : Responsable Qualité ________________ ; Direction ________________ (avec avis DPO/RSSI si applicable).
- **Date cible** : **J0+1 — mardi 12 janvier 2027** (signature avant Lot 0/G0).
- **Défaut si pas de réponse** : option (a) aucune revendication de conformité ; pilote limité à des données non réglementées ; mention explicite au contrat ; toute utilisation en production réglementée subordonnée à l’option (b).
- **Impact si réponse contraire** : option (b) : **+15–30 j**, changement d’architecture auth/audit (identités nominatives, RBAC, signatures, journal append-only, archivage WORM/ancrage externe, procédures de validation) ; **No-Go enveloppe 55–80 j-h et re-chiffrage**.

### P0-4 — Poste Windows / identités
- **Question exacte** : « Le poste est-il mono-utilisateur Windows avec comptes nominatifs, ou partagé entre plusieurs opérateurs sur le même compte Windows ? Quelles versions/architectures Windows, droits (utilisateur standard/admin), RAM/disque, AppLocker/WDAC, antivirus, OneDrive ? »
- **Décideur nommé** : DSI/RSSI ________________ ; Responsable production ________________.
- **Date cible** : **J0+1 — mardi 12 janvier 2027**.
- **Défaut si pas de réponse** : Windows 10/11 x64, installation par utilisateur, comptes Windows nominatifs recommandés ; si partage de compte Windows constaté, appliquer les comptes applicatifs nominatifs (+10–15 j) ; aucun support de base dans OneDrive.
- **Impact si réponse contraire** : poste partagé : +10–15 j (schéma users/rôles, UI login/verrouillage, tests d’attribution) ; si refus de comptes nominatifs sur usage réglementé : **No-Go pilote réglementé** ; architecture ARM/32 bits : hors périmètre V1, avenant.

### P0-5 — Données historiques
- **Question exacte** : « Où sont les exports complets D1/D2 et archives historiques, quel est le volume réel (lignes, Mo), la période couverte, les pièces jointes éventuelles et la qualité des données ? Qui les fournit et dans quel format ? »
- **Décideur nommé** : Data owner/Responsable production ________________ ; DSI ________________ ; Responsable Qualité ________________.
- **Date cible** : **Inventaire J0+1 (12 janv.), exports J0+2 (13 janv.), Go/No-Go J0+5 (lundi 18 janvier 2027)**.
- **Défaut si pas de réponse** : **pas de cutover ni de promesse de restauration historique** : pilote V1 sur base vierge uniquement, import/ETL en lot séparé non chiffré ; le backup 45 Ko n’est jamais utilisé comme référence de volume.
- **Impact si réponse contraire** : données <100 Mo/<100 k lignes : 2–4 j ; 100 Mo–1 Go/3–10 ans : 5–10 j ; >1 Go, >10 ans ou pièces jointes : lot dédié hors 55–80 j ; données tardives : L3 décalé d’autant.

### P0-6 — Chiffrement au repos, RPO/RTO, sauvegardes
- **Question exacte** : « Le chiffrement au repos par BitLocker/EFS du disque suffit-il, ou un chiffrement applicatif SQLCipher est-il exigé ? Quels sont les RPO/RTO, la fréquence et le support des sauvegardes (disque local, externe, NAS, serveur site) ? »
- **Décideur nommé** : Direction ________________ ; Responsable Qualité ________________ ; DSI/RSSI ________________.
- **Date cible** : **J0+5 — lundi 18 janvier 2027**.
- **Défaut si pas de réponse** : BitLocker obligatoire, SQLCipher non retenu en V1, sauvegarde quotidienne 30 j + hebdomadaire 12 semaines, RPO 24 h/RTO 4 h, restauration testée avant pilote.
- **Impact si réponse contraire** : SQLCipher exigé : avenant chiffré (build natif, dérivation/gestion de clé, tests récupération) et risque de sortie d’enveloppe ; RPO <1 h ou zéro perte : réplication/serveur local ou backup plus fréquent à chiffrer.

### P0-7 — Certificat Authenticode et signature
- **Question exacte** : « Quelle entité légale porte le certificat, OV ou EV, quel budget, quel mode de signature (HSM/token ou signature cloud), et le dossier peut-il être déposé à J0+2 (13 janvier 2027) ? »
- **Décideur nommé** : Direction ________________ ; DSI ________________ ; Achats ________________ ; Juridique ________________.
- **Date cible** : **Décision à J0 (11 janvier 2027), dossier déposé à J0+2 (13 janvier 2027)**.
- **Défaut si pas de réponse** : aucun pilote signé sans certificat ; développement interne autorisé avec binaire non signé uniquement ; si le certificat n’est pas utilisable à la limite du **18 février 2027**, le pilote signé est reporté jour pour jour (No-Go pilote).
- **Impact si réponse contraire** : *non renseigné dans le registre P0 v1.0* ; conséquence opérationnelle du défaut : report du pilote signé au-delà du 18 février 2027 ; voir `docs/desktop/CERTIFICAT_AUTHENTICODE_PREPARATION.md`.

### P0-8 — Budget refactor frontend
- **Question exacte** : « Le client accepte-t-il un budget séparé pour R2 (inventaire/migration `localStorage`/`IndexedDB`/état métier, 10–15 j) et R3 (CSP `unsafe-inline`, `innerHTML`, monolithes `app.js`/`dashboard.js`, 12–20 j), hors enveloppe 55–80 j-h de la V1 ? »
- **Décideur nommé** : Sponsor Direction industrielle ________________ ; DSI ________________.
- **Date cible** : **J0+5 — lundi 18 janvier 2027**.
- **Défaut si pas de réponse** : R1 (`eval`/`unsafe-eval`) reste inclus dans L2 ; R2–R3 différés, risques XSS/état navigateur actés par écrit ; aucune migration de stockage silencieuse.
- **Impact si réponse contraire** : refus du budget : dette documentée acceptée par le Sponsor, risque de sécurité résiduel ; demande de refactor avant pilote : recalcul du chemin critique (+22–35 j ou parallélisation).

### P0-9 — Capacités, performances et calendrier
- **Question exacte** : « Quels sont les volumes attendus (lignes/jour, taille base, historique), les cibles de latence/démarrage/RAM/disque, le nombre d'utilisateurs simultanés, la date d'échéance, le périmètre du pilote (poste, durée) et la fenêtre de rollback acceptée ? »
- **Décideur nommé** : DSI ________________ ; Responsable production ________________ ; QA ________________ ; Sponsor ________________.
- **Date cible** : **J0+5 — lundi 18 janvier 2027**.
- **Défaut si pas de réponse** : cibles provisoires du runbook : GET p95 ≤100 ms, POST ≤150 ms, démarrage <3 s, main ≤150 Mo, local ≤300 Mo, soak 8 h ; pilote 5 jours sur un poste ; rollback par sauvegarde/version précédente.
- **Impact si réponse contraire** : volumes >500 k lignes ou >1 Go : benchmark/optimisation dédiés (+3–8 j) ; RAM <300 Mo ou démarrage <1 s : revoir périmètre Electron (hors enveloppe) ; échéance plus courte : arbitrage sponsor périmètre/budget.

## 2. Ordre du jour proposé — atelier de 2 h (J0, lundi 11 janvier 2027)

**Participants attendus** : Sponsor Direction industrielle, DSI/RSSI, Responsable Qualité, Responsable production/Data owner, Achats, Juridique (P0-7), Architecte/Chef de projet.  
**Animation** : Architecte/Chef de projet ; **secrétariat/signature** : Sponsor + DSI.  
**Règle** : 10 min par question (présentation 2 min, débat 5 min, réponse/décideur/date 3 min), 20 min de synthèse et signature ; les questions non tranchées sont inscrites avec leur défaut et la date de revue.

| Horaire | Durée | Sujet | Objectif / décision attendue | Documents à lire avant |
|---|---:|---|---|---|
| 00:00–00:05 | 5 min | Ouverture, règles P0, rappel des jalons | Rappel règle des défauts/avenants, quorum, qui signe | Registre P0 §Mécanisme et §Dates ; éventuel ADR |
| 00:05–00:15 | 10 min | **P0-1 Multi-postes** | Trancher mono-poste vs multi-postes + simultané ; nommer décideur, date, signature | Registre P0-1 ; note d’architecture Desktop (Electron/Hono/SQLite local) |
| 00:15–00:25 | 10 min | **P0-2 Hors ligne + IA** | Définir « 100 % hors ligne » (installation, exécution, mises à jour, licence, IA) et statut de l’IA | Registre P0-2 ; politique CSP/réseau ; note IA locale/cloud |
| 00:25–00:35 | 10 min | **P0-3 Périmètre réglementaire** | Qualifier l’usage (BPF/Annexe 11/21 CFR Part 11 ou outil non réglementé) ; décision Qualité/Direction | Registre P0-3 ; analyse d’impact conformité ; politique Qualité |
| 00:35–00:45 | 10 min | **P0-4 Poste Windows / identités** | Valider mono-utilisateur vs poste partagé, comptes nominatifs, OS, droits, antivirus/AppLocker, OneDrive | Registre P0-4 ; inventaire poste-type ; politique DSI/RSSI |
| 00:45–00:55 | 10 min | **P0-7 Certificat Authenticode** | Décider entité légale, OV/EV, budget, mode de clé (HSM/token/cloud), GO dépôt dossier **J0+2** | `CERTIFICAT_AUTHENTICODE_PREPARATION.md` ; registre P0-7 ; `CONTINGENCY_AND_CERTIFICATE_PLAN.md` ; sources tarifaires |
| 00:55–01:05 | 10 min | **P0-5 Données historiques** | Désigner Data owner/Qualité/DSI, confirmer disponibilité exports/inventaire pour **J0+1/J0+2**, format et périmètre | `D1_D2_REPRISE_DONNEES_PREPARATION.md` ; registre P0-5 ; inventaire D1/D2 |
| 01:05–01:15 | 10 min | **P0-6 Chiffrement, RPO/RTO, sauvegardes** | BitLocker/EFS vs SQLCipher, RPO/RTO, fréquence/support de sauvegarde | Registre P0-6 ; politique sauvegarde/continuité ; contraintes BitLocker |
| 01:15–01:25 | 10 min | **P0-8 Budget refactor frontend** | Accepter/différer R2 et R3 (budget séparé hors 55–80 j-h), acter les risques | Registre P0-8 ; inventaire dette frontend/R2-R3 ; chiffrage |
| 01:25–01:35 | 10 min | **P0-9 Capacités, performances, calendrier** | Valider volumes, cibles latence/RAM, durée pilote (5 j/1 poste), fenêtre de rollback | Registre P0-9 ; runbook L1 §9 ; résultats G1/soak/benchmarks disponibles |
| 01:35–01:55 | 20 min | Synthèse, signatures, défauts éventuels, ADR | Lire chaque réponse, nommer les décideurs, signer le registre + l’ADR `0001-desktop-local-architecture.md` ; lister les avenants | Registre P0 feuille de signature ; trame ADR ; compte rendu |
| 01:55–02:00 | 5 min | Clôture et engagements J0+1/J0+2/J0+5 | Rappeler actions : P0-3/P0-4 J0+1 ; certificat + exports J0+2 ; Go/No-Go J0+5 | Plan d’actions J0 |

**Documents à lire avant l’atelier (tous)** : `docs/desktop/P0_DECISION_REGISTER.md`, `docs/desktop/CERTIFICAT_AUTHENTICODE_PREPARATION.md`, `docs/desktop/D1_D2_REPRISE_DONNEES_PREPARATION.md`, `docs/desktop/VM_VIERGE_RECETTE_ET_CREATION.md`, `docs/desktop/SPIKE_L1_RUNBOOK.md` (§8–§9), `docs/desktop/PORT_STABLE.md`, `docs/desktop/CONTINGENCY_AND_CERTIFICATE_PLAN.md`.

**Décisions attendues à la sortie de l’atelier** : P0-1, P0-2, P0-7 tranchées et signées à J0 ; calendrier/porteur de P0-3 et P0-4 pour J0+1 ; P0-5, P0-6, P0-8, P0-9 planifiées pour J0+5 (ou défauts signés) ; feuille de signature renseignée ; ADR desktop signé ; nom du responsable de la collecte des exports D1/D2.

## 3. Dates clés

| Jalon | Date | Contenu |
|---|---|---|
| **J0** | **lundi 11 janvier 2027** | Atelier P0 de 2 h, signatures, démarrage effectif |
| **J0+1** | mardi 12 janvier 2027 | P0-3, P0-4 ; inventaire données initial |
| **J0+2** | **mercredi 13 janvier 2027** | **Dépôt dossier certificat Authenticode** ; **exports D1/D2 attendus** |
| **J0+5** | **lundi 18 janvier 2027** | **Go/No-Go données P0-5** ; P0-6, P0-8, P0-9 |
| **Cible certificat** | **mardi 26 janvier 2027** | Certificat utilisable si validation rapide (≈10 jours ouvrés) |
| **Limite certificat** | **jeudi 18 février 2027** | Fin des 25 jours ouvrés après dépôt (13 janv. → 18 févr., Presidents’ Day US 15 févr. pris en compte) ; au-delà, L6/pilote signé glissent jour pour jour |
| Premier build signé | dès que possible après L2 | Lancement du compteur SmartScreen ; tests VM D+1, D+7, D+14 |

*Fermetures* : aucun jour férié français entre le 13 janvier et le 18 février 2027 (prochain : lundi de Pâques 29 mars 2027). Éviter un J0 début janvier ; si J0 est décalé, toutes les dates glissent du même nombre de jours ouvrés, sauf P0-7 à recalculer avec le certificateur.
