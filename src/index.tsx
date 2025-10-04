import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { serveStatic } from 'hono/cloudflare-workers'
import { renderer } from './renderer'

type Bindings = {
  DB: D1Database
  AI: Ai
}

const app = new Hono<{ Bindings: Bindings }>()

// Middleware
app.use('/api/*', cors())
app.use('/static/*', serveStatic({ root: './public' }))
app.use(renderer)

// Page principale
app.get('/', (c) => {
  return c.render(
    <html lang="fr">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Tableau de Production Cosmétique</title>
        <script src="https://cdn.tailwindcss.com"></script>
        <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
        <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet" />
        <link href="/static/style.css" rel="stylesheet" />
      </head>
      <body class="bg-gray-50">
        <div id="app" class="min-h-screen">
          <header class="bg-blue-600 text-white shadow-lg">
            <div class="max-w-7xl mx-auto px-4 py-6">
              <h1 class="text-3xl font-bold flex items-center">
                <i class="fas fa-industry mr-3"></i>
                Tableau de Production Cosmétique
              </h1>
            </div>
          </header>

          <main class="max-w-7xl mx-auto px-4 py-6">
            {/* Barre d'outils */}
            <div class="bg-white rounded-lg shadow-sm p-4 mb-6">
              <div class="flex flex-wrap items-center gap-4">
                <div class="flex items-center gap-2">
                  <i class="fas fa-calendar-day text-blue-500"></i>
                  <span class="font-medium">Date:</span>
                  <input type="date" id="productionDate" class="border rounded px-3 py-1" />
                </div>
                <div class="flex items-center gap-2">
                  <i class="fas fa-users text-green-500"></i>
                  <span class="font-medium">Équipe:</span>
                  <select id="teamFilter" class="border rounded px-3 py-1">
                    <option value="all">Toutes les équipes</option>
                    <option value="1">Équipe 1 (05h-13h)</option>
                    <option value="2">Équipe 2 (13h-21h)</option>
                  </select>
                </div>
                <button id="refreshBtn" class="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 flex items-center gap-2">
                  <i class="fas fa-sync-alt"></i>
                  Actualiser
                </button>
                <button id="configBtn" class="bg-gray-500 text-white px-4 py-2 rounded hover:bg-gray-600 flex items-center gap-2">
                  <i class="fas fa-cog"></i>
                  Configuration
                </button>
              </div>
            </div>

            {/* Indicateurs clés */}
            <div class="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
              <div class="bg-white p-4 rounded-lg shadow-sm">
                <div class="flex items-center justify-between">
                  <div>
                    <p class="text-sm text-gray-600">Production Totale</p>
                    <p class="text-2xl font-bold text-blue-600" id="totalProduction">0</p>
                  </div>
                  <i class="fas fa-boxes text-blue-500 text-2xl"></i>
                </div>
              </div>
              <div class="bg-white p-4 rounded-lg shadow-sm">
                <div class="flex items-center justify-between">
                  <div>
                    <p class="text-sm text-gray-600">Conformité</p>
                    <p class="text-2xl font-bold text-green-600" id="conformityRate">0%</p>
                  </div>
                  <i class="fas fa-check-circle text-green-500 text-2xl"></i>
                </div>
              </div>
              <div class="bg-white p-4 rounded-lg shadow-sm">
                <div class="flex items-center justify-between">
                  <div>
                    <p class="text-sm text-gray-600">Temps d'Arrêt</p>
                    <p class="text-2xl font-bold text-red-600" id="totalDowntime">0 min</p>
                  </div>
                  <i class="fas fa-pause-circle text-red-500 text-2xl"></i>
                </div>
              </div>
              <div class="bg-white p-4 rounded-lg shadow-sm">
                <div class="flex items-center justify-between">
                  <div>
                    <p class="text-sm text-gray-600">Efficacité</p>
                    <p class="text-2xl font-bold text-purple-600" id="efficiency">0%</p>
                  </div>
                  <i class="fas fa-tachometer-alt text-purple-500 text-2xl"></i>
                </div>
              </div>
            </div>

            {/* Tableau de production */}
            <div class="bg-white rounded-lg shadow-sm mb-6">
              <div class="p-4 border-b">
                <h2 class="text-lg font-semibold flex items-center gap-2">
                  <i class="fas fa-table text-blue-500"></i>
                  Suivi Horaire de Production
                </h2>
              </div>
              <div class="overflow-x-auto">
                <table class="w-full">
                  <thead class="bg-gray-50">
                    <tr>
                      <th class="px-4 py-3 text-left text-sm font-medium text-gray-700">Heure</th>
                      <th class="px-4 py-3 text-left text-sm font-medium text-gray-700">Équipe</th>
                      <th class="px-4 py-3 text-left text-sm font-medium text-gray-700">
                        <i class="fas fa-keyboard text-blue-500 mr-1"></i>
                        Qté Produite
                      </th>
                      <th class="px-4 py-3 text-left text-sm font-medium text-gray-700">
                        <i class="fas fa-keyboard text-green-500 mr-1"></i>
                        Qté Conforme
                      </th>
                      <th class="px-4 py-3 text-left text-sm font-medium text-gray-700">
                        <i class="fas fa-calculator text-red-500 mr-1"></i>
                        Rebuts
                      </th>
                      <th class="px-4 py-3 text-left text-sm font-medium text-gray-700">
                        <i class="fas fa-clock text-orange-500 mr-1"></i>
                        Temps d'Arrêt
                      </th>
                      <th class="px-4 py-3 text-left text-sm font-medium text-gray-700">
                        <i class="fas fa-keyboard text-gray-500 mr-1"></i>
                        Commentaire
                      </th>
                      <th class="px-4 py-3 text-left text-sm font-medium text-gray-700">Actions</th>
                    </tr>
                  </thead>
                  <tbody id="productionTableBody">
                    {/* Sera rempli via JavaScript */}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Analyse des arrêts */}
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
              <div class="bg-white rounded-lg shadow-sm">
                <div class="p-4 border-b">
                  <h3 class="text-lg font-semibold flex items-center gap-2">
                    <i class="fas fa-exclamation-triangle text-yellow-500"></i>
                    Top 3 Arrêts les Plus Longs
                  </h3>
                </div>
                <div class="p-4">
                  <div id="topDowntimes">
                    {/* Sera rempli via JavaScript */}
                  </div>
                </div>
              </div>

              <div class="bg-white rounded-lg shadow-sm">
                <div class="p-4 border-b">
                  <h3 class="text-lg font-semibold flex items-center gap-2">
                    <i class="fas fa-robot text-blue-500"></i>
                    Suggestions IA
                  </h3>
                </div>
                <div class="p-4">
                  <div id="aiSuggestions">
                    {/* Sera rempli via JavaScript */}
                  </div>
                </div>
              </div>
            </div>

            {/* Graphique de production */}
            <div class="bg-white rounded-lg shadow-sm">
              <div class="p-4 border-b">
                <h3 class="text-lg font-semibold flex items-center gap-2">
                  <i class="fas fa-chart-line text-green-500"></i>
                  Évolution de la Production
                </h3>
              </div>
              <div class="p-4">
                <canvas id="productionChart" width="400" height="200"></canvas>
              </div>
            </div>
          </main>
        </div>

        {/* Modal de modification */}
        <div id="editModal" class="fixed inset-0 bg-black bg-opacity-50 hidden z-50">
          <div class="flex items-center justify-center min-h-screen p-4">
            <div class="bg-white rounded-lg max-w-md w-full p-6">
              <h3 class="text-lg font-semibold mb-4">Modifier les Données</h3>
              <form id="editForm">
                <div class="mb-4">
                  <label class="block text-sm font-medium mb-2">Quantité Produite</label>
                  <input type="number" id="editQuantityProduced" class="w-full border rounded px-3 py-2" min="0" />
                </div>
                <div class="mb-4">
                  <label class="block text-sm font-medium mb-2">Quantité Conforme</label>
                  <input type="number" id="editQuantityCompliant" class="w-full border rounded px-3 py-2" min="0" />
                </div>
                <div class="mb-4">
                  <label class="block text-sm font-medium mb-2">Commentaire</label>
                  <textarea id="editComment" class="w-full border rounded px-3 py-2" rows="3"></textarea>
                </div>
                <div class="flex gap-2 justify-end">
                  <button type="button" id="cancelEdit" class="px-4 py-2 text-gray-600 border rounded hover:bg-gray-50">
                    Annuler
                  </button>
                  <button type="submit" class="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600">
                    Sauvegarder
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>

        <script src="/static/app.js"></script>
      </body>
    </html>
  )
})

// API Routes

// Créer une entrée de production si elle n'existe pas
app.post('/api/production/ensure', async (c) => {
  const { DB } = c.env
  const { date, hour, team_number } = await c.req.json()
  
  // Vérifier si l'entrée existe
  const existing = await DB.prepare(`
    SELECT id FROM production_data 
    WHERE production_date = ? AND hour = ? AND team_number = ?
  `).bind(date, hour, team_number).first()
  
  if (!existing) {
    // Créer l'entrée avec des valeurs par défaut
    await DB.prepare(`
      INSERT INTO production_data 
      (production_date, hour, team_number, quantity_produced, quantity_compliant, operator_comment)
      VALUES (?, ?, ?, 0, 0, '')
    `).bind(date, hour, team_number).run()
  }
  
  return c.json({ success: true })
})

// Obtenir les données de production
app.get('/api/production/:date', async (c) => {
  const { DB } = c.env
  const date = c.req.param('date')
  const team = c.req.query('team')
  
  let query = `
    SELECT 
      id,
      hour,
      team_number,
      quantity_produced,
      quantity_compliant,
      quantity_rejected,
      downtime_minutes,
      operator_comment,
      created_at,
      updated_at
    FROM production_data 
    WHERE production_date = ?
  `
  
  const params = [date]
  
  if (team && team !== 'all') {
    query += ' AND team_number = ?'
    params.push(team)
  }
  
  query += ' ORDER BY hour ASC'
  
  const result = await DB.prepare(query).bind(...params).all()
  
  // Calculer le temps d'arrêt pour chaque ligne
  const dataWithDowntime = result.results.map(row => {
    const theoreticalRate = 40 // produits par minute
    const expectedProduction = 60 * theoreticalRate // production attendue par heure
    const actualProduction = row.quantity_produced || 0
    const calculatedDowntime = Math.max(0, (expectedProduction - actualProduction) / theoreticalRate)
    
    return {
      ...row,
      downtime_minutes: calculatedDowntime
    }
  })
  
  return c.json({
    success: true,
    data: dataWithDowntime
  })
})

// Mettre à jour une ligne de production
app.put('/api/production/:id', async (c) => {
  const { DB } = c.env
  const id = c.req.param('id')
  const { quantity_produced, quantity_compliant, operator_comment } = await c.req.json()
  
  // Calculer le temps d'arrêt basé sur la cadence théorique
  const theoreticalRate = 40 // produits par minute
  const expectedProduction = 60 * theoreticalRate // production attendue par heure
  const actualProduction = quantity_produced || 0
  const downtime = Math.max(0, (expectedProduction - actualProduction) / theoreticalRate)
  
  await DB.prepare(`
    UPDATE production_data 
    SET 
      quantity_produced = ?,
      quantity_compliant = ?,
      downtime_minutes = ?,
      operator_comment = ?,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).bind(quantity_produced, quantity_compliant, downtime, operator_comment, id).run()
  
  return c.json({ success: true })
})

// Obtenir les 3 arrêts les plus longs
app.get('/api/top-downtimes/:date', async (c) => {
  const { DB } = c.env
  const date = c.req.param('date')
  
  const result = await DB.prepare(`
    SELECT 
      hour,
      team_number,
      downtime_minutes,
      operator_comment
    FROM production_data 
    WHERE production_date = ? AND downtime_minutes > 0
    ORDER BY downtime_minutes DESC
    LIMIT 3
  `).bind(date).all()
  
  return c.json({
    success: true,
    data: result.results
  })
})

// Générer des suggestions IA pour les arrêts
app.post('/api/ai-suggestions', async (c) => {
  const { AI, DB } = c.env
  const { downtime_minutes, comment, context, hour } = await c.req.json()
  
  // Calculer l'heure de fin estimée
  const startTime = hour || '00:00'
  const [hours, minutes] = startTime.split(':').map(Number)
  const endMinutes = minutes + Math.round(downtime_minutes)
  const endHours = hours + Math.floor(endMinutes / 60)
  const finalMinutes = endMinutes % 60
  const endTime = `${String(endHours).padStart(2, '0')}:${String(finalMinutes).padStart(2, '0')}`
  
  // Fonction de fallback avec suggestions pré-définies
  const generateFallbackSuggestion = (comment, downtime, startTime, endTime) => {
    const commentLower = (comment || '').toLowerCase()
    
    let suggestion = {
      cause: 'Arrêt de production non spécifié',
      solution: 'Analyser la situation et identifier la cause',
      action: 'Consulter le superviseur pour diagnostic'
    }
    
    // Analyse basée sur mots-clés du commentaire
    if (commentLower.includes('machine') || commentLower.includes('remplissage') || commentLower.includes('bouchage')) {
      suggestion = {
        cause: 'Bouchage de la machine de remplissage',
        solution: 'Vérifier buse et nettoyer immédiatement avec solvant adapté',
        action: 'Purger la ligne avant redémarrage'
      }
    } else if (commentLower.includes('matière') || commentLower.includes('attente') || commentLower.includes('stock')) {
      suggestion = {
        cause: 'Attente matière première',
        solution: 'Améliorer coordination logistique avec achats',
        action: 'Prévenir magasinier avant fin du lot'
      }
    } else if (commentLower.includes('réglage') || commentLower.includes('capot') || commentLower.includes('paramètre')) {
      suggestion = {
        cause: 'Réglage capot machine',
        solution: 'Standardiser réglages + check-list procédure',
        action: 'Appeler régleur immédiatement'
      }
    } else if (commentLower.includes('température') || commentLower.includes('chauffage')) {
      suggestion = {
        cause: 'Problème de température du mélange',
        solution: 'Contrôler système de régulation thermique',
        action: 'Vérifier consigne température et ajuster'
      }
    } else if (commentLower.includes('nettoyage') || commentLower.includes('cip')) {
      suggestion = {
        cause: 'Nettoyage CIP programmé',
        solution: 'Optimiser planning des nettoyages',
        action: 'Vérifier cycle CIP et valider propreté'
      }
    } else if (commentLower.includes('changement') || commentLower.includes('lot')) {
      suggestion = {
        cause: 'Changement de lot/formule',
        solution: 'Optimiser procédure de changement de lot',
        action: 'Nettoyer ligne et vérifier paramètres'
      }
    } else if (commentLower.includes('maintenance') || commentLower.includes('panne')) {
      suggestion = {
        cause: 'Maintenance préventive',
        solution: 'Planifier maintenance hors production',
        action: 'Appeler technicien maintenance'
      }
    } else if (commentLower.includes('qualité') || commentLower.includes('contrôle')) {
      suggestion = {
        cause: 'Contrôle qualité non conforme',
        solution: 'Renforcer contrôles en cours de production',
        action: 'Refaire analyse et ajuster si nécessaire'
      }
    }
    
    // Ajuster selon la durée
    if (downtime > 30) {
      suggestion.action = `URGENT: ${suggestion.action} - Arrêt critique > 30 min`
    }
    
    return `
ARRÊT : ${Math.round(downtime)} minutes (${startTime}–${endTime})
Commentaire opérateur : "${comment || 'Aucun commentaire'}"

• CAUSE PROBABLE : ${suggestion.cause}

• SOLUTION CORRECTIVE : ${suggestion.solution}

• ACTION RAPIDE OPÉRATEUR : ${suggestion.action}
`
  }

  const prompt = `
Vous êtes un expert en production cosmétique (crèmes, lotions, parfums). 
Analysez cet arrêt de production et fournissez une réponse structurée EXACTEMENT dans ce format :

ARRÊT : ${Math.round(downtime_minutes)} minutes (${startTime}–${endTime})
Commentaire opérateur : "${comment || 'Aucun commentaire'}"

Générez une analyse complète avec :

• CAUSE PROBABLE : [Une cause spécifique liée à la production cosmétique - machine de remplissage, mélangeur, bouchage buse, attente matière première, réglage température, problème viscosité, changement de lot, nettoyage CIP, contrôle qualité, maintenance préventive, etc.]

• SOLUTION CORRECTIVE : [Action technique précise pour résoudre le problème - vérifier buse et nettoyer, purger la ligne, ajuster température, contrôler viscosité, relancer mélangeur, etc.]

• ACTION RAPIDE OPÉRATEUR : [Ce que l'opérateur doit faire immédiatement - appeler technicien, purger ligne, vérifier paramètres, prévenir magasinier, arrêter production, contrôler qualité, etc.]

Basez-vous sur ces causes fréquentes en cosmétique :
- Bouchage machines de remplissage (buses, conduites)
- Problèmes de viscosité/température des formules
- Attente matières premières ou emballages
- Réglages machines (capots, débits, pressions)
- Changements de lots/formules
- Nettoyages CIP (Cleaning In Place)
- Contrôles qualité (pH, densité, aspect)
- Maintenance préventive
- Problèmes étiquetage/conditionnement

Temps d'arrêt : ${downtime_minutes} minutes
Commentaire : ${comment}
Heure : ${startTime}

Répondez en français, soyez concret et spécifique à l'industrie cosmétique.
`

  try {
    // Essayer d'abord l'IA Cloudflare
    if (AI) {
      const response = await AI.run('@cf/meta/llama-3-8b-instruct', {
        messages: [{ role: 'user', content: prompt }]
      })
      
      return c.json({
        success: true,
        suggestion: response.response,
        duration: Math.round(downtime_minutes),
        timeRange: `${startTime}–${endTime}`,
        operatorComment: comment || 'Aucun commentaire',
        source: 'ai'
      })
    } else {
      throw new Error('IA non disponible en mode local')
    }
  } catch (error) {
    // Fallback avec suggestions pré-définies
    console.log('IA non disponible, utilisation du système de fallback:', error.message)
    
    const fallbackSuggestion = generateFallbackSuggestion(comment, downtime_minutes, startTime, endTime)
    
    return c.json({
      success: true,
      suggestion: fallbackSuggestion,
      duration: Math.round(downtime_minutes),
      timeRange: `${startTime}–${endTime}`,
      operatorComment: comment || 'Aucun commentaire',
      source: 'fallback'
    })
  }
})

// Obtenir des suggestions pré-définies basées sur des patterns courants
app.get('/api/suggestions-library', async (c) => {
  const suggestions = [
    {
      pattern: 'machine|remplissage|bouchage|buse',
      cause: 'Bouchage de la machine de remplissage',
      solution: 'Vérifier buse et nettoyer immédiatement',
      action: 'Purger la ligne avant redémarrage'
    },
    {
      pattern: 'matière|attente|stock|approvisionnement',
      cause: 'Attente matière première',
      solution: 'Améliorer coordination logistique',
      action: 'Prévenir magasinier avant fin du lot'
    },
    {
      pattern: 'réglage|capot|paramètre|machine',
      cause: 'Réglage capot machine',
      solution: 'Standardiser réglages + check-list',
      action: 'Appeler régleur immédiatement'
    },
    {
      pattern: 'température|chauffage|refroidissement',
      cause: 'Problème de température du mélange',
      solution: 'Contrôler système de régulation thermique',
      action: 'Vérifier consigne température et ajuster'
    },
    {
      pattern: 'viscosité|épaisseur|fluidité',
      cause: 'Viscosité incorrente du produit',
      solution: 'Analyser formulation et ajuster épaississant',
      action: 'Stopper remplissage et contrôler viscosité'
    },
    {
      pattern: 'changement|lot|formule|produit',
      cause: 'Changement de lot/formule',
      solution: 'Optimiser procédure de changement de lot',
      action: 'Nettoyer ligne et vérifier paramètres'
    },
    {
      pattern: 'nettoyage|cip|lavage|hygiène',
      cause: 'Nettoyage CIP programmé',
      solution: 'Optimiser planning des nettoyages',
      action: 'Vérifier cycle CIP et valider propreté'
    },
    {
      pattern: 'qualité|contrôle|ph|densité',
      cause: 'Contrôle qualité non conforme',
      solution: 'Renforcer contrôles en cours de production',
      action: 'Refaire analyse et ajuster si nécessaire'
    },
    {
      pattern: 'maintenance|panne|réparation',
      cause: 'Maintenance préventive',
      solution: 'Planifier maintenance hors production',
      action: 'Appeler technicien maintenance'
    },
    {
      pattern: 'étiquetage|emballage|conditionnement',
      cause: 'Problème ligne de conditionnement',
      solution: 'Vérifier réglages étiqueteuse/boucheuse',
      action: 'Contrôler alignement et qualité étiquettes'
    }
  ]
  
  return c.json({
    success: true,
    suggestions: suggestions
  })
})

// Configuration des équipes
app.get('/api/config/teams', async (c) => {
  const { DB } = c.env
  
  const result = await DB.prepare(`
    SELECT * FROM team_config ORDER BY team_number ASC
  `).all()
  
  return c.json({
    success: true,
    data: result.results
  })
})

app.post('/api/config/teams', async (c) => {
  const { DB } = c.env
  const teams = await c.req.json()
  
  // Supprimer les anciennes configurations
  await DB.prepare('DELETE FROM team_config').run()
  
  // Insérer les nouvelles
  for (const team of teams) {
    await DB.prepare(`
      INSERT INTO team_config (team_number, start_time, end_time)
      VALUES (?, ?, ?)
    `).bind(team.team_number, team.start_time, team.end_time).run()
  }
  
  return c.json({ success: true })
})

// Configuration des pauses
app.get('/api/config/breaks', async (c) => {
  const { DB } = c.env
  
  const result = await DB.prepare(`
    SELECT * FROM break_config ORDER BY break_time ASC
  `).all()
  
  return c.json({
    success: true,
    data: result.results
  })
})

app.post('/api/config/breaks', async (c) => {
  const { DB } = c.env
  const breaks = await c.req.json()
  
  // Supprimer les anciennes configurations
  await DB.prepare('DELETE FROM break_config').run()
  
  // Insérer les nouvelles
  for (const breakItem of breaks) {
    await DB.prepare(`
      INSERT INTO break_config (break_time, duration_minutes)
      VALUES (?, ?)
    `).bind(breakItem.break_time, breakItem.duration_minutes).run()
  }
  
  return c.json({ success: true })
})

export default app
