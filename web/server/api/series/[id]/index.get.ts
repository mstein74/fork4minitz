import { asc, desc, eq } from 'drizzle-orm'
import { meetingSeries, minutes, seriesMembers, user as users } from '../../../db/schema'
import { parseId, requireRole } from '../../../services/access'
import { requireUser } from '../../../utils/auth'
import { useDb } from '../../../utils/db'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const db = useDb()
  const id = parseId(getRouterParam(event, 'id'))
  const role = await requireRole(db, id, user.id)
  const [series] = await db.select().from(meetingSeries).where(eq(meetingSeries.id, id))
  const members = await db.select({ id: users.id, name: users.name, role: seriesMembers.role })
    .from(seriesMembers).innerJoin(users, eq(users.id, seriesMembers.userId))
    .where(eq(seriesMembers.seriesId, id)).orderBy(asc(users.name))
  const list = await db.select({ id: minutes.id, date: minutes.date, finalizedAt: minutes.finalizedAt })
    .from(minutes).where(eq(minutes.seriesId, id)).orderBy(desc(minutes.date))
  return {
    id,
    project: series!.project,
    name: series!.name,
    role,
    typeId: series!.typeId,
    members,
    minutes: list.filter(m => role !== 'informed' || m.finalizedAt).map(m => ({ id: m.id, date: m.date, draft: !m.finalizedAt })),
  }
})
