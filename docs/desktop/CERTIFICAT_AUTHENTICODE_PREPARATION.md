# Préparation P0-7 — certificat Authenticode et signature H-MED Desktop

**Document de travail — 24 décembre 2026**, destiné à la **Direction, DSI/RSSI, Achats et Juridique** avant l’atelier J0 du 11 janvier 2027.  
Références : `docs/desktop/P0_DECISION_REGISTER.md` (P0-7), `docs/desktop/CONTINGENCY_AND_CERTIFICATE_PLAN.md`, `docs/desktop/SPIKE_L1_RUNBOOK.md` §8.

## 1. Pourquoi ce dossier est bloquant

H-MED Desktop est aujourd’hui **non signé** : aucun certificat Code Signing avec clé privée n’est présent sur le poste (`Cert:\CurrentUser\My` et `Cert:\LocalMachine\My`), `signtool.exe` n’est pas installé, et l’installateur `H-MED-Setup-10.3.6-x64.exe` (SHA-256 `9963ED7B4A1961025EA613CD68CDEAB4AB3895539AED1E3464854F765151DBD9`, 105 616 221 octets) a le statut `NotSigned`. Sans signature, Windows SmartScreen affiche un avertissement « Éditeur inconnu » ; **aucun pilote signé ne peut être déclaré sans certificat**. La décision P0-7 doit être prise à **J0 (11 janvier 2027)** pour déposer le dossier à **J0+2 (13 janvier 2027)**.

## 2. OV ou EV — différences et impact SmartScreen

| Aspect | Certificat **OV** (Organization Validation) | Certificat **EV** (Extended Validation) |
|---|---|---|
| Validation de l’organisation | Vérification de l’existence légale et du contrôle de l’organisation | Validation étendue et renforcée de l’entité, de son existence et de son contrôle ; justificatifs et contrôles plus nombreux |
| Usage Authenticode | Signature Authenticode reconnue par Windows ; affiche l’éditeur dans les propriétés | Idem, avec exigences de validation plus strictes |
| Clé privée | Souvent token/HSM ou cloud ; peut exister en PFX selon l’autorité (à vérifier) | Token/HSM ou signature cloud généralement **exigé** par les autorités (clé non exportable en logiciel) |
| Prix indicatif (public, 2026-12-23) | DigiCert ~696 $ HT/an ; Sectigo ~715 $ HT/an ; GlobalSign à partir de ~529 $ HT/an | DigiCert ~972 $ HT/an ; Sectigo ~829 $ HT/an ; GlobalSign à partir de ~669 $ HT/an |
| Délai de validation | 5–25 jours ouvrés selon dossier et autorité | Généralement plus long et plus exigeant en justificatifs |
| SmartScreen / réputation | La signature permet d’identifier l’éditeur ; la réputation se construit avec les téléchargements/installations et le temps | Historiquement associé à une meilleure réputation initiale / un traitement plus favorable, mais **aucun certificat ne garantit l’absence d’avertissement SmartScreen**, surtout sur un installeur récent ; mesurer D+1, D+7, D+14 sur VM vierge |

**Recommandation de préparation** : privilégier OV si le budget est contraint et que le délai de réputation SmartScreen est acceptable ; EV si le Sponsor veut maximiser la confiance initiale et accepte le coût/justificatifs supplémentaires. Dans tous les cas, prévoir les tests SmartScreen D+1/D+7/D+14 et un plan si l’avertissement persiste à D+14 (arbitrage écrit du Sponsor). Ne pas promettre que l’EV supprime à elle seule tout avertissement.

## 3. Informations à réunir avant le dépôt (J0+2)

### 3.1 Entité légale et contacts

- Dénomination sociale **exacte** (telle qu’au registre du commerce), forme juridique, numéro d’enregistrement (SIREN/SIRET ou équivalent), TVA, adresse du siège, pays d’établissement.
- Contact signataire/autorité (nom, fonction, e-mail, téléphone), contact technique (DSI/Dev), contact facturation Achats.
- Justificatifs d’existence et de contrôle de l’organisation (extrait Kbis/registre, statuts ou équivalent) ; pour EV : pièces d’identité des représentants/dirigeants et justificatifs de contrôle demandés par l’autorité.
- Contrôle de l’adresse e-mail et, selon l’autorité, du ou des domaines utilisés (si applicable).
- Vérifier que le nom de l’éditeur qui apparaîtra dans le certificat correspond bien à l’entité légale qui publie l’application (cohérence contrat/facture/pilote).

### 3.2 Détenteur et protection de la clé privée

- **Qui détient la clé privée** : l’entité légale (pas un prestataire ni un développeur individuel) ; personnes habilitées et suppléants.
- **Mode de protection à choisir** :
  - **HSM réseau ou HSM cloud / signature cloud** (recommandé pour la reprise et l’audit) : la clé ne quitte jamais le HSM/FIPS ; signature via API ou `signtool` compatible ; journal d’audit ; MFA ; rôles séparés ;
  - **Token USB FIPS 140-2/140-3** (fréquent EV) : support physique stocké en coffre, MFA/PIN, procédure de sauvegarde/remplacement et révocation ;
  - **PFX logiciel** : à éviter ; si imposé par contrainte, fichier chiffré hors ligne, mot de passe dans coffre-fort, jamais dans Git/OneDrive/logs/rapport.
- **Séparation des rôles** : demandeur (Achats/Juridique), administrateur de clé (DSI/RSSI), opérateur de signature (DSI/Dev habilité), vérificateur (QA/DSI).
- Procédure de révocation et de remplacement en cas de compromission ; durée de validité et rappel de renouvellement.

### 3.3 Autorisations et environnements

- Droits nécessaires pour installer le Windows SDK (`signtool.exe`) sur le poste de signature ; accès au HSM/token/cloud avec MFA.
- Accès Internet sortant pour l’horodatage RFC 3161 (URL de l’autorité de timestamping, ex. `http://timestamp.digicert.com` ou équivalent de l’autorité choisie).
- Convenir de l’URL de timestamping et vérifier sa disponibilité depuis le poste de signature.

## 4. Autorités et budget indicatif

Prix publics consultés le 2026-12-23 (HT/an, hors promotions, hors onboarding/token/HSM ou frais de dossier ; à revalider au moment de la commande) :

| Autorité / service | OV | EV | Remarques |
|---|---:|---:|---|
| **DigiCert** | ~696 $/an | ~972 $/an | Abonnements 12 mois auto-renouvelables ; large écosystème cloud/HSM |
| **Sectigo** | ~715 $/an | ~829 $/an | Remises multi-années indicatives possibles |
| **GlobalSign** | à partir de ~529 $/an | à partir de ~669 $/an | Validité 1 an/366 jours ; vérifier les conditions du moment |
| **Azure Artifact Signing** (ex-Trusted Signing) | Basic **9,99 $/mois** jusqu’à 5 000 signatures/mois ; Premium 99,99 $/mois jusqu’à 100 000 signatures ; 0,005 $/signature supplémentaire | — | **Éligibilité : organisations US/Canada avec ≥3 ans d’historique vérifiable** selon réponses Microsoft Q&A ; à confirmer au portail avant de retenir cette option (une entité française n’est probablement pas éligible) |

**Enveloppe indicative** : environ **530 à 970 $ HT/an** pour OV/EV selon l’autorité et le mode de clé, à compléter par le coût éventuel du token/HSM ou de la signature cloud et les frais de dossier. Le budget et le choix OV/EV doivent être actés par la Direction et les Achats à J0.

## 5. Délais et séquence

| Étape | Date / délai | Responsable |
|---|---|---|
| Décision P0-7 : entité légale, OV/EV, budget, mode de clé | **J0 — lundi 11 janvier 2027** | Direction, DSI/RSSI, Achats, Juridique |
| Dossier complet déposé auprès de l’autorité | **J0+2 — mercredi 13 janvier 2027** | Achats/Juridique + DSI |
| Validation certificateur | 5–25 jours ouvrés | Autorité |
| Cible d’obtention/utilisation du certificat | **mardi 26 janvier 2027** | DSI/RSSI |
| Limite | **jeudi 18 février 2027** | Au-delà : pilote signé reporté jour pour jour (No-Go pilote signé) |
| Premier build signé pré-série | Dès que possible après L2 | Dev/DSI |
| SmartScreen | **D+1, D+7, D+14** après le premier build signé pré-série | QA/DSI + Sponsor |

Les jours fériés français entre le 13 janvier et le 18 février 2027 sont sans effet (prochain : lundi de Pâques 29 mars 2027) ; le Presidents’ Day US du 15 février 2027 est déjà pris en compte dans la limite du 18 février. Si J0 est décalé, recalculer P0-7 avec le certificateur.

## 6. Procédure de signature et de vérification (à exécuter après obtention)

1. **Installer les outils** : Windows SDK (composant Signing Tools) pour disposer de `signtool.exe` ; vérifier `signtool /?`.
2. **Protéger les secrets** : saisir le mot de passe/PIN via le magasin de secrets du poste ou une invite non journalisée ; ne jamais l’écrire dans un fichier suivi, un script, un log ou le rapport ; pour electron-builder, utiliser `CSC_LINK`/`CSC_KEY_PASSWORD` via coffre-fort/secret store et les effacer après usage (ou signer manuellement pour éviter le PFX en clair).
3. **Signer avec horodatage RFC 3161** :
   ```powershell
   # Exemple avec fichier PFX (moins sûr que HSM/token/cloud) — mot de passe jamais journalisé :
   signtool sign /fd SHA256 /tr http://timestamp.digicert.com /td SHA256 /f <chemin.pfx> /p <mot-de-passe> <fichier>
   # Exemple token/HSM ou certificat installé (empreinte du certificat de signature) :
   signtool sign /fd SHA256 /tr http://timestamp.digicert.com /td SHA256 /sha1 <empreinte-certificat> <fichier>
   # Signature cloud : suivre le fournisseur (ex. Azure Key Vault/Artifact Signing, DigiCert KeyLocker, etc.).
   ```
   Signer dans l’ordre : binaires natifs si la politique l’exige (`better_sqlite3.node` et DLL), `H-MED.exe`, désinstalleur, puis **l’installateur final** (ou laisser electron-builder signer automatiquement via variables d’environnement protégées). Toujours horodater (`/tr` + `/td SHA256`).
4. **Vérifier** :
   ```powershell
   signtool verify /pa /v .\release\H-MED-Setup-10.3.6-x64.exe
   signtool verify /pa /v .\release\win-unpacked\H-MED.exe
   Get-AuthenticodeSignature .\release\H-MED-Setup-10.3.6-x64.exe | Format-List Status,StatusMessage,SignerCertificate,TimeStamperCertificate
   ```
   Attendu : `Successfully verified` / `Status = Valid`, chaîne de confiance complète, horodatage RFC 3161 valide, éditeur = entité légale validée.
5. **Archiver** les preuves : empreinte SHA-256 de l’installateur signé, sorties `signtool verify`, statut SmartScreen D+1/D+7/D+14, numéro de série/sujet du certificat et date d’expiration (sans clé privée ni mot de passe).
6. **Vérifier que rien de secret n’a été journalisé** ; supprimer tout PFX temporaire si utilisé et fermer la session du magasin de secrets.

## 7. Checklist à compléter avant l’atelier J0 (à envoyer avec ce document)

- [ ] Entité légale exacte et numéro d’enregistrement : ______________________
- [ ] OV ou EV choisi (ou arbitrage à J0) : ______________________
- [ ] Autorité retenue (DigiCert / Sectigo / GlobalSign / Azure si éligible) : ______________________
- [ ] Budget HT/an voté et lignes budgétaires : ______________________
- [ ] Mode de protection de clé (HSM / token / cloud) et détenteur : ______________________
- [ ] Personnes habilitées (demandeur, admin clé, opérateur signature, vérificateur) : ______________________
- [ ] Justificatifs identité/entreprise réunis (Juridique) : ______________________
- [ ] Fenêtre de dépôt J0+2 (13 janv. 2027) confirmée : ______________________
- [ ] Responsable de l’installation de `signtool`/Windows SDK et du test de signature : ______________________
- [ ] Accord sur les tests SmartScreen D+1/D+7/D+14 et l’arbitrage en cas d’avertissement persistant : ______________________

**Rappel** : sans certificat, le défaut P0-7 s’applique — aucun pilote signé sans certificat ; développement interne autorisé avec binaire non signé uniquement ; si le certificat n’est pas utilisable à la limite du **18 février 2027**, le pilote signé est reporté jour pour jour. Un pilote non signé exige un **accord écrit explicite du Sponsor**.
