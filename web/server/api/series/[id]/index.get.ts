import { and, asc, desc, eq } from 'drizzle-orm'
import { meetingSeries, minutes, seriesAccess, seriesGroups, seriesMembers, user as users } from '../../../db/schema'
import { parseId, requireRole } from '../../../services/access'
import { requireUser } from '../../../utils/auth'
import { useDb } from '../../../utils/db'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const db = useDb()
  const id = parseId(getRouterParam(event, 'id'))
  const role = await requireRole(db, id, user.id)
  const [series] = await db.select().from(meetingSeries).where(eq(meetingSeries.id, id))
  // direct: fest eingetragen; sonst kommt die Rolle aus einer Gruppe
  const members = (await db.select({ id: users.id, name: users.name, role: seriesAccess.role, own: seriesMembers.role })
    .from(seriesAccess).innerJoin(users, eq(users.id, seriesAccess.userId))
    .leftJoin(seriesMembers, and(eq(seriesMembers.seriesId, seriesAccess.seriesId), eq(seriesMembers.userId, seriesAccess.userId)))
    .where(eq(seriesAccess.seriesId, id)).orderBy(asc(users.name)))
    .map(({ own, ...m }) => ({ ...m, direct: own === m.role }))
  const groups = await db.select({ name: seriesGroups.name, role: seriesGroups.role }).from(seriesGroups)
    .where(eq(seriesGroups.seriesId, id)).orderBy(asc(seriesGroups.name))
  const list = await db.select({ id: minutes.id, date: minutes.date, finalizedAt: minutes.finalizedAt })
    .from(minutes).where(eq(minutes.seriesId, id)).orderBy(desc(minutes.date))
  return {
    id,
    project: series!.project,
    name: series!.name,
    role,
    typeId: series!.typeId,
    members,
    groups,
    minutes: list.filter(m => role !== 'informed' || m.finalizedAt).map(m => ({ id: m.id, date: m.date, draft: !m.finalizedAt })),
  }
})
