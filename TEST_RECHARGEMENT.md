# 🧪 TEST DE RECHARGEMENT DES JUSTIFICATIONS

## URL de test
https://3000-ihl2g62dl557t2id062yl-18e660f9.sandbox.novita.ai

## Procédure de Test Complète

### ÉTAPE 1: Préparation - Créer une Justification

1. **Ouvrir l'application**
2. **Ouvrir la console navigateur** (F12)
3. **Saisir des données** dans une ligne:
   - Date: 2025-10-27
   - Heure: 10h-11h
   - Équipe: 1
   - Quantité produite: 1800 (< 2400 donc arrêt de 15min)
   
4. **Justifier l'arrêt**:
   - Cliquer sur le bouton de justification
   - Choisir une catégorie (ex: "Bourrage")
   - Choisir une cause (ex: "Goulotte")
   - Entrer durée: 15 min
   - Valider

5. **Vérifier l'affichage**:
   - ✅ La cellule doit devenir **VERTE**
   - ✅ Le texte doit afficher: **"Bourrage - Goulotte (15 min)"**
   - ✅ Pas de clignotement

6. **Vérifier la console**:
   ```
   Chercher dans les logs:
   - "💾 [v2.3.20] Sauvegarde INCONDITIONNELLE..."
   - "✅ [v2.3.20] Détails justification sauvegardés"
   - "✅ [API v2.4.0] ... justification(s) sauvegardée(s) en DB"
   ```

---

### ÉTAPE 2: Test de Rechargement

7. **FERMER COMPLÈTEMENT** le navigateur (ou vider le cache: Ctrl+Shift+Delete)

8. **ROUVRIR** l'application: https://3000-ihl2g62dl557t2id062yl-18e660f9.sandbox.novita.ai

9. **Ouvrir la console navigateur** (F12)

10. **Vérifier dans la console** :
    ```
    Chercher ces logs:
    📥 [v2.4.1] Chargement justifications depuis DB...
    ✅ [v2.4.1] X justifications chargées depuis DB
    🔄 [v2.4.1] Forçage du re-rendu des cellules justifiées...
    🎨 [v2.4.1] Re-rendu cellule 10h-11h_1
    🔧 [updateDowntimeCell] DÉBUT - hour=10h-11h, team=1
    ✅ [updateDowntimeCell] HTML injecté dans cellule
    ```

11. **Vérifier l'affichage de la colonne d'arrêts**:
    - ✅ La cellule 10h-11h Équipe 1 doit être **VERTE**
    - ✅ Le texte doit afficher: **"Bourrage - Goulotte (15 min)"**
    - ✅ Pas de clignotement

---

### ÉTAPE 3: Diagnostic si ça ne fonctionne PAS

**Si la cellule est VIDE ou ORANGE après rechargement:**

1. **Dans la console, exécuter**:
   ```javascript
   // Vérifier si les justifications sont en mémoire
   console.log('Justifications en mémoire:', window.dashboard.justifiedDowntimes);
   console.log('Taille:', window.dashboard.justifiedDowntimes.size);
   console.log('Clés:', Array.from(window.dashboard.justifiedDowntimes.keys()));
   
   // Vérifier si l'API retourne les données
   fetch('/api/downtime-justifications/2025-10-27')
     .then(r => r.json())
     .then(d => console.log('API Response:', d));
   ```

2. **Copier TOUS les logs de la console** et envoyer

---

## ✅ Résultat Attendu

- ✅ Justification SAUVEGARDÉE après validation
- ✅ Justification RECHARGÉE après fermeture navigateur
- ✅ Colonne d'arrêts VERTE avec texte justification
- ✅ Logs de chargement visibles dans console

## ❌ Problèmes Possibles

### Problème 1: API ne retourne rien
```json
{
  "success": true,
  "justifications": []
}
```
**Cause**: Les données ne sont pas sauvegardées
**Solution**: Vérifier les logs lors de la sauvegarde

### Problème 2: API retourne les données mais affichage vide
```json
{
  "success": true,
  "justifications": [{ "hour": "10h-11h", ... }]
}
```
**Cause**: `updateDowntimeCell()` ne met pas à jour le DOM
**Solution**: Vérifier les logs de `updateDowntimeCell`

### Problème 3: Logs de chargement absents
**Cause**: `loadJustificationsFromDatabase()` n'est pas appelée
**Solution**: Vérifier que la fonction est appelée après `loadProductionData()`

---

## 🆘 Commandes de Diagnostic

### Vérifier la DB directement
```bash
curl -s "http://localhost:3000/api/downtime-justifications/2025-10-27" | jq .
```

### Forcer le rechargement dans la console
```javascript
await dashboard.loadJustificationsFromDatabase();
```

### Forcer la mise à jour visuelle
```javascript
dashboard.updateDowntimeCell('10h-11h', 1);
```

### Vérifier l'état interne
```javascript
console.log('justifiedDowntimes:', window.dashboard.justifiedDowntimes);
console.log('currentDate:', window.dashboard.currentDate);
console.log('currentTeam:', window.dashboard.currentTeam);
```
