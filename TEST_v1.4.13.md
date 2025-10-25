# 🧪 Guide de Test v1.4.13 - Persistance Justifications

## 🎯 Objectif du Test
Vérifier que les justifications d'arrêts sont **persistées en base de données** et **restaurées automatiquement** après rechargement de la page, sans clignotement orange.

---

## 📋 Prérequis

### 1. Données de Test Déjà Insérées ✅
```sql
-- Production avec arrêt (équipe 1, 08:00-09:00, 15min arrêt)
production_date: 2024-10-25
hour: 08:00-09:00
team_number: 1
quantity_produced: 50
downtime_minutes: 15

-- Justification correspondante
category: production_issue
reason: Panne convoyeur TEST
duration_minutes: 15
priority: high
status: justified
```

### 2. URL Application
**Sandbox:** https://3000-ikn7injn3r60nl3htchs1-cc2fbc16.sandbox.novita.ai

---

## 🧪 Scénario de Test Complet

### Étape 1: Ouvrir l'Application
1. Ouvrir Chrome/Firefox
2. Naviguer vers: https://3000-ikn7injn3r60nl3htchs1-cc2fbc16.sandbox.novita.ai
3. Ouvrir la console (F12 > Console)

### Étape 2: Vérifier le Chargement Initial
**Dans la console, chercher ces messages:**
```
📥 [v1.4.12] Chargement justifications depuis DB...
✅ 1 justifications chargées depuis DB
✅ Justification restaurée pour 08:00-09:00_1: Panne convoyeur TEST
✅ [v1.4.12] 1 justifications restaurées en mémoire
✅ Scan: X clignotant(s), Y justifié(s) sur 1 total
```

**Résultat attendu:**
- ✅ Messages de chargement dans la console
- ✅ Scan affiche "1 justifié(s)"
- ✅ Ligne 08:00-09:00 équipe 1 **NE CLIGNOTE PAS** en orange
- ✅ Cellule arrêt affiche "✅ Justifié" (vert) ou temps sans clignotement

### Étape 3: Tester avec Nouvelle Justification

#### A) Créer un Arrêt Non Justifié
1. Changer la date à aujourd'hui (2024-10-25)
2. Équipe: 1
3. Trouver ligne 09:00-10:00
4. Entrer production: `45` (objectif: 60)
5. Entrer arrêts: `20` minutes

**Résultat attendu:**
- ⚠️ Cellule arrêt **CLIGNOTE ORANGE**
- ⚠️ Affiche "⚠️ 20 min arrêt non justifié"
- ⚠️ Bouton "Justifier" visible

#### B) Justifier l'Arrêt
1. Cliquer sur bouton "Justifier"
2. Sélectionner équipement: **Remplisseuse**
3. Sélectionner cause: **Buses remplissage bouchées**
4. Durée: `20` min
5. Cliquer "Sauvegarder"

**Console logs attendus:**
```
💾 [v1.4.12] Sauvegarde justification en DB...
✅ [v1.4.12] Justification sauvegardée en DB
```

**Interface attendue:**
- ✅ Cellule **ARRÊTE DE CLIGNOTER** immédiatement
- ✅ Border rouge disparaît
- ✅ Affiche "✅ Justifié" (vert)
- ✅ Cerveau IA apparaît dans colonne Actions

### Étape 4: TEST CRITIQUE - Recharger la Page (F5)
1. **Appuyer sur F5** (rechargement complet)
2. Attendre 2-3 secondes
3. Observer la console + le tableau

**Console logs attendus:**
```
📥 [v1.4.12] Chargement justifications depuis DB...
✅ 2 justifications chargées depuis DB
✅ Justification restaurée pour 08:00-09:00_1: Panne convoyeur TEST
✅ Justification restaurée pour 09:00-10:00_1: Buses remplissage bouchées
✅ [v1.4.12] 2 justifications restaurées en mémoire
✅ Scan: 0 clignotant(s), 2 justifié(s) sur 2 total
```

**Tableau attendu:**
- ✅ Ligne 08:00-09:00 **NE CLIGNOTE PAS** (justification restaurée)
- ✅ Ligne 09:00-10:00 **NE CLIGNOTE PAS** (justification restaurée)
- ✅ Les deux cellules affichent "✅ Justifié" (vert)
- ✅ Les deux cerveaux IA visibles

---

## 🚨 Cas d'Échec (Si le problème persiste)

### Symptômes:
- ❌ Console affiche "0 justifications chargées depuis DB"
- ❌ Cellules clignotent orange après F5
- ❌ Justifications disparaissent

### Actions Debug:

#### 1. Vérifier API Directement
```bash
curl -s "http://localhost:3000/api/downtime-justifications/2024-10-25?team=1" | jq .
```

**Résultat attendu:**
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "production_date": "2024-10-25",
      "hour": "08:00-09:00",
      "team_number": 1,
      "category": "production_issue",
      "reason": "Panne convoyeur TEST",
      "duration_minutes": 15,
      "priority": "high",
      "status": "justified"
    }
  ]
}
```

#### 2. Vérifier Base de Données
```bash
cd /home/user/webapp
npx wrangler d1 execute aic-760-production --local \
  --command="SELECT * FROM downtime_justifications WHERE production_date='2024-10-25';"
```

#### 3. Vérifier Logs PM2
```bash
pm2 logs tableau-production --nostream --lines 50 | grep -E "(justification|v1.4.12)"
```

#### 4. Prendre Screenshot
- Console complète (F12)
- Tableau de production (lignes 08:00-09:00 et 09:00-10:00)
- Envoyer à l'équipe de développement

---

## ✅ Critères de Validation

### Test RÉUSSI si:
1. ✅ Messages console "📥 Chargement justifications depuis DB..."
2. ✅ Messages console "✅ X justifications restaurées en mémoire"
3. ✅ Après F5, cellules justifiées **NE CLIGNOTENT PAS**
4. ✅ API retourne bien les justifications
5. ✅ Base de données contient les données
6. ✅ Comportement identique après plusieurs F5

### Test ÉCHOUÉ si:
1. ❌ Console affiche "0 justifications chargées"
2. ❌ Cellules clignotent orange après F5
3. ❌ API retourne `{"success": true, "data": []}`
4. ❌ Justifications disparaissent au reload

---

## 📊 Données de Référence

### Base de Données Attendue
```sql
-- Table: downtime_justifications
id | production_date | hour        | team_number | category          | reason                     | duration_minutes | priority | status
---+----------------+-------------+-------------+-------------------+---------------------------+------------------+----------+-----------
1  | 2024-10-25     | 08:00-09:00 | 1           | production_issue  | Panne convoyeur TEST      | 15               | high     | justified
2  | 2024-10-25     | 09:00-10:00 | 1           | equipment_issue   | Buses remplissage bouchées| 20               | high     | justified
```

### Map JavaScript Attendue
```javascript
justifiedDowntimes = Map {
  "08:00-09:00_1" => {
    hour: "08:00-09:00",
    team: 1,
    downtime: 15,
    equipmentKey: "production_issue",
    cause: "Panne convoyeur TEST",
    urgencyLevel: "high"
  },
  "09:00-10:00_1" => {
    hour: "09:00-10:00",
    team: 1,
    downtime: 20,
    equipmentKey: "equipment_issue",
    cause: "Buses remplissage bouchées",
    urgencyLevel: "high"
  }
}
```

---

## 🔧 Commandes Utiles

### Reset Complet (Si besoin de recommencer)
```bash
cd /home/user/webapp

# 1. Nettoyer base de données
npx wrangler d1 execute aic-760-production --local \
  --command="DELETE FROM downtime_justifications WHERE production_date='2024-10-25';"

npx wrangler d1 execute aic-760-production --local \
  --command="DELETE FROM production_data WHERE production_date='2024-10-25';"

# 2. Réinsérer données de test
npx wrangler d1 execute aic-760-production --local --command="
INSERT INTO production_data 
(production_date, hour, team_number, quantity_produced, quantity_compliant, downtime_minutes) 
VALUES ('2024-10-25', '08:00-09:00', 1, 50, 48, 15);

INSERT INTO downtime_justifications 
(production_date, hour, team_number, category, reason, duration_minutes, priority, status)
VALUES ('2024-10-25', '08:00-09:00', 1, 'production_issue', 'Panne convoyeur TEST', 15, 'high', 'justified');
"

# 3. Rebuild et restart
npm run build
pm2 restart tableau-production

# 4. Tester
sleep 3 && curl http://localhost:3000
```

---

## 📞 Support

Si le test échoue malgré ces étapes, fournir:
1. Screenshot console complète
2. Screenshot tableau production
3. Résultat de la commande curl API
4. Résultat de la commande wrangler d1 execute
5. Logs PM2 complets

**Version testée:** v1.4.13  
**Date:** 25 Octobre 2025  
**Build:** Latest (après commit 5046421)
