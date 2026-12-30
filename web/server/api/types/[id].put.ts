import { eq } from 'drizzle-orm'
import { seriesTypes } from '../../db/schema'
import { notFound, parseId } from '../../services/access'
import { requireAdmin, seriesTypeBody } from '../../services/admin'
import { useDb } from '../../utils/db'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const id = parseId(getRouterParam(event, 'id'))
  const values = await readValidatedBody(event, seriesTypeBody.parse)
  const rows = await useDb().update(seriesTypes).set(values).where(eq(seriesTypes.id, id)).returning({ id: seriesTypes.id })
  if (!rows.length) throw notFound()
  return { ok: true }
})
