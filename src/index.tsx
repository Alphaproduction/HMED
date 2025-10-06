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
      <body class="bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 min-h-screen">
        {/* HEADER MODERNE */}
        <header class="bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-600 text-white shadow-xl">
          <div class="container mx-auto px-6 py-4">
            <div class="flex items-center justify-between">
              <div class="flex items-center space-x-4">
                <div class="bg-white/10 p-3 rounded-lg backdrop-blur-sm">
                  <i class="fas fa-industry text-2xl"></i>
                </div>
                <div>
                  <h1 class="text-2xl font-bold">Tableau de Production Cosmétique</h1>
                  <p class="text-blue-100 text-sm">Supervision en temps réel</p>
                </div>
              </div>
              <div class="flex items-center space-x-4">
                <div class="bg-white/10 px-4 py-2 rounded-lg backdrop-blur-sm">
                  <i class="fas fa-clock mr-2"></i>
                  <span id="currentTime"></span>
                </div>
                <div class="bg-green-500/20 px-3 py-2 rounded-lg">
                  <i class="fas fa-circle text-green-400 mr-1 animate-pulse"></i>
                  <span class="text-sm">En ligne</span>
                </div>
              </div>
            </div>
          </div>
        </header>

        <main>
          <div id="app" class="container mx-auto px-6 py-8 space-y-8">
          {/* PANNEAU DE CONTRÔLE MODERNE */}
          {/* PANNEAU DE CONTRÔLE PROFESSIONNEL RÉORGANISÉ */}
          <div class="bg-white/90 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 overflow-hidden">
            
            {/* EN-TÊTE DU PANNEAU */}
            <div class="bg-gradient-to-r from-slate-800 to-slate-900 text-white px-6 py-4">
              <h2 class="text-lg font-semibold flex items-center gap-2">
                <i class="fas fa-tachometer-alt"></i>
                Panneau de Contrôle Production
              </h2>
            </div>

            {/* SECTION 1: PARAMÈTRES & FILTRES */}
            <div class="p-6 border-b border-gray-100">
              <h3 class="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4 flex items-center gap-2">
                <i class="fas fa-sliders-h text-blue-500"></i>
                Paramètres
              </h3>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div class="flex items-center gap-3 bg-gradient-to-r from-blue-50 to-indigo-50 px-4 py-3 rounded-xl border border-blue-200">
                  <div class="bg-blue-500 p-2 rounded-lg">
                    <i class="fas fa-calendar-day text-white text-sm"></i>
                  </div>
                  <div>
                    <label class="text-xs font-medium text-gray-600 uppercase tracking-wide">Date de Production</label>
                    <input type="date" id="productionDate" class="block mt-1 border-none bg-transparent font-semibold text-gray-800 focus:outline-none" />
                  </div>
                </div>
                
                <div class="flex items-center gap-3 bg-gradient-to-r from-emerald-50 to-green-50 px-4 py-3 rounded-xl border border-green-200">
                  <div class="bg-green-500 p-2 rounded-lg">
                    <i class="fas fa-users text-white text-sm"></i>
                  </div>
                  <div>
                    <label class="text-xs font-medium text-gray-600 uppercase tracking-wide">Équipe Active</label>
                    <select id="teamFilter" class="block mt-1 border-none bg-transparent font-semibold text-gray-800 focus:outline-none">
                      <option value="all">Toutes les équipes</option>
                      <option value="1">Équipe 1 (05h-13h)</option>
                      <option value="2">Équipe 2 (14h-21h)</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* SECTION 2: ACTIONS PRINCIPALES */}
            <div class="p-6 border-b border-gray-100">
              <h3 class="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4 flex items-center gap-2">
                <i class="fas fa-play-circle text-green-500"></i>
                Actions Principales
              </h3>
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <button id="refreshBtn" class="group bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white px-4 py-3 rounded-lg shadow-md hover:shadow-lg transition-all duration-200 flex items-center gap-3 font-medium">
                  <i class="fas fa-sync-alt group-hover:animate-spin"></i>
                  <span>Actualiser</span>
                </button>
                
                <button id="detachTableBtn" class="group bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white px-4 py-3 rounded-lg shadow-md hover:shadow-lg transition-all duration-200 flex items-center gap-3 font-medium">
                  <i class="fas fa-external-link-alt group-hover:scale-110 transition-transform"></i>
                  <span>Ouvrir Tableau</span>
                </button>
                
                <button id="reportBtn" class="group bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 text-white px-4 py-3 rounded-lg shadow-md hover:shadow-lg transition-all duration-200 flex items-center gap-3 font-medium">
                  <i class="fas fa-file-chart-line group-hover:scale-110 transition-transform"></i>
                  <span>Rapport AIC</span>
                </button>
              </div>
            </div>

            {/* SECTION 3: COMPTEURS TRS/TRG STYLE MOTO */}
            <div class="p-6">
              <h3 class="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4 flex items-center gap-2">
                <i class="fas fa-tachometer-alt text-blue-500"></i>
                Indicateurs Performance Temps Réel
              </h3>
              
              <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* TRS - Taux de Rendement Synthétique */}
                <div class="bg-gradient-to-br from-blue-50 to-indigo-50 p-6 rounded-xl border border-blue-200">
                  <div class="flex items-center justify-between mb-4">
                    <div>
                      <h4 class="text-lg font-bold text-gray-800">TRS</h4>
                      <p class="text-sm text-gray-600">Taux de Rendement Synthétique</p>
                    </div>
                    <div class="bg-blue-500 p-2 rounded-lg">
                      <i class="fas fa-chart-line text-white text-lg"></i>
                    </div>
                  </div>
                  
                  {/* Compteur TRS */}
                  <div class="relative w-32 h-32 mx-auto mb-4">
                    <div class="trs-gauge-container">
                      <svg class="trs-gauge" width="128" height="128" viewBox="0 0 128 128">
                        {/* Fond du compteur */}
                        <circle cx="64" cy="64" r="50" fill="none" stroke="#e5e7eb" stroke-width="8" />
                        {/* Arc de progression */}
                        <circle cx="64" cy="64" r="50" fill="none" stroke="#3b82f6" stroke-width="8" 
                                stroke-linecap="round" stroke-dasharray="314" stroke-dashoffset="314" 
                                transform="rotate(-90 64 64)" class="trs-progress" />
                        {/* Aiguille */}
                        <line x1="64" y1="64" x2="64" y2="20" stroke="#1f2937" stroke-width="2" 
                              stroke-linecap="round" class="trs-needle" transform-origin="64 64" />
                        {/* Centre */}
                        <circle cx="64" cy="64" r="4" fill="#1f2937" />
                      </svg>
                      {/* Graduations */}
                      <div class="gauge-labels">
                        <span class="gauge-label-0">0</span>
                        <span class="gauge-label-50">50</span>
                        <span class="gauge-label-100">100</span>
                      </div>
                    </div>
                  </div>
                  
                  <div class="text-center">
                    <div class="text-2xl font-bold text-blue-600" id="trsValue">0.0%</div>
                    <div class="text-xs text-gray-500 mt-1">Disponibilité × Performance × Qualité</div>
                  </div>
                </div>

                {/* TRG - Taux de Rendement Global */}
                <div class="bg-gradient-to-br from-emerald-50 to-green-50 p-6 rounded-xl border border-emerald-200">
                  <div class="flex items-center justify-between mb-4">
                    <div>
                      <h4 class="text-lg font-bold text-gray-800">TRG</h4>
                      <p class="text-sm text-gray-600">Taux de Rendement Global</p>
                    </div>
                    <div class="bg-emerald-500 p-2 rounded-lg">
                      <i class="fas fa-globe text-white text-lg"></i>
                    </div>
                  </div>
                  
                  {/* Compteur TRG */}
                  <div class="relative w-32 h-32 mx-auto mb-4">
                    <div class="trg-gauge-container">
                      <svg class="trg-gauge" width="128" height="128" viewBox="0 0 128 128">
                        {/* Fond du compteur */}
                        <circle cx="64" cy="64" r="50" fill="none" stroke="#e5e7eb" stroke-width="8" />
                        {/* Arc de progression */}
                        <circle cx="64" cy="64" r="50" fill="none" stroke="#10b981" stroke-width="8" 
                                stroke-linecap="round" stroke-dasharray="314" stroke-dashoffset="314" 
                                transform="rotate(-90 64 64)" class="trg-progress" />
                        {/* Aiguille */}
                        <line x1="64" y1="64" x2="64" y2="20" stroke="#1f2937" stroke-width="2" 
                              stroke-linecap="round" class="trg-needle" transform-origin="64 64" />
                        {/* Centre */}
                        <circle cx="64" cy="64" r="4" fill="#1f2937" />
                      </svg>
                      {/* Graduations */}
                      <div class="gauge-labels">
                        <span class="gauge-label-0">0</span>
                        <span class="gauge-label-50">50</span>
                        <span class="gauge-label-100">100</span>
                      </div>
                    </div>
                  </div>
                  
                  <div class="text-center">
                    <div class="text-2xl font-bold text-emerald-600" id="trgValue">0.0%</div>
                    <div class="text-xs text-gray-500 mt-1">Performance globale incluant changements</div>
                  </div>
                </div>
              </div>

              {/* Détail des calculs */}
              <div class="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div class="bg-white p-4 rounded-lg shadow-sm border">
                  <div class="flex items-center gap-2 mb-2">
                    <i class="fas fa-clock text-blue-500"></i>
                    <span class="font-semibold text-gray-700">Disponibilité</span>
                  </div>
                  <div class="text-xl font-bold text-blue-600" id="availabilityValue">0.0%</div>
                  <div class="text-xs text-gray-500">Temps utile / Temps ouverture</div>
                </div>
                
                <div class="bg-white p-4 rounded-lg shadow-sm border">
                  <div class="flex items-center gap-2 mb-2">
                    <i class="fas fa-rocket text-orange-500"></i>
                    <span class="font-semibold text-gray-700">Performance</span>
                  </div>
                  <div class="text-xl font-bold text-orange-600" id="performanceValue">0.0%</div>
                  <div class="text-xs text-gray-500">Production réelle / Production théorique</div>
                </div>
                
                <div class="bg-white p-4 rounded-lg shadow-sm border">
                  <div class="flex items-center gap-2 mb-2">
                    <i class="fas fa-shield-alt text-green-500"></i>
                    <span class="font-semibold text-gray-700">Qualité</span>
                  </div>
                  <div class="text-xl font-bold text-green-600" id="qualityValue">0.0%</div>
                  <div class="text-xs text-gray-500">Production conforme / Production totale</div>
                </div>
              </div>
              
              {/* Actions Système - Version compacte */}
              <div class="mt-6 flex flex-wrap gap-3 justify-center">
                <button id="resetBtn" class="bg-red-500 hover:bg-red-600 text-white px-3 py-2 rounded-lg text-sm flex items-center gap-2">
                  <i class="fas fa-eraser"></i>
                  <span>Reset</span>
                </button>
                <button onclick="dashboard.scanAndBlinkDowntimes()" class="bg-yellow-500 hover:bg-yellow-600 text-white px-3 py-2 rounded-lg text-sm flex items-center gap-2">
                  <i class="fas fa-bolt"></i>
                  <span>Test</span>
                </button>
              </div>
            </div>
          </div>

          {/* INDICATEURS CLÉS MODERNES */}
          <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
            <div class="group bg-gradient-to-br from-blue-500 to-blue-600 text-white p-6 rounded-2xl shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-105">
              <div class="flex items-center justify-between">
                <div>
                  <p class="text-blue-100 text-sm font-medium uppercase tracking-wide">Production Totale</p>
                  <p class="text-3xl font-bold mt-2" id="totalProduction">0</p>
                  <div class="flex items-center mt-2 text-blue-200">
                    <i class="fas fa-trending-up mr-1 text-xs"></i>
                    <span class="text-xs">unités</span>
                  </div>
                </div>
                <div class="bg-white/20 p-4 rounded-xl backdrop-blur-sm">
                  <i class="fas fa-boxes text-2xl"></i>
                </div>
              </div>
            </div>

            <div class="group bg-gradient-to-br from-emerald-500 to-green-600 text-white p-6 rounded-2xl shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-105">
              <div class="flex items-center justify-between">
                <div>
                  <p class="text-green-100 text-sm font-medium uppercase tracking-wide">Conformité</p>
                  <p class="text-3xl font-bold mt-2" id="conformityRate">0.0%</p>
                  <div class="flex items-center mt-2 text-green-200">
                    <i class="fas fa-check-circle mr-1 text-xs"></i>
                    <span class="text-xs">qualité</span>
                  </div>
                </div>
                <div class="bg-white/20 p-4 rounded-xl backdrop-blur-sm">
                  <i class="fas fa-shield-alt text-2xl"></i>
                </div>
              </div>
            </div>

            <div class="group bg-gradient-to-br from-red-500 to-rose-600 text-white p-6 rounded-2xl shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-105">
              <div class="flex items-center justify-between">
                <div>
                  <p class="text-red-100 text-sm font-medium uppercase tracking-wide">Temps d'Arrêt</p>
                  <p class="text-3xl font-bold mt-2" id="totalDowntime">900 min</p>
                  <div class="flex items-center mt-2 text-red-200">
                    <i class="fas fa-exclamation-triangle mr-1 text-xs"></i>
                    <span class="text-xs">à optimiser</span>
                  </div>
                </div>
                <div class="bg-white/20 p-4 rounded-xl backdrop-blur-sm">
                  <i class="fas fa-pause-circle text-2xl"></i>
                </div>
              </div>
            </div>

            <div class="group bg-gradient-to-br from-purple-500 to-violet-600 text-white p-6 rounded-2xl shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-105">
              <div class="flex items-center justify-between">
                <div>
                  <p class="text-purple-100 text-sm font-medium uppercase tracking-wide">Efficacité</p>
                  <p class="text-3xl font-bold mt-2" id="efficiency">0.0%</p>
                  <div class="flex items-center mt-2 text-purple-200">
                    <i class="fas fa-rocket mr-1 text-xs"></i>
                    <span class="text-xs">performance</span>
                  </div>
                </div>
                <div class="bg-white/20 p-4 rounded-xl backdrop-blur-sm">
                  <i class="fas fa-tachometer-alt text-2xl"></i>
                </div>
              </div>
            </div>
          </div>

          {/* ÉTAT GLOBAL DE LA LIGNE - DESIGN MODERNE */}
          <div class="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 overflow-hidden">
            <div class="bg-gradient-to-r from-slate-800 to-gray-900 p-6 text-white">
              <div class="flex items-center justify-between">
                <div class="flex items-center space-x-4">
                  <div class="bg-red-500/20 p-3 rounded-xl">
                    <i class="fas fa-heartbeat text-red-400 text-xl animate-pulse"></i>
                  </div>
                  <div>
                    <h2 class="text-xl font-bold">État en Temps Réel de la Ligne de Production</h2>
                    <p class="text-gray-300 text-sm mt-1">Supervision continue des équipements</p>
                  </div>
                </div>
                <div class="flex items-center space-x-2">
                  <div class="w-3 h-3 bg-green-400 rounded-full animate-pulse"></div>
                  <span class="text-sm font-medium">Actif</span>
                </div>
              </div>
            </div>
            <div class="p-6">
              <div id="globalLineStatus" class="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Sera rempli via JavaScript */}
              </div>
            </div>
          </div>

            {/* TABLEAU MODERNE DE PRODUCTION - MASQUÉ PAR DÉFAUT */}
            <div class="modern-table-wrapper" style="display: none;">


              <div class="overflow-x-auto">
                <table class="modern-production-table">
                  <thead>
                    <tr>
                      <th class="center-content">Heure</th>
                      <th class="center-content">Équipe</th>
                      <th class="center-content">
                        <i class="fas fa-keyboard text-blue-400 mr-1"></i>
                        Qté Produite
                      </th>
                      <th class="center-content">
                        <i class="fas fa-keyboard text-green-400 mr-1"></i>
                        Qté Conforme
                      </th>
                      <th class="center-content">
                        <i class="fas fa-calculator text-red-400 mr-1"></i>
                        Rebuts
                      </th>
                      <th class="center-content">
                        <i class="fas fa-clock text-orange-400 mr-1"></i>
                        Temps d'Arrêt
                      </th>
                      <th class="center-content">
                        <i class="fas fa-keyboard text-gray-400 mr-1"></i>
                        Commentaire
                      </th>
                      <th class="center-content">
                        <i class="fas fa-robot text-purple-400 mr-1"></i>
                        Suggestions IA
                      </th>
                      <th class="center-content">
                        <i class="fas fa-heartbeat text-red-400 mr-1"></i>
                        État Ligne
                      </th>
                      <th class="center-content">Actions</th>
                    </tr>
                  </thead>
                  <tbody id="productionTableBody">
                    {/* Sera rempli via JavaScript */}
                  </tbody>
                </table>
              </div>
            </div>

          {/* GRAPHIQUE DE PRODUCTION - PLEINE LARGEUR */}
          <div class="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 overflow-hidden">
            <div class="bg-gradient-to-r from-emerald-500 to-green-600 p-6 text-white">
              <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div class="flex items-center space-x-4">
                  <div class="bg-white/20 p-3 rounded-xl flex-shrink-0">
                    <i class="fas fa-chart-line text-2xl"></i>
                  </div>
                  <div class="min-w-0">
                    <h3 class="text-xl lg:text-2xl font-bold">Évolution de la Production</h3>
                    <p class="text-green-100 text-sm mt-1">Analyse des tendances et performances en temps réel</p>
                  </div>
                </div>
                <div class="flex items-center gap-3 flex-shrink-0">
                  <div class="flex items-center gap-2 bg-white/10 px-3 py-2 rounded-lg whitespace-nowrap">
                    <div class="w-3 h-3 bg-green-300 rounded-full animate-pulse flex-shrink-0"></div>
                    <span class="font-medium text-sm">Temps réel</span>
                  </div>
                  <div class="flex items-center gap-2 bg-white/10 px-3 py-2 rounded-lg whitespace-nowrap">
                    <i class="fas fa-expand-arrows-alt text-sm flex-shrink-0"></i>
                    <span class="text-sm">Vue étendue</span>
                  </div>
                </div>
              </div>
            </div>
            <div class="p-8">
              <div class="relative h-96 overflow-hidden">
                <canvas id="productionChart" class="absolute inset-0 w-full h-full"></canvas>
              </div>
            </div>
          </div>

          {/* SECTION ANALYSES SECONDAIRES */}
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* ANALYSE DES ARRÊTS */}
            <div class="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 overflow-hidden">
              <div class="bg-gradient-to-r from-amber-500 to-orange-600 p-4 text-white">
                <div class="flex items-center space-x-3">
                  <div class="bg-white/20 p-2 rounded-lg">
                    <i class="fas fa-exclamation-triangle text-lg"></i>
                  </div>
                  <div>
                    <h3 class="text-lg font-bold">Top 3 Arrêts les Plus Critiques</h3>
                    <p class="text-orange-100 text-sm">Incidents nécessitant une attention immédiate</p>
                  </div>
                </div>
              </div>
              <div class="p-6">
                <div id="topDowntimes">
                  {/* Sera rempli via JavaScript */}
                </div>
              </div>
            </div>

            {/* ALERTES ET ACTIONS */}
            <div class="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 overflow-hidden">
              <div class="bg-gradient-to-r from-blue-500 to-indigo-600 p-4 text-white">
                <div class="flex items-center space-x-3">
                  <div class="bg-white/20 p-2 rounded-lg">
                    <i class="fas fa-bell text-lg"></i>
                  </div>
                  <div>
                    <h3 class="text-lg font-bold">Alertes Prioritaires</h3>
                    <p class="text-blue-100 text-sm">Notifications prioritaires</p>
                  </div>
                </div>
              </div>
              <div class="p-6">
                <div id="priorityAlertsContainer" class="space-y-4">
                  <div class="flex items-center space-x-3 p-3 bg-green-50 rounded-lg border-l-4 border-green-400">
                    <i class="fas fa-check-circle text-green-500"></i>
                    <span class="text-green-800 font-medium">Aucune alerte critique</span>
                  </div>
                  

                </div>
              </div>
            </div>
          </div>
          </div>
        </main>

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

        {/* Modal de Justification des Arrêts - Sélection Équipement */}
        <div id="downtimeJustificationModal" class="fixed inset-0 bg-black bg-opacity-50 hidden z-50">
          <div class="flex items-center justify-center min-h-screen p-4">
            <div class="bg-white rounded-lg max-w-3xl w-full p-6">
              <div class="flex items-center justify-between mb-4">
                <h3 class="text-lg font-semibold" id="downtimeModalTitle">
                  <i class="fas fa-tools text-orange-500 mr-2"></i>
                  Justifier l'arrêt
                </h3>
                <button onclick="dashboard.closeDowntimeJustification()" class="text-gray-500 hover:text-gray-700">
                  <i class="fas fa-times text-xl"></i>
                </button>
              </div>
              
              <p class="text-sm text-gray-600 mb-4">
                Sélectionnez l'équipement concerné par l'arrêt :
              </p>
              
              <div id="equipmentCategories" class="grid grid-cols-2 md:grid-cols-3 gap-3">
                {/* Sera rempli dynamiquement via JavaScript */}
              </div>
            </div>
          </div>
        </div>

        {/* Modal de Sélection des Causes d'Arrêt */}
        <div id="downtimeCausesModal" class="fixed inset-0 bg-black bg-opacity-50 hidden z-50">
          <div class="flex items-center justify-center min-h-screen p-4">
            <div class="bg-white rounded-lg max-w-2xl w-full max-h-[85vh] flex flex-col">
              <div class="p-4 border-b bg-gradient-to-r from-orange-500 to-red-500 text-white flex items-center justify-between">
                <div>
                  <h3 class="text-lg font-semibold">
                    <i class="fas fa-exclamation-triangle mr-2"></i>
                    Causes d'arrêt
                  </h3>
                  <p class="text-sm opacity-90 mt-1">
                    Équipement : <span id="causesModalEquipment" class="font-semibold"></span>
                  </p>
                </div>
                <button onclick="dashboard.closeCausesModal()" class="text-white hover:text-gray-200">
                  <i class="fas fa-times text-xl"></i>
                </button>
              </div>
              
              <div class="flex-1 overflow-y-auto p-4">
                <div id="causesList" class="space-y-2">
                  {/* Sera rempli dynamiquement via JavaScript */}
                </div>
              </div>
              
              <div class="p-4 border-t bg-gray-50">
                <button onclick="dashboard.backToEquipmentSelection()" 
                        class="w-full bg-gray-500 text-white py-2 px-4 rounded-lg hover:bg-gray-600 flex items-center justify-center gap-2">
                  <i class="fas fa-arrow-left"></i>
                  Retour à la sélection d'équipement
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* DIAGNOSTIC IA HYBRIDE - RAPIDE + DIALOGUE INTELLIGENT */}
        <div id="smartDiagnosticModal" class="fixed inset-0 bg-black bg-opacity-50 hidden z-50">
          <div class="flex items-center justify-center min-h-screen p-4">
            <div class="bg-white rounded-lg max-w-2xl w-full max-h-[85vh] flex flex-col">
              {/* En-tête dynamique */}
              <div id="diagnosticHeader" class="p-4 border-b bg-gradient-to-r from-blue-500 to-purple-500 text-white">
                <div class="flex items-center justify-between">
                  <h3 class="text-lg font-semibold flex items-center gap-2">
                    <i class="fas fa-robot"></i>
                    <span id="diagnosticTitle">Diagnostic IA</span> - <span id="diagnosticHour">--:--</span>
                  </h3>
                  <button id="closeDiagnosticModal" class="text-white hover:text-gray-200 p-1">
                    <i class="fas fa-times"></i>
                  </button>
                </div>
                <p class="text-sm mt-1 opacity-90" id="diagnosticSubtitle">Analyse intelligente du problème</p>
              </div>
              
              {/* Zone principale adaptative */}
              <div class="flex-1 overflow-hidden">
                
                {/* MODE 1: Diagnostic Rapide */}
                <div id="quickMode" class="p-6 h-full">
                  <div id="quickDiagnosticContent">
                    {/* Solutions instantanées */}
                  </div>
                  
                  {/* Actions rapides */}
                  <div class="flex gap-3 mt-6">
                    <button id="solutionAppliedBtn" 
                            class="flex-1 bg-green-500 text-white py-3 px-4 rounded-lg hover:bg-green-600 font-semibold">
                      <i class="fas fa-check mr-2"></i>
                      Problème Résolu
                    </button>
                    <button id="needMoreInfoBtn" 
                            class="flex-1 bg-blue-500 text-white py-3 px-4 rounded-lg hover:bg-blue-600 font-semibold">
                      <i class="fas fa-comments mr-2"></i>
                      Expliquer le Problème
                    </button>
                  </div>
                </div>

                {/* MODE 2: Dialogue Intelligent */}
                <div id="chatMode" class="hidden h-full flex flex-col">
                  {/* Zone de conversation */}
                  <div class="flex-1 p-4 overflow-y-auto bg-gray-50" id="chatMessages">
                    <div class="space-y-3" id="chatMessagesList">
                      {/* Messages de dialogue */}
                    </div>
                  </div>
                  
                  {/* Zone de saisie optimisée */}
                  <div class="p-4 border-t bg-white">
                    <div class="flex gap-2">
                      <input type="text" 
                             id="chatInput" 
                             class="flex-1 border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500" 
                             placeholder="Décrivez ce qui se passe exactement..."
                             maxlength="200" />
                      <button id="sendChatMessage" 
                              class="bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600">
                        <i class="fas fa-paper-plane"></i>
                      </button>
                    </div>
                    
                    {/* Boutons de réponse rapide */}
                    <div id="quickAnswers" class="flex gap-2 mt-2 flex-wrap">
                      {/* Boutons générés dynamiquement selon le contexte */}
                    </div>
                    
                    <div class="flex justify-between items-center mt-2">
                      <button id="backToQuickMode" class="text-sm text-blue-600 hover:text-blue-800">
                        ← Retour diagnostic rapide
                      </button>
                      <span class="text-xs text-gray-500">
                        <span id="chatCharCount">0</span>/200
                      </span>
                    </div>
                  </div>
                </div>
                
              </div>
              
              {/* Zone d'aide d'urgence (toujours disponible) */}
              <div id="emergencyHelp" class="hidden p-4 bg-red-50 border-t border-red-200">
                <h4 class="font-semibold text-red-800 mb-2">
                  🚨 Contacts d'Urgence
                </h4>
                <div class="grid grid-cols-3 gap-2">
                  <button class="p-2 bg-white border border-red-300 rounded text-sm hover:bg-red-50">
                    📞 Maintenance<br/>Poste 2345
                  </button>
                  <button class="p-2 bg-white border border-red-300 rounded text-sm hover:bg-red-50">
                    👨‍🔧 Production<br/>Poste 1234
                  </button>
                  <button class="p-2 bg-white border border-red-300 rounded text-sm hover:bg-red-50">
                    🚨 Urgence<br/>Poste 9999
                  </button>
                </div>
              </div>
              
            </div>
          </div>
        </div>

        {/* Modal Tableau Détaché */}
        <div id="detachedTableModal" class="fixed inset-0 bg-black bg-opacity-50 hidden z-50">
          <div class="flex items-center justify-center min-h-screen p-4">
            <div class="bg-white rounded-lg w-full h-[90vh] max-w-[95vw] flex flex-col">
              <div class="p-4 border-b bg-gradient-to-r from-purple-500 to-blue-500 text-white flex items-center justify-between">
                <h3 class="text-lg font-semibold flex items-center gap-2">
                  <i class="fas fa-table"></i>
                  Tableau de Production - Vue Détachée
                </h3>
                <div class="flex items-center gap-2">
                  <button id="minimizeTableBtn" class="text-white hover:text-gray-200 p-2" title="Réduire">
                    <i class="fas fa-window-minimize"></i>
                  </button>
                  <button id="closeDetachedTableBtn" class="text-white hover:text-gray-200 p-2" title="Fermer">
                    <i class="fas fa-times text-xl"></i>
                  </button>
                </div>
              </div>
              <div class="flex-1 overflow-auto p-4" id="detachedTableContent">
                {/* Le contenu du tableau sera cloné ici */}
              </div>
            </div>
          </div>
        </div>

        {/* Mini fenêtre réduite */}
        <div id="minimizedTableWindow" class="fixed bottom-4 right-4 bg-white rounded-lg shadow-2xl hidden z-50" style="width: 300px;">
          <div class="p-3 bg-gradient-to-r from-purple-500 to-blue-500 text-white flex items-center justify-between rounded-t-lg cursor-move" id="minimizedTableHeader">
            <span class="text-sm font-semibold flex items-center gap-2">
              <i class="fas fa-table"></i>
              Tableau de Production
            </span>
            <div class="flex items-center gap-2">
              <button id="restoreTableBtn" class="text-white hover:text-gray-200" title="Restaurer">
                <i class="fas fa-window-restore"></i>
              </button>
              <button id="closeMinimizedTableBtn" class="text-white hover:text-gray-200" title="Fermer">
                <i class="fas fa-times"></i>
              </button>
            </div>
          </div>
          <div class="p-3 text-sm text-gray-600">
            Tableau masqué. Cliquez sur <i class="fas fa-window-restore"></i> pour restaurer.
          </div>
        </div>

        {/* Modal Rapport AIC */}
        <div id="reportModal" class="fixed inset-0 bg-black bg-opacity-50 hidden z-50">
          <div class="flex items-center justify-center min-h-screen p-4">
            <div class="bg-white rounded-lg w-full max-w-4xl max-h-[90vh] overflow-y-auto flex flex-col">
              <div class="p-6 border-b bg-gradient-to-r from-purple-500 to-blue-500 text-white flex items-center justify-between">
                <h3 class="text-xl font-semibold flex items-center gap-2">
                  <i class="fas fa-file-pdf"></i>
                  Rapport AIC - Amélioration Continue Industrielle
                </h3>
                <button id="closeReportModal" class="text-white hover:text-gray-200 p-1">
                  <i class="fas fa-times"></i>
                </button>
              </div>
              
              <div class="p-6 flex-1">
                <div id="reportContent" class="space-y-6">
                  {/* Le contenu sera généré dynamiquement */}
                </div>
                
                <div class="flex gap-4 mt-6 pt-6 border-t">
                  <button id="downloadReportPDF" class="bg-red-500 hover:bg-red-600 text-white px-6 py-3 rounded-lg flex items-center gap-2 font-medium">
                    <i class="fas fa-download"></i>
                    Télécharger PDF
                  </button>
                  <button id="emailReport" class="bg-blue-500 hover:bg-blue-600 text-white px-6 py-3 rounded-lg flex items-center gap-2 font-medium">
                    <i class="fas fa-envelope"></i>
                    Envoyer par Email
                  </button>
                  <button id="printReport" class="bg-gray-500 hover:bg-gray-600 text-white px-6 py-3 rounded-lg flex items-center gap-2 font-medium">
                    <i class="fas fa-print"></i>
                    Imprimer
                  </button>
                </div>
              </div>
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
    // Créer l'entrée vierge avec valeurs à zéro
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

// Réinitialiser les données de production pour une date
app.post('/api/production/reset/:date', async (c) => {
  const { DB } = c.env
  const date = c.req.param('date')
  
  try {
    // Réinitialiser toutes les données pour la date donnée
    const result = await DB.prepare(`
      UPDATE production_data 
      SET 
        quantity_produced = 0,
        quantity_compliant = 0,
        downtime_minutes = 60,
        operator_comment = '',
        updated_at = CURRENT_TIMESTAMP
      WHERE production_date = ?
    `).bind(date).run()
    
    return c.json({
      success: true,
      message: `${result.changes} enregistrements réinitialisés pour le ${date}`,
      rowsAffected: result.changes
    })
  } catch (error) {
    console.error('Erreur réinitialisation:', error)
    return c.json({
      success: false,
      error: error.message
    }, 500)
  }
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
  
  // SYSTÈME EXPERT OBLIGATOIREMENT INTELLIGENT - TROUVE TOUJOURS UNE SOLUTION
  const generateFallbackSuggestion = (comment, downtime, startTime, endTime) => {
    const commentLower = (comment || '').toLowerCase()
    const [startHour] = startTime.split(':').map(Number)
    
    // ANALYSE MULTI-FACTORIELLE OBLIGATOIRE
    let suggestion = null
    
    // 1. ANALYSE DU COMMENTAIRE OPÉRATEUR (Base de connaissances étendue)
    const keywordAnalysis = {
      // Équipement de remplissage et bouchage
      'remplissage': {
        keywords: ['bec', 'remplissage', 'buse', 'tube', 'casser', 'cassé', 'bouchage', 'bouché', 'déboucher'],
        cause: 'Dysfonctionnement ligne de remplissage',
        solution: 'Purge complète + nettoyage buse + contrôle pression',
        action: 'Arrêter ligne, démonter bec, nettoyer solvant, remonter, test'
      },
      // Machines et mélange
      'melange': {
        keywords: ['mélangeur', 'mélange', 'mixer', 'agitation', 'émulsion', 'phase', 'viscos'],
        cause: 'Problème de mélange/émulsification',
        solution: 'Contrôler vitesse agitation + température + ordre incorporation',
        action: 'Vérifier paramètres mélange et ajuster température émulsion'
      },
      // Matières et approvisionnement
      'logistique': {
        keywords: ['matière', 'attente', 'stock', 'appro', 'commande', 'manque', 'rupture', 'livraison'],
        cause: 'Rupture approvisionnement matière première',
        solution: 'Mise en place buffer stock + alerte préventive automatique',
        action: 'Contacter magasinier URGENT + prévoir stock sécurité'
      },
      // Étiquetage et conditionnement
      'etiquetage': {
        keywords: ['étiquette', 'etiquette', 'étiq', 'label', 'marquage', 'code', 'impression', 'trace'],
        cause: 'Défaillance système étiquetage/codage',
        solution: 'Nettoyer tête impression + vérifier stock étiquettes',
        action: 'Nettoyer capteurs, changer ruban, réaligner tête impression'
      },
      // Qualité et contrôles
      'qualite': {
        keywords: ['qualité', 'contrôle', 'défaut', 'ph', 'densité', 'couleur', 'odeur', 'aspect', 'texture'],
        cause: 'Non-conformité qualité produit',
        solution: 'Analyse immédiate + ajustement formulation si nécessaire',
        action: 'Prélèvement échantillon + mesures pH/densité + validation'
      },
      // Nettoyage et maintenance
      'maintenance': {
        keywords: ['nettoyage', 'cip', 'lavage', 'maintenance', 'panne', 'répar', 'entretien'],
        cause: 'Opération maintenance/nettoyage programmée',
        solution: 'Optimisation planning maintenance + réduction temps CIP',
        action: 'Vérifier cycle nettoyage complet avant redémarrage production'
      },
      // Température et process
      'thermique': {
        keywords: ['température', 'temp', 'chauffage', 'refroidissement', 'thermal', 'étuve', 'etuveuse'],
        cause: 'Dérive paramètres thermiques process',
        solution: 'Recalibrage sondes + contrôle régulation température',
        action: 'Mesurer température manuelle + ajuster consignes automate'
      },
      // Réglages et paramètres
      'reglage': {
        keywords: ['réglage', 'règlag', 'paramètre', 'capot', 'débit', 'pression', 'vitesse', 'cadence'],
        cause: 'Dérèglement machine - paramètres non optimaux',
        solution: 'Retour standards réglages + formation opérateurs',
        action: 'Rappel régleur + check-list validation paramètres'
      }
    }
    
    // 2. RECHERCHE DE CORRESPONDANCE DANS BASE DE CONNAISSANCES
    for (const [category, data] of Object.entries(keywordAnalysis)) {
      if (data.keywords.some(keyword => commentLower.includes(keyword))) {
        suggestion = {
          cause: data.cause,
          solution: data.solution,
          action: data.action,
          category: category
        }
        break
      }
    }
    
    // 3. ANALYSE CONTEXTUELLE SI AUCUN MATCH DIRECT
    if (!suggestion) {
      // Analyse selon l'heure (équipes et contexte)
      if (startHour >= 5 && startHour < 6) {
        suggestion = {
          cause: 'Démarrage équipe matin - mise en route ligne',
          solution: 'Standardiser procédure démarrage + check-list équipe',
          action: 'Vérifier tous paramètres machine avant démarrage production',
          category: 'demarrage'
        }
      } else if (startHour >= 12 && startHour < 14) {
        suggestion = {
          cause: 'Changement équipe - transmission consignes',
          solution: 'Améliorer transmission d\'informations entre équipes',
          action: 'Brief changement équipe + vérification état ligne',
          category: 'changement_equipe'
        }
      } else if (startHour >= 20) {
        suggestion = {
          cause: 'Fin d\'équipe - arrêt et nettoyage préparatoire',
          solution: 'Optimiser procédures fin de poste',
          action: 'Nettoyage ligne + préparation équipe suivante',
          category: 'fin_equipe'
        }
      }
    }
    
    // 4. ANALYSE DURÉE D'ARRÊT POUR AFFINEMENT
    if (!suggestion) {
      if (downtime <= 5) {
        suggestion = {
          cause: 'Micro-arrêt technique - bourrage ou blocage mineur',
          solution: 'Identifier cause récurrente + action préventive',
          action: 'Déblocage immédiat + contrôle guidage produit',
          category: 'micro_arret'
        }
      } else if (downtime <= 15) {
        suggestion = {
          cause: 'Arrêt court - intervention opérateur standard',
          solution: 'Formation opérateur autonomie + outillage adapté',
          action: 'Intervention rapide + vérification bon fonctionnement',
          category: 'arret_court'
        }
      } else if (downtime <= 30) {
        suggestion = {
          cause: 'Arrêt moyen - problème technique nécessitant intervention',
          solution: 'Diagnostic approfondi + pièces de rechange disponibles',
          action: 'Appeler technicien + diagnostic système complet',
          category: 'arret_moyen'
        }
      } else {
        suggestion = {
          cause: 'ARRÊT LONG - Panne majeure ou maintenance lourde',
          solution: 'Plan d\'urgence + analyse défaillance + actions correctives',
          action: 'ESCALADE: Responsable production + maintenance URGENTE',
          category: 'arret_long'
        }
      }
    }
    
    // 5. ENRICHISSEMENT SELON DURÉE (TOUJOURS APPLIQUÉ)
    if (downtime > 30) {
      suggestion.action = `🚨 CRITIQUE: ${suggestion.action} - Impacter TRS significativement`
    } else if (downtime > 15) {
      suggestion.action = `⚠️ PRIORITAIRE: ${suggestion.action} - Surveiller récurrence`
    } else if (downtime > 5) {
      suggestion.action = `📋 STANDARD: ${suggestion.action} - Action corrective immédiate`
    } else {
      suggestion.action = `⚡ RAPIDE: ${suggestion.action} - Micro-intervention`
    }
    
    // 6. CALCUL IMPACT ET RECOMMANDATIONS ADDITIONNELLES
    const produitsPerdus = Math.round(downtime * 40) // 40 produits/minute théorique
    const impactTRS = ((downtime / 60) * 100).toFixed(1)
    
    // 7. GÉNÉRATION RÉPONSE STRUCTURÉE OBLIGATOIRE
    return `
ARRÊT : ${Math.round(downtime)} minutes (${startTime}–${endTime})
Commentaire opérateur : "${comment || 'Aucun commentaire'}"
📊 Impact : ${produitsPerdus} produits perdus | TRS -${impactTRS}%

• CAUSE PROBABLE : ${suggestion.cause}

• SOLUTION CORRECTIVE : ${suggestion.solution}

• ACTION RAPIDE OPÉRATEUR : ${suggestion.action}

• PRÉVENTION : ${suggestion.category === 'remplissage' ? 'Contrôle quotidien buses + maintenance préventive' : 
                suggestion.category === 'logistique' ? 'Stock sécurité + kanban automatique' :
                suggestion.category === 'qualite' ? 'Autocontrôles renforcés + SPC temps réel' :
                suggestion.category === 'maintenance' ? 'Planning optimisé + maintenance conditionnelle' :
                'Formation équipe + procédures standardisées'}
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
