/**
 * 🧹 Script de nettoyage - Suppression de la ligne fantôme 23h-00h T1
 * 
 * PROBLÈME IDENTIFIÉ :
 * - Date: 2025-12-11
 * - Heure: 23h-00h
 * - Équipe: T1
 * - Produit: 9999 (valeur de test invalide)
 * - Downtime: -189.97 min (négatif = anomalie)
 * 
 * Cette ligne provoque :
 * - 17 lignes API au lieu de 16 attendues
 * - Nécessite un filtrage frontend pour masquer
 * - Données invalides dans D1
 * 
 * ACTION : Suppression directe de D1
 */

const GHOST_ROW = {
  date: '2025-12-11',
  hour: '23h-00h',
  team: 1
}

const API_BASE_ 'https://b6ffe6a7.ch09.pages.dev'

async function cleanGhostRow() {
  console.log('🧹 [CLEAN] Début du nettoyage de la ligne fantôme...')
  console.log(`📅 Date: ${GHOST_ROW.date}`)
  console.log(`⏰ Heure: ${GHOST_ROW.hour}`)
  console.log(`👥 Équipe: T${GHOST_ROW.team}`)
  
  try {
    // Étape 1 : Vérifier que la ligne existe
    console.log('\n🔍 [STEP 1] Vérification de l\'existence de la ligne...')
    const checkUrl = `${API_BASE}/api/production/${GHOST_ROW.date}`
    const checkResponse = await fetch(checkUrl)
    const data = await checkResponse.json()
    
    const ghostRow = data.find((row: any) => 
      row.hour === GHOST_ROW.hour && 
      row.team_number === GHOST_ROW.team
    )
    
    if (!ghostRow) {
      console.log('✅ [CLEAN] Ligne fantôme déjà absente - Rien à faire')
      return
    }
    
    console.log(`⚠️ [CLEAN] Ligne fantôme trouvée:`)
    console.log(`   - ID: ${ghostRow.id}`)
    console.log(`   - Produit: ${ghostRow.quantity_produced}`)
    console.log(`   - Conforme: ${ghostRow.quantity_compliant}`)
    console.log(`   - Downtime: ${ghostRow.downtime_minutes} min`)
    
    // Étape 2 : Suppression via requête DELETE à l'API
    console.log('\n🗑️ [STEP 2] Suppression de la ligne...')
    const deleteUrl = `${API_BASE}/api/production/${GHOST_ROW.date}/${GHOST_ROW.hour}/${GHOST_ROW.team}`
    
    const deleteResponse = await fetch(deleteUrl, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json'
      }
    })
    
    if (!deleteResponse.ok) {
      throw new Error(`HTTP ${deleteResponse.status}: ${deleteResponse.statusText}`)
    }
    
    const result = await deleteResponse.json()
    console.log('✅ [CLEAN] Ligne fantôme supprimée avec succès')
    console.log(`📊 Résultat: ${JSON.stringify(result, null, 2)}`)
    
    // Étape 3 : Vérification post-suppression
    console.log('\n🔍 [STEP 3] Vérification finale...')
    const verifyResponse = await fetch(checkUrl)
    const verifyData = await verifyResponse.json()
    
    const stillExists = verifyData.find((row: any) => 
      row.hour === GHOST_ROW.hour && 
      row.team_number === GHOST_ROW.team
    )
    
    if (stillExists) {
      console.log('❌ [ERROR] La ligne existe toujours après suppression !')
      process.exit(1)
    }
    
    console.log('✅ [CLEAN] Vérification réussie - Ligne définitivement supprimée')
    console.log(`📊 Nombre de lignes restantes: ${verifyData.length}`)
    
  } catch (error) {
    console.error('❌ [ERROR] Échec du nettoyage:', error)
    process.exit(1)
  }
}

// Exécution
cleanGhostRow()
  .then(() => {
    console.log('\n🎉 [SUCCESS] Nettoyage terminé avec succès')
    process.exit(0)
  })
  .catch((error) => {
    console.error('\n💥 [FATAL] Erreur fatale:', error)
    process.exit(1)
  })
