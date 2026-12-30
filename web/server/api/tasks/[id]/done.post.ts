import { and, eq, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { items, minutes, topics } from '../../../db/schema'
import { notFound, parseId, requireRole } from '../../../services/access'
import { requireUser } from '../../../utils/auth'
import { publish } from '../../../utils/bus'
import { useDb } from '../../../utils/db'

// done: false nimmt ein versehentliches Erledigen zurück
const body = z.object({ done: z.boolean().default(true) })

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const id = parseId(getRouterParam(event, 'id'))
  const { done } = await readValidatedBody(event, body.parse)
  await useDb().transaction(async (tx) => {
    const [row] = await tx.select({ item: items, seriesId: topics.seriesId }).from(items)
      .innerJoin(topics, eq(topics.id, items.topicId))
      .where(and(eq(items.id, id), eq(items.assigneeId, user.id), eq(items.kind, 'task')))
    if (!row) throw notFound()
    await requireRole(tx, row.seriesId, user.id)
    if (row.item.done === done) return
    await publish(tx, { kind: 'changed', seriesId: row.seriesId })
    // Sperre wie beim Abschluss; ohne Entwurf gilt die Aufgabe als zwischen den Sitzungen erledigt
    const [draft] = await tx.select({ id: minutes.id }).from(minutes)
      .where(and(eq(minutes.seriesId, row.seriesId), isNull(minutes.finalizedAt))).for('update')
    await tx.update(items).set({ done, doneInMinute: done ? draft?.id ?? null : null, doneAt: done ? new Date() : null }).where(eq(items.id, id))
  })
  return { ok: true }
})
