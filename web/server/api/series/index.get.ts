import { and, asc, desc, eq, inArray } from 'drizzle-orm'
import { meetingSeries, minutes, seriesMembers } from '../../db/schema'
import { requireUser } from '../../utils/auth'
import { useDb } from '../../utils/db'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const db = useDb()
  const series = await db.select({ id: meetingSeries.id, project: meetingSeries.project, name: meetingSeries.name, role: seriesMembers.role })
    .from(meetingSeries)
    .innerJoin(seriesMembers, and(eq(seriesMembers.seriesId, meetingSeries.id), eq(seriesMembers.userId, user.id)))
    .orderBy(asc(meetingSeries.name))
  const all = series.length
    ? await db.select({ seriesId: minutes.seriesId, date: minutes.date, finalizedAt: minutes.finalizedAt }).from(minutes)
        .where(inArray(minutes.seriesId, series.map(s => s.id))).orderBy(desc(minutes.date))
    : []
  return series.map((s) => {
    const last = all.find(m => m.seriesId === s.id && (s.role !== 'informed' || m.finalizedAt))
    return { ...s, lastDate: last?.date ?? null, draft: Boolean(last && !last.finalizedAt) }
  })
})
