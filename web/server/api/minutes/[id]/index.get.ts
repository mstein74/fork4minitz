import { asc, desc, eq } from 'drizzle-orm'
import { meetingSeries, minutes, seriesMembers, user as users } from '../../../db/schema'
import { notFound, parseId, requireRole } from '../../../services/access'
import { draftView } from '../../../services/view'
import { requireUser } from '../../../utils/auth'
import { useDb } from '../../../utils/db'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const db = useDb()
  const [minute] = await db.select().from(minutes).where(eq(minutes.id, parseId(getRouterParam(event, 'id'))))
  if (!minute) throw notFound()
  const role = await requireRole(db, minute.seriesId, user.id)
  if (role === 'informed' && !minute.finalizedAt) throw notFound()

  const [series] = await db.select().from(meetingSeries).where(eq(meetingSeries.id, minute.seriesId))
  const members = await db.select({ id: users.id, name: users.name, role: seriesMembers.role }).from(seriesMembers)
    .innerJoin(users, eq(users.id, seriesMembers.userId))
    .where(eq(seriesMembers.seriesId, minute.seriesId)).orderBy(asc(users.name))
  const dates = await db.select({ id: minutes.id, date: minutes.date, finalizedAt: minutes.finalizedAt }).from(minutes)
    .where(eq(minutes.seriesId, minute.seriesId)).orderBy(desc(minutes.date))

  return {
    view: minute.snapshot ?? await draftView(db, minute),
    series: { id: series!.id, name: series!.name, project: series!.project },
    members,
    finalized: Boolean(minute.finalizedAt),
    canEdit: role === 'moderator',
    canReopen: role === 'moderator' && Boolean(minute.finalizedAt) && dates[0]?.id === minute.id,
    others: dates.filter(d => d.id !== minute.id && (role !== 'informed' || d.finalizedAt)).map(d => ({ id: d.id, date: d.date })),
  }
})
