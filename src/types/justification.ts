/** Forme d'une justification d'arret envoyee par le client. */
export interface JustificationInput {
  equipment?: string
  category?: string
  cause?: string
  reason?: string
  duration?: number
  priority?: string
  status?: string
  type?: string
  impactTRS?: boolean | number
  impactTRG?: boolean | number
}
