/**
 * Gestion centralisee des erreurs serveur - H-MED
 * Le detail complet (message, pile) reste dans les logs serveur.
 * Le client ne recoit qu'un message generique et un code HTTP.
 */
import type { Context, ErrorHandler } from 'hono'

export function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export function logServerError(c: Context, error: unknown): void {
  const detail = error instanceof Error ? (error.stack || error.message) : String(error)
  console.error(`[ERREUR SERVEUR] ${c.req.method} ${c.req.path}: ${detail}`)
}

export function serverError(
  c: Context,
  error: unknown,
  status: 400 | 401 | 403 | 404 | 409 | 429 | 500 | 503 = 500
): Response {
  logServerError(c, error)
  const message = status === 503
    ? 'Service temporairement indisponible'
    : status >= 500
      ? 'Erreur interne du serveur'
      : 'Requete invalide'
  return c.json({ success: false, error: message }, status)
}

export const onError: ErrorHandler = (err, c) => serverError(c, err, 500)
