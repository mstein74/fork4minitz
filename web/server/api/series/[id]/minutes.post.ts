import { z } from 'zod'
import { parseId } from '../../../services/access'
import { createMinute } from '../../../services/actions'
import { requireUser } from '../../../utils/auth'
import { useDb } from '../../../utils/db'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const seriesId = parseId(getRouterParam(event, 'id'))
  const { date } = await readValidatedBody(event, z.object({ date: z.iso.date() }).parse)
  return { id: await createMinute(useDb(), seriesId, user.id, date) }
})
