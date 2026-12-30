import { and, eq } from 'drizzle-orm'
import { meetingSeries, seriesAccess } from '../db/schema'
import type { Tx } from './access'

// Änderungen an Mitgliedern und Gruppen einer Serie laufen nacheinander
export async function lockSeries(tx: Tx, seriesId: string) {
  await tx.select({ id: meetingSeries.id }).from(meetingSeries).where(eq(meetingSeries.id, seriesId)).for('update')
}

// Nach der Änderung muss noch jemand moderieren, direkt oder über eine Gruppe
export async function ensureModerator(tx: Tx, seriesId: string) {
  const [moderator] = await tx.select().from(seriesAccess)
    .where(and(eq(seriesAccess.seriesId, seriesId), eq(seriesAccess.role, 'moderator'))).limit(1)
  if (!moderator) throw createError({ statusCode: 409, statusMessage: 'Eine Serie braucht eine Moderation' })
}
