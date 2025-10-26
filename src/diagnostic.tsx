// Endpoint de diagnostic v2.3.17
import { Hono } from 'hono'

export const diagnosticRoutes = new Hono()

diagnosticRoutes.get('/api/diagnostic/version', async (c) => {
  try {
    // Récupérer le fichier d1-session.js via fetch
    const response = await fetch('http://localhost:3000/static/utils/d1-session.js')
    const content = await response.text()
    
    // Vérifier arrow function
    const hasArrowFunction = /fetch\s*=\s*async\s*\(url,\s*options\s*=\s*\{\}\)\s*=>/.test(content)
    
    // Vérifier window.fetch
    const hasWindowFetch = /await\s+window\.fetch\(url/.test(content)
    
    // Vérifier marker v2.3.17
    const hasV2317 = content.includes('v2.3.17')
    
    // Extraire la ligne fetch (premières 100 caractères)
    const fetchMatch = content.match(/fetch\s*=?\s*async.*?\{/)
    const fetchLine = fetchMatch ? fetchMatch[0].substring(0, 100) : 'NOT FOUND'
    
    const currentTimestamp = Date.now()
    const userReportedTimestamp = 1761495642514
    const minutesDiff = Math.floor((currentTimestamp - userReportedTimestamp) / 1000 / 60)
    
    return c.json({
      version: 'v2.3.17',
      serverTimestamp: currentTimestamp,
      checks: {
        arrowFunction: hasArrowFunction,
        windowFetch: hasWindowFetch,
        v2317Marker: hasV2317
      },
      fetchDefinition: fetchLine,
      fileSize: content.length,
      allCorrect: hasArrowFunction && hasWindowFetch && hasV2317,
      cacheWarning: {
        userReportedTimestamp: userReportedTimestamp,
        minutesSinceUserVersion: minutesDiff,
        message: minutesDiff > 10 ? 
          `⚠️ Votre navigateur utilise une version d'il y a ${minutesDiff} minutes. Videz le cache!` :
          '✅ Votre version semble récente'
      }
    })
  } catch (error) {
    return c.json({
      error: String(error),
      message: 'Erreur lecture fichier'
    }, 500)
  }
})
