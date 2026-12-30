import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { seriesAccess, seriesMembers, user as users } from '../../../db/schema'
import { parseId, requireRole } from '../../../services/access'
import { ensureModerator, lockSeries } from '../../../services/moderation'
import { requireUser } from '../../../utils/auth'
import { publish } from '../../../utils/bus'
import { useDb } from '../../../utils/db'

// Fügt ein Konto per E-Mail hinzu; ein Mitglied (userId) bekommt eine andere Rolle oder wird entfernt (role: null)
const body = z.union([
  z.object({ email: z.email(), role: z.enum(['moderator', 'invited', 'informed']) }),
  z.object({ userId: z.string(), role: z.enum(['moderator', 'invited', 'informed']).nullable() }),
])

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const seriesId = parseId(getRouterParam(event, 'id'))
  const input = await readValidatedBody(event, body.parse)
  await useDb().transaction(async (tx) => {
    await requireRole(tx, seriesId, user.id, 'moderator')
    await lockSeries(tx, seriesId)
    await publish(tx, { kind: 'changed', seriesId })
    let userId: string
    if ('userId' in input) {
      // nur bestehende Mitglieder, neue kommen ausschließlich über die E-Mail-Adresse dazu
      await requireRole(tx, seriesId, input.userId)
      userId = input.userId
    }
    else {
      const [found] = await tx.select({ id: users.id }).from(users).where(eq(users.email, input.email.toLowerCase()))
      if (!found) throw createError({ statusCode: 404, statusMessage: 'Kein Konto mit dieser E-Mail-Adresse' })
      userId = found.id
    }
    if (input.role === null) {
      await tx.delete(seriesMembers).where(and(eq(seriesMembers.seriesId, seriesId), eq(seriesMembers.userId, userId)))
    }
    else {
      await tx.insert(seriesMembers).values({ seriesId, userId, role: input.role })
        .onConflictDoUpdate({ target: [seriesMembers.seriesId, seriesMembers.userId], set: { role: input.role } })
    }
    // Eine Gruppe mit höherer Rolle ließe die Änderung ins Leere laufen
    const [now] = await tx.select({ role: seriesAccess.role }).from(seriesAccess)
      .where(and(eq(seriesAccess.seriesId, seriesId), eq(seriesAccess.userId, userId)))
    if ((now?.role ?? null) !== input.role) {
      throw createError({ statusCode: 409, statusMessage: 'Die Rolle kommt aus einer Gruppe und lässt sich nur dort ändern' })
    }
    await ensureModerator(tx, seriesId)
  })
  return { ok: true }
})
