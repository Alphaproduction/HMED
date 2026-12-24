# VM vierge — création et checklist de recette (préparation pilote)

**Document de travail — 24 décembre 2026**  
But : disposer d’une VM Windows **vierge, non développeuse**, pour recetter l’installateur H-MED Desktop (signé, ou non signé uniquement sur accord écrit explicite du Sponsor) et mesurer SmartScreen à D+1, D+7 et D+14.

## 1. Constat sur le poste de développement actuel

Relevé en lecture seule le 24/12/2026 :

| Élément | Constat |
|---|---|
| Hyper-V (cmdlets `Get-VM`) | **absent** ; `C:\Windows\System32\vmms.exe` absent (bien que `HypervisorPresent=True`, aucun outil de gestion Hyper-V installé) |
| VirtualBox (`VBoxManage`) | **absent** (`C:\Program Files\Oracle\VirtualBox\VBoxManage.exe` absent, dossier `VirtualBox VMs` absent) |
| VMware (`vmrun`) | **absent** (Workstation non installé) |
| `virsh` | absent |
| QEMU | seul `qemu-system-x86_64` en cours = émulateur Android `Medium_Phone_API_37.0` (non utilisable comme VM Windows de recette) |
| VM Windows de test | **aucune** — aucune VM H-MED, aucun dossier de VM de recette |

**Conclusion** : aucune VM Windows ne peut être créée sur ce poste en l’état (pas d’outil d’hyperviseur ni d’ISO Windows de recette). La VM doit être créée sur la **machine cible** disposant d’Hyper-V (Windows Pro/Enterprise/11) ou de VirtualBox/VMware, ou fournie par la DSI. La procédure et le script de création ci-dessous sont fournis pour cette machine ; **ils n’ont pas été exécutés sur ce poste**.

## 2. Procédure de création sur la machine cible

### 2.1 Prérequis hôte

- Hôte Windows 11 Pro/Enterprise x64 avec virtualisation matérielle activée (VT-x/AMD-V) ; Hyper-V activé (redémarrage requis) ou VirtualBox 7.x/VMware Workstation installé.
- ISO Windows 11 (ou Windows 10 22H2) x64 officielle, empreinte SHA-256 vérifiée ; idéalement ISO interne (pas de compte Microsoft obligatoire ou compte local de recette).
- 4 vCPU, 8 Go de RAM (minimum 4 Go), 64 Go de disque dynamique, TPM 2.0 + Secure Boot si Windows 11, réseau NAT/de pont pour la création, puis déconnexion réseau avant la recette.
- Dossier de preuves de recette : captures, horodatage, versions, hashes.

### 2.2 Script Hyper-V (exemple à exécuter sur un hôte Windows Pro/Enterprise avec Hyper-V, en admin)

```powershell
# À adapter : chemins ISO/VHDX et nom du commutateur réseau externe/interne.
$ErrorActionPreference = 'Stop'
$vmName   = 'H-MED-PILOT-CLEAN'
$isoPath  = 'D:\ISO\Win11_24H2_English_x64.iso'
$vhdxPath = 'D:\VM\H-MED-PILOT-CLEAN\H-MED-PILOT-CLEAN.vhdx'
$switch   = 'Default Switch'   # ou commutateur interne sans Internet

New-VHD -Path $vhdxPath -SizeBytes 64GB -Dynamic | Out-Null
New-VM -Name $vmName -MemoryStartupBytes 8GB -Generation 2 -VHD $vhdxPath -SwitchName $switch | Out-Null
Set-VM -Name $vmName -ProcessorCount 4 -StaticMemory -AutomaticCheckpointsEnabled
Set-VMFirmware -VMName $vmName -EnableSecureBoot On
Add-VMDvdDrive -VMName $vmName -Path $isoPath
$dvd = Get-VMDvdDrive -VMName $vmName
Set-VMFirmware -VMName $vmName -FirstBootDevice $dvd
# Installer Windows manuellement dans la VM, créer un compte utilisateur standard,
# installer les mises à jour, retirer l'ISO, puis créer le point de contrôle propre :
Checkpoint-VM -Name $vmName -SnapshotName 'H-MED-PILOT-CLEAN'
# Avant la recette : désactiver le réseau de la VM et vérifier qu'aucun partage/outil dev n'y est.
# Disable-VMNetworkAdapter -VMName $vmName   # à utiliser si le commutateur n'est pas déjà sans Internet
Start-VM -Name $vmName
```

> Variante VirtualBox : `VBoxManage createvm --name H-MED-PILOT-CLEAN --ostype Windows11_64 --register`, `modifyvm --memory 8192 --cpus 4 --tpm-type 2.0 --firmware efi`, `createmedia --filename ...vhdx --size 65536 --variant Standard`, `storagectl` SATA/NVMe + IDE DVD, `storageattach` ISO, `startvm`, installation Windows, compte standard, instantané `H-MED-PILOT-CLEAN`.

### 2.3 Après installation de Windows dans la VM (état « propre »)

- Compte Windows **standard** (pas administrateur local pour l’opérateur), aucun autre logiciel : **pas de Node.js, npm, Git, Visual Studio, Electron, Playwright, outil de développement**, pas d’ancien H-MED ni de données `%LOCALAPPDATA%\H-MED` / `%APPDATA%\hmed`.
- Defender actif, mises à jour Windows à jour, aucune exclusion ajoutée ; AppLocker/WDAC selon politique DSI.
- Désactiver les partages de dossier, le presse-papiers partagé et les périphériques USB si la politique l’exige ; noter la version Windows et l’empreinte de l’instantané.
- **Instantané propre** `H-MED-PILOT-CLEAN` avant toute installation ; revenir à cet instantané pour chaque scénario (installation, update/rollback).
- **Réseau coupé avant l’installation et les tests** ; seul le transfert de l’installeur par HTTPS interne ou support amovible contrôlé est autorisé, puis vérifier le hash et le flux `Zone.Identifier` (Mark-of-the-Web).

## 3. Checklist de recette VM vierge

Cocher chaque ligne avec preuve (commande/sortie, capture, horodatage). **Un seul FAIL sur les tests P1 = pas de feu vert VM.**

### 3.1 Avant installation

| # | Contrôle | Critère attendu | Preuve / statut |
|---|---|---|---|
| V1 | VM vierge / instantané | VM Windows 10/11 x64 non développeuse, instantané `H-MED-PILOT-CLEAN` ; aucun H-MED antérieur ; utilisateur standard | Nom VM, version Windows, date instantané |
| V2 | Absence d’outils dev | Pas de Node/npm/Git/VS/Electron/Playwright ; chemins H-MED absents | Capture/listing |
| V3 | Réseau et Defender | Réseau coupé avant installation ; Defender actif ; aucune exclusion | `Get-NetAdapter`, `Get-MpComputerStatus` |
| V4 | Installeur | Fichier reçu par HTTPS interne/e-mail ; SHA-256 comparé au manifeste ; `Get-Item ... -Stream *` / Zone.Identifier présent (Mark-of-the-Web) | Hash + flux |
| V5 | Signature de l’installeur | **Si signé** : `signtool verify /pa /v <setup>.exe` → `Successfully verified` ; `Get-AuthenticodeSignature` → `Status = Valid` ; chaîne et horodatage RFC 3161 valides. **Si non signé** : statut `NotSigned` + accord écrit explicite du Sponsor pour le pilote non signé joint au dossier (sinon STOP) | Sorties signtool / capture |

### 3.2 Installation

| # | Contrôle | Critère attendu | Preuve / statut |
|---|---|---|---|
| V6 | Installation par utilisateur standard | Double-clic / silencieux `H-MED-Setup-10.3.6-x64.exe /S` sans élévation admin ; code 0 ; pas d’UAC administrateur | Code retour, captures |
| V7 | Emplacement et raccourcis | Exécutable `%LOCALAPPDATA%\Programs\hmed\H-MED.exe` ; raccourcis Bureau + Menu Démarrer pointant vers cet exe ; entrée HKCU « Applications installées » H-MED 10.3.6 ; pas de dossier `Programs\webapp` | Chemins, capture Applications installées |
| V8 | Contenu installé | `resources\app.asar.unpacked\node_modules\better-sqlite3\build\Release\better_sqlite3.node` présent ; migrations LF embarquées = checksums attendus (`39415b50…` production / `c160d43d…` history) | Listing + hash |
| V9 | SmartScreen au premier lancement de l’installeur | Noter le comportement exact (avertissement ou non) ; ne pas désactiver Defender ; pas de contournement silencieux | Capture + horodatage |

### 3.3 Tests fonctionnels de l’application installée (hors clone)

| # | Contrôle | Critère attendu | Preuve / statut |
|---|---|---|---|
| V10 | Premier lancement | Fenêtre `setup.html` « H-MED — Première configuration » ; création mot de passe admin (≥12 caractères) ; aucune erreur `MIGRATION_CHECKSUM_MISMATCH` | Capture, journal si présent |
| V11 | Login | Connexion admin réussie ; tableau de production affiché | Capture/statut HTTP 200 |
| V12 | Saisie production | Saisie d’une cellule (date, heure, équipe, quantités) acceptée ; donnée visible après rechargement | Capture/valeur |
| V13 | Redémarrage | Fermeture complète puis relance : pas d’assistant setup ; session conservée ; **données intactes** | `/api/auth/me` 200 session + valeur relue |
| V14 | Port stable | `%LOCALAPPDATA%\H-MED\config.json` : `version:1`, port dans **47820–47919** (constaté 47820) ; même port après redémarrage | Contenu config avant/après |
| V15 | 2e instance refusée | Lancement d’une deuxième instance du même exe : sortie immédiate, aucune nouvelle fenêtre, une seule fenêtre dans la première | Code retour + nombre de fenêtres |
| V16 | Loopback sans jeton | `GET http://127.0.0.1:<port>/api/health` sans en-tête jeton → **401** | Statut HTTP |
| V17 | Sécurité/absence de secrets | Aucun jeton/cookie/mot de passe dans URL, DOM, logs, `config.json` ; `secrets.enc` chiffré sans clair | Inspection/rapport |
| V18 | Sauvegarde/export local | Créer une sauvegarde et un export depuis l’application (ou outil local) ; vérifier intégrité/relire ; aucun secret dans l’export | Fichier + `integrity_check=ok` |

### 3.4 Vérification de signature et d’horodatage (si installateur signé)

| # | Contrôle | Critère attendu | Preuve / statut |
|---|---|---|---|
| V19 | Installeur, exe, désinstalleur | `signtool verify /pa /v` sur `H-MED-Setup-10.3.6-x64.exe`, `H-MED.exe`, `Uninstall H-MED.exe`, et `better_sqlite3.node`/DLL si signés → validés | Sorties complètes |
| V20 | Horodatage RFC 3161 | Le certificat de signature et le contre-horodatage sont présents et valides (horodatage non expiré à la date de vérification) ; `Get-AuthenticodeSignature` = `Valid` | Détail chaîne + timestamp |
| V21 | Éditeur affiché | Éditeur/propriétaire = entité légale validée au certificat | Capture propriétés fichier |

### 3.5 SmartScreen D+1, D+7, D+14 (après premier build signé pré-série)

| # | Échéance | Contrôle / mode opératoire | Critère attendu | Preuve / statut |
|---|---|---|---|---|
| V22 | **D+1** | Sur une VM vierge avec installeur téléchargé via HTTPS interne/e-mail (Mark-of-the-Web conservé) : lancer l’installeur, noter le bandeau SmartScreen exact et l’heure ; ne pas désactiver Defender | Comportement noté ; toute anomalie documentée | Capture + journal |
| V23 | **D+7** | Répéter sur instantané propre / nouvelle VM, même installeur/hash ; noter l’évolution | Comportement noté | Capture + journal |
| V24 | **D+14** | Répéter à J+14 ; si avertissement persistant, **arbitrage écrit du Sponsor** (attendre ou accepter formellement « Plus d’informations → Exécuter quand même » sans contournement silencieux) | Décision écrite jointe ; jamais de déclaration « prête pilote » sans ce résultat | Capture + décision Sponsor |

- **Mark-of-the-Web** : après transfert réseau, vérifier `Get-ItemProperty <fichier> -Stream Zone.Identifier` (ou `Get-Content <fichier> -Stream Zone.Identifier`) ; un fichier copié par disque sans ADS ne représente pas le scénario SmartScreen.
- Dates D+1/D+7/D+14 calculées à partir du **premier build signé pré-série** ; les résultats SmartScreen ne sont pas garantis par la signature seule (la réputation se construit dans le temps) ; ne pas confondre absence d’avertissement sur un poste de développement et absence sur VM vierge.

### 3.6 Mise à jour, rollback, restauration

| # | Contrôle | Critère attendu | Preuve / statut |
|---|---|---|---|
| V25 | Mise à jour signée | Installer la version signée suivante sur la version précédente : données/session/config conservées, version mise à jour, signature valide | Avant/après, captures |
| V26 | Rollback installateur | Revenir à l’installateur signé précédent (ou désinstaller/réinstaller) ; vérifier données et bon fonctionnement, ou documenter la procédure validée | Version précédente fonctionnelle + preuves |
| V27 | Restauration de sauvegarde vérifiée | Sauvegarde prise avant mise à jour, restaurée sur base fermée, `PRAGMA integrity_check = ok` et compteurs/valeurs identiques | Rapport restauration |

## 4. Synthèse et critères de sortie du gate VM

- **Tous les contrôles V1–V27 PASS** (ou FAIL explicitement accepté par le Sponsor pour un pilote non signé ; V5/V19/V20/V22–V24 non exigeants en cas de pilote non signé, mais l’accord écrit doit être joint).
- **Rapport de recette VM** horodaté et signé : version Windows/VM, instantané, hash installateur, statut signature/horodatage, résultats SmartScreen D+1/D+7/D+14, résultats fonctionnels V10–V18, mise à jour/rollback/restauration, incidents.
- **Aucun FAIL sur V10–V18** (setup, login, production, redémarrage, session/données, port stable, 2e instance, 401, absence de secrets) ; sinon No-Go pilote.
- **Verdict** : sans signature ni VM vierge, statut au mieux **« prête pilote sous réserve d’accord écrit explicite du Sponsor pour un pilote non signé »** ; jamais « prête pilote » au sens signé.
