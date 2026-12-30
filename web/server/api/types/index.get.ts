import { asc } from 'drizzle-orm'
import { seriesTypes } from '../../db/schema'
import { requireUser } from '../../utils/auth'
import { useDb } from '../../utils/db'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  return useDb().select().from(seriesTypes).orderBy(asc(seriesTypes.name))
})
