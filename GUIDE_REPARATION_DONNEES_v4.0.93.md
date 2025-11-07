# 🔧 GUIDE DE RÉPARATION DES DONNÉES - v4.0.93
## API de Nettoyage et Normalisation des Formats d'Heures

---

## 🎯 OBJECTIF

Ce guide explique comment utiliser les nouvelles routes de réparation pour :
1. **Diagnostiquer** la présence de données dupliquées avec formats legacy
2. **Nettoyer** automatiquement les doublons et normaliser les formats
3. **Prévenir** la corruption future des données

---

## 📋 ROUTES DISPONIBLES

### **1. Route de Diagnostic (GET)**
```
GET /api/production/repair/check-hour-formats
```

**Description** : Vérifie si la base contient des lignes avec formats d'heure legacy (HH:MM ou HH:MM-HH:MM).

**Réponse** :
```json
{
  "success": true,
  "total_legacy_rows": 42,
  "formats_found": {
    "05:00": 12,
    "06:00-07:00": 8,
    "08:00": 15,
    "14:00-15:00": 7
  },
  "message": "42 ligne(s) avec format legacy détectée(s). Utilisez POST /api/production/repair/normalize-hour-formats pour nettoyer."
}
```

**Si base propre** :
```json
{
  "success": true,
  "total_legacy_rows": 0,
  "formats_found": {},
  "message": "Aucune ligne avec format legacy. Base de données propre !"
}
```

---

### **2. Route de Nettoyage (POST)**
```
POST /api/production/repair/normalize-hour-formats
```

**Description** : Nettoie automatiquement la base de données en :
- Supprimant les doublons (lignes legacy quand une ligne moderne existe)
- Normalisant les formats (HH:MM → HHh-HHh)

**Réponse** :
```json
{
  "success": true,
  "message": "Normalisation terminée avec succès",
  "deleted_count": 15,
  "updated_count": 27
}
```

---

## 🔍 DIAGNOSTIC : FORMATS LEGACY

### **Formats Legacy (Anciens)**
Ces formats causent des doublons et des calculs KPI incorrects :
```
05:00, 06:00, 07:00, 08:00, 09:00, 10:00, 11:00, 12:00,
13:00, 14:00, 15:00, 16:00, 17:00, 18:00, 19:00, 20:00, 21:00

05:00-06:00, 06:00-07:00, 07:00-08:00, 08:00-09:00, 09:00-10:00,
10:00-11:00, 11:00-12:00, 12:00-13:00, 13:00-14:00, 14:00-15:00,
15:00-16:00, 16:00-17:00, 17:00-18:00, 18:00-19:00, 19:00-20:00,
20:00-21:00, 21:00-22:00
```

### **Formats Modernes (Attendus)**
Le format standard normalisé :
```
05h-06h, 06h-07h, 07h-08h, 08h-09h, 09h-10h, 10h-11h, 11h-12h,
12h-13h, 13h-14h, 14h-15h, 15h-16h, 16h-17h, 17h-18h, 18h-19h,
19h-20h, 20h-21h, 21h-22h
```

---

## 🧪 PROCÉDURE DE NETTOYAGE

### **Étape 1 : Diagnostic**

Ouvrir la console du navigateur (F12) et exécuter :

```javascript
fetch('/api/production/repair/check-hour-formats')
  .then(res => res.json())
  .then(data => {
    console.log('📊 Diagnostic:', data);
    if (data.total_legacy_rows > 0) {
      console.log('⚠️  Base contient des données legacy !');
      console.log('Formats trouvés:', data.formats_found);
    } else {
      console.log('✅ Base de données propre !');
    }
  });
```

**Résultat Actuel** :
```
✅ Base de données propre !
{
  success: true,
  total_legacy_rows: 0,
  formats_found: {},
  message: "Aucune ligne avec format legacy. Base de données propre !"
}
```

---

### **Étape 2 : Nettoyage (Si Nécessaire)**

**⚠️ ATTENTION** : Cette opération modifie la base de données.  
**Recommandation** : Faire un backup avant (utiliser ProjectBackup).

Si le diagnostic montre `total_legacy_rows > 0`, exécuter :

```javascript
fetch('/api/production/repair/normalize-hour-formats', { 
  method: 'POST' 
})
.then(res => res.json())
.then(data => {
  console.log('🔧 Résultat nettoyage:', data);
  console.log(`✅ ${data.deleted_count} doublons supprimés`);
  console.log(`🔄 ${data.updated_count} lignes mises à jour`);
});
```

---

### **Étape 3 : Vérification Post-Nettoyage**

Après le nettoyage, re-vérifier :

```javascript
fetch('/api/production/repair/check-hour-formats')
  .then(res => res.json())
  .then(data => {
    console.log('📊 Vérification:', data);
    if (data.total_legacy_rows === 0) {
      console.log('✅ Nettoyage réussi ! Base propre.');
    } else {
      console.log('⚠️  Encore des lignes legacy:', data.total_legacy_rows);
    }
  });
```

---

### **Étape 4 : Rechargement Application**

Après nettoyage, recharger l'application avec cache vidé :
- **Windows/Linux** : `Ctrl + Shift + R`
- **Mac** : `Cmd + Shift + R`

---

## 📊 LOGIQUE DE NETTOYAGE

### **Cas 1 : Doublon Détecté**
```
Ligne legacy  : production_date="2025-11-06", hour="05:00", team=1
Ligne moderne : production_date="2025-11-06", hour="05h-06h", team=1

Action : SUPPRIMER la ligne legacy (05:00)
Résultat : deleted_count++
```

### **Cas 2 : Pas de Doublon**
```
Ligne legacy : production_date="2025-11-05", hour="08:00", team=2
Pas de ligne moderne pour cette date/équipe

Action : METTRE À JOUR hour="08:00" → "08h-09h"
Résultat : updated_count++
```

---

## 🛡️ PRÉVENTION FUTURE

### **1. Validation Frontend**
Le frontend valide maintenant strictement le format (v4.0.91) :
```javascript
const hourRegex = /^\d{2}h-\d{2}h$/;
if (!hourRegex.test(hour)) {
  // Rejet immédiat
}
```

### **2. Normalisation Backend**
Tous les inserts/updates utilisent le format normalisé `HHh-HHh`.

### **3. API Reset Améliorée**
La route reset (v4.0.92) utilise `c.get('session')` et gère correctement les NULL.

---

## 🔍 DEBUGGING

### **Problème : total_legacy_rows reste > 0 après nettoyage**

**Causes possibles** :
1. Le script de nettoyage n'a pas terminé (erreur)
2. De nouvelles données legacy ont été créées entre-temps
3. Format d'heure non couvert par hourMappings

**Solution** :
1. Vérifier les logs backend :
   ```bash
   pm2 logs tableau-production --nostream --lines 50 | grep "API Repair"
   ```

2. Chercher les logs :
   ```
   🔍 [API Repair v4.0.93] Trouvé X ligne(s) avec format legacy "HH:MM"
   🗑️ [API Repair v4.0.93] Doublon supprimé
   🔄 [API Repair v4.0.93] Ligne mise à jour
   ✅ [API Repair v4.0.93] Normalisation terminée
   ```

3. Si format manquant, ajouter dans `hourMappings` (src/index.tsx ligne ~3330)

---

### **Problème : Erreur 500 lors du nettoyage**

**Causes possibles** :
1. Session D1 non disponible
2. Timeout (trop de lignes à traiter)

**Solution** :
1. Vérifier que PM2 est redémarré avec le nouveau code
2. Vérifier les logs :
   ```bash
   pm2 logs tableau-production --nostream | grep "❌ \[API Repair"
   ```

---

## ✅ CHECKLIST DE VALIDATION

Avant le nettoyage :
- [ ] Backup de la base de données effectué
- [ ] Diagnostic exécuté (GET /check-hour-formats)
- [ ] total_legacy_rows noté (pour comparaison)

Après le nettoyage :
- [ ] Nettoyage exécuté (POST /normalize-hour-formats)
- [ ] deleted_count et updated_count notés
- [ ] Vérification post-nettoyage effectuée
- [ ] total_legacy_rows = 0 confirmé
- [ ] Application rechargée avec cache vidé
- [ ] KPIs corrects vérifiés

---

## 📚 DOCUMENTATION ASSOCIÉE

| Document | Description |
|----------|-------------|
| `TEST_RESET_API_v4.0.92.md` | Tests route reset |
| `RAPPORT_MISSION_v4.0.92_BACKEND.md` | Migration session D1 |
| `GUIDE_REPARATION_DONNEES_v4.0.93.md` | Ce document |

---

## 🎯 RÉSULTAT ACTUEL

**État actuel de la base** : ✅ **PROPRE**

```json
{
  "success": true,
  "total_legacy_rows": 0,
  "formats_found": {},
  "message": "Aucune ligne avec format legacy. Base de données propre !"
}
```

**Aucune action requise** - La base de données est déjà normalisée.

---

## 🏆 CONCLUSION

Les routes de réparation v4.0.93 fournissent :
- ✅ Diagnostic automatique des données corrompues
- ✅ Nettoyage intelligent (suppression doublons + normalisation)
- ✅ Prévention future via validation stricte
- ✅ Logs détaillés pour déboggage

**La base de données est maintenant propre et stable** ✅

---

*Guide créé le : 2025-11-07*  
*Version : v4.0.93*  
*Status : Base propre - Aucun nettoyage requis*
