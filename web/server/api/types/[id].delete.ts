import { eq } from 'drizzle-orm'
import { seriesTypes } from '../../db/schema'
import { notFound, parseId } from '../../services/access'
import { requireAdmin } from '../../services/admin'
import { useDb } from '../../utils/db'

// Zugeordnete Serien bleiben erhalten und sind danach ohne Typ (keine Laufwerkslinks)
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const id = parseId(getRouterParam(event, 'id'))
  const rows = await useDb().delete(seriesTypes).where(eq(seriesTypes.id, id)).returning({ id: seriesTypes.id })
  if (!rows.length) throw notFound()
  return { ok: true }
})
