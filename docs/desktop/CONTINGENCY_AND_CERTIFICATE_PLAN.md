# Réserve de contingence 20 % et plan certificat Authenticode

## 1. Ventilation de la réserve 20 % (capacité 65–95 j-h)

Enveloppe de référence V1 : **55–80 j-h**. Réserve : **+20 % = 11–16 j-h** (capacité totale budgétée 66–96 j-h, arrondie à 65–95 j-h ; le centre de la fourchette est 17,5 j-h, la borne basse 65 j-h correspond à 55+10, la borne haute 95 j-h à 80+15). La réserve est **une capacité, pas un droit à consommer** : chaque tirage est un acte de gestion inscrit au registre de contingence.

| Lot | Réserve allouée | Motifs typiques | Gate de consommation |
|---|---:|---|---|
| L1 — Socle Electron / port stable / garde loopback / S1–S9 | 2–3 j-h | rebuild natif better-sqlite3, protocole/cookie loopback, tests de charge, correction de port stable | G1 |
| L2 — Auth locale, assistant premier lancement, secrets DPAPI, CSP/eval | 2–3 j-h | parcours setup admin, politique mot de passe, tests de session/redémarrage, régression CSP | G2 |
| L3 — Migration D1/D2, imports, données historiques | 3–4 j-h | qualité des données, normalisation d'heures, doublons legacy, volume >100 Mo, reprise d'import | G3 |
| L4 — Moteur local autonome, scheduler, sauvegardes, réseau séparé | 1–2 j-h | planification locale, crash/restauration, instrumentation event-loop, soak | G4 |
| L5 — Tests complets, E2E, recette hors ligne | 2–3 j-h | instabilité E2E/Electron, régressions frontend ciblées, données de test, VM | G5 |
| L6 — Packaging NSIS, signature, SmartScreen, pilote | 1 j-h | emballage `asarUnpack`, rebuild ABI, corrections d'installateur (le délai certificateur est calendaire, hors jours-homme) | G6 |
| **Total** | **11–16 j-h** | | |

**Règles d'autorisation** :
- Tout tirage est proposé par le Chef de projet/Architecte avec cause, jours consommés, jours restants, impact calendaire ; il est **autorisé par le Sponsor Direction industrielle + DSI** (ou suppléant nommé) et inscrit dans le registre de contingence (date, gate, montant, signature).
- Consommation **par gate** : un tirage ne peut excéder l'allocation du lot courant ; le reliquat d'un lot passe au gate suivant après accord écrit. Aucun tirage par anticipation.
- **Seuils d'alerte** : si >50 % de la réserve est consommée avant G3, ou si la réserve est épuisée avant G5 → **No-Go** et re-chiffrage avant poursuite.
- La réserve ne finance **jamais** un changement de périmètre P0 (IA locale, multi-postes V1, conformité réglementée, SQLCipher, refactor R2–R3) : ces ajouts suivent la règle P0/avenant.
- Les jours-homme ne couvrent pas les **délais calendaires** (validation certificat 5–25 jours ouvrés, réputation SmartScreen, AppLocker) qui pèsent sur le chemin critique L6/pilote.

## 2. Certificat Authenticode — fourchettes réelles et stratégie

Prix publics relevés le **2026-12-23** (USD HT, hors taxes, frais d'onboarding/expédition de token, remises volumineuses éventuelles) ; les prix évoluent, demander un devis ferme à l'achat :

| Fournisseur | OV | EV | Notes |
|---|---:|---:|---|
| **DigiCert** | À partir de **44 $/mois = 696 $/an** | À partir de **62 $/mois = 972 $/an** | Abonnements 12 mois auto-renouvelables ; stockage cloud HSM, token fourni ou HSM/token qualifié au choix ; source officielle DigiCert |
| **Sectigo** | **715 $/an** | **829 $/an** | Remises multi-années indicatives (jusqu'à ~39 %/37 %), token fourni ; source Sectigo |
| **GlobalSign** | À partir de **529 $/an** | À partir de **669 $/an** | Certificats limités à 1 an (366 jours) depuis le 26 décembre 2025 ; token ou HSM ; source GlobalSign |
| **Azure Artifact Signing (ex-Trusted Signing)** | **9,99 $/mois (~120 $/an)** Basic : 5 000 signatures incluses | **99,99 $/mois** Premium : 100 000 signatures | 0,005 $/signature au-delà. **Éligibilité restreinte** : organisations US/Canada avec historique vérifiable ≥3 ans selon les réponses Microsoft Q&A (à confirmer au portail ; probablement non éligible pour une entité française) |

**Budget recommandé pour H-MED** : prévoir une enveloppe annuelle de **~530 à ~970 $ HT** (OV/EV) selon l'autorité retenue, hors onboarding/HSM et hors éventuels frais bancaires. Pour une entité française, Azure Artifact Signing n'est retenu que si l'éligibilité est confirmée par Microsoft ; sinon retenir OV/EV DigiCert, Sectigo ou GlobalSign avec signature cloud/HSM (clé privée jamais dans Git ni dans l'exe).

**Sources** :
- DigiCert — https://www.digicert.com/signing/code-signing-certificates (consulté le 2026-12-23)
- Sectigo — https://www.sectigo.com/ssl-certificates-tls/code-signing (consulté le 2026-12-23)
- GlobalSign — https://www.globalsign.com/en/code-signing-certificate (consulté le 2026-12-23)
- Microsoft Azure Artifact Signing — https://azure.microsoft.com/en-us/products/artifact-signing (consulté le 2026-12-23)
- Microsoft Q&A éligibilité Trusted Signing — https://learn.microsoft.com/en-in/answers/questions/2263177/azure-trusted-signing-cant-create-an-individual-id (source secondaire, à confirmer au portail)

## 3. Calendrier réel et J0

- **J0 proposé : lundi 11 janvier 2027** (démarrage effectif après les fêtes ; éviter le 24 décembre 2026–1er janvier 2027 où les validations CA et les équipes client sont ralenties/fermées).
- **Dépôt du dossier : J0+2 = mercredi 13 janvier 2027** (identité légale, justificatifs, choix OV/EV, mode de clé, paiement).
- **Validation certificateur : 5 à 25 jours ouvrés** à compter du dépôt → au plus tôt **mercredi 20 janvier 2027**, au plus tard **jeudi 18 février 2027** (25 jours ouvrés ; le Presidents' Day US du lundi 15 février 2027 est pris en compte).
- **Cible interne : mardi 26 janvier 2027** (J0+15 calendaires, ~10 jours ouvrés après dépôt). **Limite : jeudi 18 février 2027.** Au-delà, L6 et le pilote signé glissent jour pour jour ; aucun pilote signé sans certificat.
- **Jours fériés français** entre le 13 janvier et le 18 février 2027 : aucun (prochain : lundi de Pâques 29 mars 2027). Éviter toute fermeture annuelle de l'entité légale ou du certificateur pendant la validation (prévenir le certificateur en cas de congés).
- **SmartScreen** : dès qu'un installateur pré-série est produisible (idéalement après L2), le signer et le tester sur VM Windows non développeuse à **D+1, D+7, D+14** (le délai de réputation est calendaire, en parallèle de L5). Un avertissement persistant à D+14 est arbitré par le Sponsor (attendre ou accepter formellement la procédure « Plus d'informations → Exécuter quand même ») ; aucun contournement silencieux.
- **AppLocker/WDAC** : déposer la demande d'allowlist à J0+2 (délai humain typique 1–3 semaines), cible prête à J45.