# 📊 Tableau de Bord Production Cosmétique - v9.6.17

**Système MES (Manufacturing Execution System) complet pour ligne de production de tubes de crème cosmétique**

## 🌐 URLs de Déploiement

### 🚀 Production (Cloudflare Pages)
- **URL principale** : https://ch09.pages.dev
- **API Health** : https://ch09.pages.dev/api/health
- **Status** : ✅ En ligne et fonctionnel

---

## 🔥 DERNIÈRE VERSION - v9.6.17 (2025-12-04) - JOURNAL D'AUDIT IMMUABLE

### 🎯 Objectif

Transformer l'historique en un **journal immuable des modifications manuelles** pour :
- Prouver **QUI** a fait **QUOI** en cas de litige qualité
- Conformité BPF/GMP (Bonnes Pratiques de Fabrication)
- Éviter tout écrasement de données historiques

### 🏗️ Architecture Double Base de Données

```
┌─────────────────────────────────────────────────────────────┐
│                    APPLICATION (ch09.pages.dev)              │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  📅 DATE = AUJOURD'HUI          📅 DATE ≠ AUJOURD'HUI       │
│  ┌─────────────────────┐        ┌─────────────────────┐     │
│  │  MODE PRODUCTION    │        │   MODE HISTORIQUE   │     │
│  │  D1 (aic-760-prod)  │        │   D2 (webapp-hist)  │     │
│  │  ✏️ LECTURE/ÉCRITURE │        │   📖 LECTURE SEULE  │     │
│  └─────────────────────┘        └─────────────────────┘     │
│           │                              │                   │
│           ▼                              ▼                   │
│  ┌─────────────────┐           ┌─────────────────────┐      │
│  │ production_data │           │  production_data    │      │
│  │ (modifiable)    │ ──sync──▶ │  (copie protégée)   │      │
│  └─────────────────┘           └─────────────────────┘      │
│                                         │                    │
│                                         ▼                    │
│                                ┌─────────────────────┐      │
│                                │   audit_trail       │      │
│                                │ 🔒 IMMUABLE         │      │
│                                │ (blockchain-like)   │      │
│                                └─────────────────────┘      │
└─────────────────────────────────────────────────────────────┘
```

### 📋 Nouvelles Fonctionnalités

#### 1. Interface AuditViewer (`audit-viewer.js`)
- Fenêtre modale de consultation du journal d'audit
- Vue chronologique par créneau horaire
- Affichage des anciennes/nouvelles valeurs (oldVal → newVal)
- Bouton "Vérifier l'intégrité" de la chaîne
- Métadonnées: session_id, timestamp, hash SHA-256

#### 2. Indicateur Mode Historique (`app.js`)
- Barre violette en haut de l'écran quand date ≠ aujourd'hui
- Badge "LECTURE SEULE" 
- Bouton "Journal d'Audit" pour consulter les modifications
- Inputs visuellement désactivés (grisés)

#### 3. API Audit Améliorée (`/api/history/`)
| Endpoint | Méthode | Description |
|----------|---------|-------------|
| `/audit` | POST | Enregistrer une entrée (Fire-and-Forget) |
| `/audit/logs` | GET | Lire les logs avec filtres |
| `/audit/timeline` | GET | Vue chronologique par heure |
| `/audit/summary` | GET | Résumé par date (30 jours) |
| `/audit/verify` | GET | Vérifier intégrité blockchain |
| `/audit/chain` | GET | Métadonnées de la chaîne |
| `/audit/entry/:id` | GET | Détail d'une entrée avec preuve |

#### 4. Capture Ancienne Valeur (`production-sync.js`)
```javascript
// Avant chaque modification, récupérer l'ancienne valeur
const oldValue = this.getOldValueForRow(rowId);

// Sources de données (par priorité):
// 1. AppContext.freshData (données confirmées D1)
// 2. ProductionStateManager (valeurs confirmées)
// 3. LocalStorage (backup local)
```

### 🔒 Sécurité Blockchain-like

Chaque entrée d'audit contient :

| Champ | Description |
|-------|-------------|
| `sequence_number` | Numéro unique incrémental |
| `previous_hash` | Hash de l'entrée précédente |
| `entry_hash` | Hash SHA-256 de l'entrée courante |
| `timestamp` | Horodatage serveur précis |
| `session_id` | Identifiant de session unique |
| `user_agent` | Navigateur/système utilisé |
| `ip_address` | Adresse IP (Cloudflare) |

**Vérification d'intégrité** :
```bash
curl https://ch09.pages.dev/api/history/audit/verify
# Réponse: { "chain_valid": true, "total_entries": 42 }
```

### 📊 Exemple de Log d'Audit

```json
{
  "id": 1,
  "timestamp": "2025-12-04T17:33:47.162Z",
  "action_type": "UPDATE",
  "production_date": "2025-12-04",
  "hour": "10h-11h",
  "team_number": 1,
  "old_value": "{\"quantity_produced\": 1000, \"quantity_compliant\": 950}",
  "new_value": "{\"quantity_produced\": 1200, \"quantity_compliant\": 1150}",
  "session_id": "session_1733329467812_abc123def",
  "previous_hash": "GENESIS",
  "entry_hash": "dab68e784f77bec577e321b87c6fdda0cdc77fe51ecd2c4723a48d3a9a1c155a",
  "sequence_number": 1
}
```

---

## 📖 Historique des Versions Majeures

| Version | Date | Description |
|---------|------|-------------|
| **v9.6.17** | 2025-12-04 | Journal d'Audit Immuable (Blockchain-like) |
| v9.6.16 | 2025-12-04 | Audit Log Fire-and-Forget |
| v9.6.15 | 2025-12-04 | Backup temps réel D2 |
| v9.6.14 | 2025-12-04 | Base D2 dédiée historique |
| v9.6.13 | 2025-12-04 | FIX perte données historique |
| v9.4.2 | 2025-11-26 | FIX TRS/TRG globaux |
| v9.4.0 | 2025-11-26 | Data-Driven Dirty State |

---

## 🔧 Guide Technique

### Tables D2 (Historique)

```sql
-- Journal d'audit immuable
CREATE TABLE audit_trail (
  id INTEGER PRIMARY KEY,
  timestamp TEXT NOT NULL,
  action_type TEXT NOT NULL, -- UPDATE, CREATE, DELETE
  record_id INTEGER,
  production_date TEXT,
  hour TEXT,
  team_number INTEGER,
  field_name TEXT,
  old_value TEXT,
  new_value TEXT,
  operator_id TEXT,
  operator_name TEXT,
  session_id TEXT,
  previous_hash TEXT,
  entry_hash TEXT NOT NULL,
  sequence_number INTEGER
);

-- Métadonnées de la chaîne
CREATE TABLE audit_chain_metadata (
  id INTEGER PRIMARY KEY,
  last_sequence_number INTEGER DEFAULT 0,
  last_entry_hash TEXT,
  total_entries INTEGER DEFAULT 0
);
```

### Synchronisation D1 → D2

```bash
# Synchroniser manuellement
curl -X POST https://ch09.pages.dev/api/history/sync

# Vérifier le statut
curl https://ch09.pages.dev/api/history/sync/status
```

### Mode Développement Local

```bash
cd /home/user/webapp

# Build + Start avec D2
npm run build
npx wrangler pages dev dist --d1=aic-760-production --d1=webapp-history --local --ip 0.0.0.0 --port 3000

# PM2
pm2 start ecosystem.config.cjs
pm2 logs --nostream
```

---

## 📝 Fichiers Clés

| Fichier | Rôle |
|---------|------|
| `src/routes/history.ts` | API D2 (audit, backup, sync) |
| `public/static/core/audit-viewer.js` | Interface consultation audit |
| `public/static/core/production-sync.js` | Sync D1 + audit trail |
| `public/static/app.js` | Dashboard + mode historique |
| `wrangler.jsonc` | Config D1 + D2 bindings |

---

## 🚀 Déploiement

```bash
# Build
npm run build

# Deploy Cloudflare Pages
npx wrangler pages deploy dist --project-name ch09

# Initialiser D2 après deploy
curl -X POST https://ch09.pages.dev/api/history/init
```

---

**Version actuelle** : v9.6.17  
**Commit** : `d16776e`  
**Date** : 2025-12-04  
**URL** : https://ch09.pages.dev
