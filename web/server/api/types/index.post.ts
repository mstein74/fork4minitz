import { eq } from 'drizzle-orm'
import { seriesTypes } from '../../db/schema'
import { requireAdmin, seriesTypeBody } from '../../services/admin'
import { useDb } from '../../utils/db'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const values = await readValidatedBody(event, seriesTypeBody.parse)
  const db = useDb()
  const [existing] = await db.select().from(seriesTypes).where(eq(seriesTypes.name, values.name))
  if (existing) throw createError({ statusCode: 409, statusMessage: 'Diesen Serientyp gibt es schon' })
  await db.insert(seriesTypes).values(values)
  return { ok: true }
})
