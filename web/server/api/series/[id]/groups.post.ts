import { and, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { seriesGroups } from '../../../db/schema'
import { parseId, requireRole } from '../../../services/access'
import { ensureModerator, lockSeries } from '../../../services/moderation'
import { requireUser } from '../../../utils/auth'
import { publish } from '../../../utils/bus'
import { useDb } from '../../../utils/db'

// Gibt einer AD-Gruppe eine Rolle in der Serie oder nimmt sie wieder (role: null)
const body = z.object({ name: z.string().trim().min(1).max(256), role: z.enum(['moderator', 'invited', 'informed']).nullable() })

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const seriesId = parseId(getRouterParam(event, 'id'))
  const { name, role } = await readValidatedBody(event, body.parse)
  await useDb().transaction(async (tx) => {
    await requireRole(tx, seriesId, user.id, 'moderator')
    await lockSeries(tx, seriesId)
    // Gruppennamen unterscheiden wie im AD nicht zwischen Groß- und Kleinschreibung
    await tx.delete(seriesGroups).where(and(eq(seriesGroups.seriesId, seriesId), eq(sql`lower(${seriesGroups.name})`, name.toLowerCase())))
    if (role) await tx.insert(seriesGroups).values({ seriesId, name, role })
    await ensureModerator(tx, seriesId)
    await publish(tx, { kind: 'changed', seriesId })
  })
  return { ok: true }
})
