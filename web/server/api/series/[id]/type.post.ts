import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { meetingSeries, seriesTypes } from '../../../db/schema'
import { notFound, parseId, requireRole } from '../../../services/access'
import { requireUser } from '../../../utils/auth'
import { publish } from '../../../utils/bus'
import { useDb } from '../../../utils/db'

const body = z.object({ typeId: z.uuid().nullable() })

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const seriesId = parseId(getRouterParam(event, 'id'))
  const { typeId } = await readValidatedBody(event, body.parse)
  await useDb().transaction(async (tx) => {
    await requireRole(tx, seriesId, user.id, 'moderator')
    if (typeId) {
      const [type] = await tx.select().from(seriesTypes).where(eq(seriesTypes.id, typeId))
      if (!type) throw notFound()
    }
    await tx.update(meetingSeries).set({ typeId }).where(eq(meetingSeries.id, seriesId))
    await publish(tx, { kind: 'changed', seriesId })
  })
  return { ok: true }
})
