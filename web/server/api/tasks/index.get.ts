import { and, asc, eq } from 'drizzle-orm'
import { items, meetingSeries, seriesMembers, topics } from '../../db/schema'
import { requireUser } from '../../utils/auth'
import { useDb } from '../../utils/db'

// Offene Aufgaben der angemeldeten Person aus Serien, in denen sie (noch) Mitglied ist
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  return useDb().select({ id: items.id, text: items.text, due: items.due, series: meetingSeries.name })
    .from(items)
    .innerJoin(topics, eq(topics.id, items.topicId))
    .innerJoin(meetingSeries, eq(meetingSeries.id, topics.seriesId))
    .innerJoin(seriesMembers, and(eq(seriesMembers.seriesId, topics.seriesId), eq(seriesMembers.userId, user.id)))
    .where(and(eq(items.assigneeId, user.id), eq(items.kind, 'task'), eq(items.done, false)))
    .orderBy(asc(items.due), asc(items.position))
})
