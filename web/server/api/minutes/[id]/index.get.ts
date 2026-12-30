import { and, asc, desc, eq } from 'drizzle-orm'
import { meetingSeries, minutes, participants, seriesMembers, seriesTypes, user as users } from '../../../db/schema'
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

  const finalized = Boolean(minute.finalizedAt)
  const [own] = await db.select({ keeper: participants.keeper }).from(participants)
    .where(and(eq(participants.minuteId, minute.id), eq(participants.userId, user.id)))
  const moderator = role === 'moderator'

  const [type] = series!.typeId ? await db.select().from(seriesTypes).where(eq(seriesTypes.id, series!.typeId)) : []

  return {
    linkRules: type ? { drives: type.drives, extensions: type.extensions } : null,
    view: minute.snapshot ?? await draftView(db, minute),
    series: { id: series!.id, name: series!.name, project: series!.project },
    members,
    finalized,
    // Inhalt bearbeiten: Moderation oder Protokollführung dieses Termins
    canEdit: moderator || (role !== 'informed' && Boolean(own?.keeper)),
    canModerate: moderator,
    canReopen: moderator && finalized && dates[0]?.id === minute.id,
    others: dates.filter(d => d.id !== minute.id && (role !== 'informed' || d.finalizedAt)).map(d => ({ id: d.id, date: d.date })),
  }
})
