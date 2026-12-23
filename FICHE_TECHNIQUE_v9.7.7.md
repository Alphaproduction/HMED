# 📊 FICHE TECHNIQUE GLOBALE - Application MES Production Cosmétique

## Version 9.7.7 | Date: 2025-12-07 | Status: ✅ Production

---

## 🎯 PRÉSENTATION GÉNÉRALE

### Nom de l'Application
**Tableau de Bord Production Cosmétique - Système MES**

### Description
Système MES (Manufacturing Execution System) complet pour la gestion et le suivi en temps réel d'une ligne de production de tubes de crème cosmétique. Conforme aux normes BPF/GMP (Bonnes Pratiques de Fabrication).

### URL de Production
- **Application** : https://ch09.pages.dev
- **API Health** : https://ch09.pages.dev/api/health

---

## 🏗️ ARCHITECTURE TECHNIQUE

### Stack Technologique

| Composant | Technologie | Version |
|-----------|-------------|---------|
| **Frontend** | HTML5 / CSS3 / JavaScript ES6+ | - |
| **Framework CSS** | TailwindCSS (CDN) | 3.x |
| **Backend** | Hono (Edge Framework) | 4.x |
| **Runtime** | Cloudflare Workers | - |
| **Base de données** | Cloudflare D1 (SQLite distribué) | - |
| **Hébergement** | Cloudflare Pages | - |
| **Build Tool** | Vite | 6.x |

### Architecture Double Base de Données

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    APPLICATION (ch09.pages.dev)                          │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  📅 DATE = AUJOURD'HUI              📅 DATE ≠ AUJOURD'HUI               │
│  ┌─────────────────────────┐        ┌─────────────────────────┐         │
│  │    MODE PRODUCTION      │        │    MODE HISTORIQUE      │         │
│  │    D1 (aic-760-prod)    │        │    D2 (webapp-hist)     │         │
│  │    ✏️ LECTURE/ÉCRITURE  │        │    📖 LECTURE SEULE     │         │
│  │                         │        │    🔒 NUCLEAR PROTECTED │         │
│  └─────────────────────────┘        └─────────────────────────┘         │
│            │                                   │                         │
│            │ Sync Nocturne (03h00 UTC)         │                         │
│            └───────────────────────────────────┘                         │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### Bases de Données

| Base | Binding | Rôle | Protection |
|------|---------|------|------------|
| **D1** | `DB` | Production (7 derniers jours) | Anti-Écrasement v9.7.7 |
| **D2** | `D2` | Archives/Historique (illimité) | 🔒 NUCLEAR (Triggers SQL) |

---

## 🔒 SÉCURITÉ

### Protection D1 (Production)

| Mécanisme | Description |
|-----------|-------------|
| **Anti-Écrasement** | Empêche l'historique de polluer les données de production |
| **Instant Lock** | Verrouillage immédiat lors de la saisie utilisateur |
| **Protection Manager** | Gestionnaire centralisé des protections (v9.6.52+) |
| **Nettoyage DOM** | Purge des inputs avant chargement D1 |

### Protection D2 (Archives) - NUCLEAR

| Trigger | Table | Action | Effet |
|---------|-------|--------|-------|
| `lock_archives_no_update_production` | `production_data` | UPDATE | ⛔ ABORT |
| `lock_archives_no_delete_production` | `production_data` | DELETE | ⛔ ABORT |
| `lock_archives_no_update_justifications` | `downtime_justifications` | UPDATE | ⛔ ABORT |
| `lock_archives_no_delete_justifications` | `downtime_justifications` | DELETE | ⛔ ABORT |
| `lock_audit_no_update` | `audit_trail` | UPDATE | ⛔ ABORT |
| `lock_audit_no_delete` | `audit_trail` | DELETE | ⛔ ABORT |

### Journal d'Audit Immuable (Blockchain-like)

Chaque modification est enregistrée avec :
- `sequence_number` : Numéro unique incrémental
- `previous_hash` : Hash de l'entrée précédente
- `entry_hash` : Hash SHA-256 de l'entrée courante
- `timestamp` : Horodatage serveur précis
- `session_id` : Identifiant de session unique
- `operator_id` / `operator_name` : Traçabilité opérateur

---

## 📊 FONCTIONNALITÉS PRINCIPALES

### 1. Tableau de Production

| Fonctionnalité | Description |
|----------------|-------------|
| **Saisie Production** | Quantité produite / conforme par créneau horaire |
| **Calcul Automatique** | Rebuts, temps d'arrêt, performance |
| **Équipes 1 & 2** | Gestion bi-équipe (5h-13h / 13h-21h) |
| **Vendredi Adapté** | Horaires spécifiques (15 créneaux au lieu de 16) |

### 2. Indicateurs de Performance (KPIs)

| KPI | Formule | Norme AFNOR |
|-----|---------|-------------|
| **TRS** | Disponibilité × Performance × Qualité (hors arrêts planifiés) | NF E60-182 |
| **TRG** | Disponibilité × Performance × Qualité (tous arrêts) | NF E60-182 |
| **TRQ** | Conformes / Produits × 100 | - |
| **Disponibilité** | Temps fonctionnement / Temps total | - |
| **Performance** | Production réelle / Production théorique | - |
| **Qualité** | Quantité conforme / Quantité produite | - |

### 3. Gestion des Arrêts

| Type | impactTRS | Description |
|------|-----------|-------------|
| **Non Planifié** | 1 | Panne, incident → Impacte TRS et TRG |
| **Planifié** | 0 | Pause, maintenance, changement série → Impacte TRG uniquement |

### 4. Justification Multi-Causes

- Modal de justification avec sélection équipement + cause
- Support multi-justifications par créneau
- Catégories prédéfinies (Pause, Maintenance, Panne, etc.)
- Suggestion IA pour diagnostic

### 5. Mode Historique (Time Travel)

| Fonctionnalité | Description |
|----------------|-------------|
| **Consultation** | Visualisation des données passées (D2) |
| **Lecture seule** | Aucune modification possible |
| **Rollback** | Restauration d'une valeur antérieure avec audit |
| **Timeline** | Historique complet des modifications par cellule |

### 6. Rapport AIC

| Section | Contenu |
|---------|---------|
| **En-tête** | Date, produit, OF, batch, équipe |
| **KPIs** | TRS, TRG, TRQ (copie des jauges principales) |
| **Production** | Objectifs vs réalisé par équipe |
| **Top 3 Arrêts** | Arrêts non planifiés les plus impactants |
| **Sécurité** | Incidents, quasi-accidents |
| **Export** | Impression / PDF |

---

## 🔌 API ENDPOINTS

### Production (D1)

| Endpoint | Méthode | Description |
|----------|---------|-------------|
| `/api/production/:date` | GET | Données de production d'une date |
| `/api/production` | POST | Sauvegarder une ligne de production |
| `/api/production/batch` | POST | Sauvegarde batch (plusieurs lignes) |

### Justifications

| Endpoint | Méthode | Description |
|----------|---------|-------------|
| `/api/downtime-justifications/:date` | GET | Justifications d'une date |
| `/api/downtime-justification` | POST | Créer/MAJ une justification |
| `/api/downtime-justifications/batch` | POST | Sauvegarde batch |

### Historique (D2)

| Endpoint | Méthode | Description |
|----------|---------|-------------|
| `/api/history/production/:date` | GET | Données historiques |
| `/api/history/days` | GET | Liste des jours avec données |
| `/api/history/sync` | POST | Synchronisation manuelle D1→D2 |
| `/api/history/sync/auto` | POST | Sync CRON (requiert X-Cron-Secret) |
| `/api/history/sync/status` | GET | Statut des synchronisations |

### Audit

| Endpoint | Méthode | Description |
|----------|---------|-------------|
| `/api/history/audit` | POST | Enregistrer une entrée audit |
| `/api/history/audit/logs` | GET | Lire les logs avec filtres |
| `/api/history/audit/timeline` | GET | Vue chronologique |
| `/api/history/audit/verify` | GET | Vérifier intégrité blockchain |
| `/api/history/audit/rollback` | POST | Restaurer une valeur |
| `/api/history/audit/cell/:date/:hour/:team/:field` | GET | Historique d'une cellule |

---

## 📁 STRUCTURE DU PROJET

```
webapp/
├── src/
│   ├── index.tsx              # Point d'entrée Hono (API routes)
│   └── routes/
│       └── history.ts         # Routes D2 (audit, sync)
├── public/
│   └── static/
│       ├── app.js             # Application principale
│       ├── version.json       # Version courante
│       ├── core/
│       │   ├── protection-manager.js    # Gestionnaire protections
│       │   ├── production-sync.js       # Synchronisation D1
│       │   ├── production-calculations.js # Calculs KPIs
│       │   ├── audit-viewer.js          # Interface audit
│       │   └── 4-layer-save-system.js   # Système sauvegarde
│       ├── modules/
│       │   ├── aic-report.js            # Rapport AIC
│       │   └── production-chart.js      # Graphiques
│       └── utils/
│           └── api-client.js            # Client API avec retry
├── migrations/                # Migrations D1
├── migrations-d2/             # Migrations D2
│   ├── 0001_init_history_schema.sql
│   ├── 0002_add_audit_log.sql
│   ├── 0003_immutable_audit_log.sql
│   └── 0004_nuclear_protection_triggers.sql
├── wrangler.jsonc             # Configuration Cloudflare
├── vite.config.ts             # Configuration Vite
├── package.json               # Dépendances
└── ecosystem.config.cjs       # Configuration PM2
```

---

## 🔄 SYNCHRONISATION D1 → D2

### Processus Automatique (CRON)

**Fréquence** : Tous les jours à 03h00 UTC

**Étapes** :
1. Copie des données de production J-1 (INSERT OR IGNORE)
2. Copie des justifications J-1
3. Mise à jour des métadonnées de sync
4. Purge D1 des données > 7 jours (si D2 complète)
5. Enregistrement dans le journal d'audit

### Configuration planificateur local H-MED

```
URL: https://ch09.pages.dev/api/history/sync/auto
Méthode: POST
Headers:
  - Content-Type: application/json
  - X-Cron-Secret: <CRON_SECRET>
Schedule: 0 3 * * *
```

---

## 📈 HISTORIQUE DES VERSIONS

| Version | Date | Changements Majeurs |
|---------|------|---------------------|
| **v9.7.7** | 2025-12-07 | 🔒 Sécurisation NUCLEAR D2, Fix anti-écrasement Historique→Production |
| v9.7.6 | 2025-12-07 | Rapport AIC copie directement les jauges TRS/TRG |
| v9.7.5 | 2025-12-07 | Fix impactTRS dans collectReportData (camelCase) |
| v9.7.4 | 2025-12-06 | Fix impactTRS dans justifications array |
| v9.7.1 | 2025-12-06 | Fix bug `impactTRS \|\| 1` → `impactTRS !== undefined` |
| v9.6.26 | 2025-12-04 | Time Travel - Rollback granulaire avec audit |
| v9.6.25 | 2025-12-04 | Sync Automatique CRON D1→D2 + Purge |
| v9.6.17 | 2025-12-04 | Journal d'Audit Immuable (Blockchain-like) |
| v9.6.14 | 2025-12-04 | Architecture Double Base D1/D2 |

---

## 🚀 DÉPLOIEMENT

### Build & Deploy

```bash
# Build
cd /home/user/webapp
npm run build

# Deploy Cloudflare Pages
npx wrangler pages deploy dist --project-name ch09
```

### Développement Local

```bash
# Avec PM2
pm2 start ecosystem.config.cjs
pm2 logs --nostream

# Manuel
npm run build
npx wrangler pages dev dist --d1=aic-760-production --local --ip 0.0.0.0 --port 3000
```

### Migrations D2

```bash
# Appliquer les triggers NUCLEAR
npx wrangler d1 execute "Historique de l'application web" --remote \
  --command="CREATE TRIGGER lock_archives_no_update_production..."
```

---

## 📞 SUPPORT & MAINTENANCE

### Vérifications Santé

```bash
# Health check
curl https://ch09.pages.dev/api/health

# Statut sync
curl https://ch09.pages.dev/api/history/sync/status

# Intégrité audit
curl https://ch09.pages.dev/api/history/audit/verify
```

### Backup

- **Automatique** : Sync D1→D2 quotidienne
- **Manuel** : Export via ProjectBackup
- **Dernier backup** : https://www.genspark.ai/api/files/s/KwKOEJZP

---

## 📋 CONFORMITÉ

| Norme | Conformité | Détails |
|-------|------------|---------|
| **BPF/GMP** | ✅ | Traçabilité complète, audit immuable |
| **AFNOR NF E60-182** | ✅ | Calculs TRS/TRG conformes |
| **21 CFR Part 11** | ⚠️ Partiel | Audit trail OK, signature électronique à implémenter |

---

**Document généré le** : 2025-12-07  
**Version** : 9.7.7  
**Auteur** : Système MES AIC  
