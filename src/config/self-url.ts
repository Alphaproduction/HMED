/** Resolution de l'URL publique configuree (mode web uniquement ; stub en build desktop). */
export interface SelfUrlEnv {
  SELF_URL?: string
}

export function resolveSelfUrl(env: SelfUrlEnv | undefined): string | undefined {
  const raw = env?.SELF_URL
  if (typeof raw !== 'string') return undefined
  const trimmed = raw.trim()
  return trimmed.length > 0 ? trimmed : undefined
}
