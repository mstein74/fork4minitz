import { z } from 'zod'
import { meetingSeries, seriesMembers } from '../../db/schema'
import { requireUser } from '../../utils/auth'
import { useDb } from '../../utils/db'

const body = z.object({ project: z.string().trim().min(1).max(100), name: z.string().trim().min(1).max(200) })

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const values = await readValidatedBody(event, body.parse)
  return useDb().transaction(async (tx) => {
    const [series] = await tx.insert(meetingSeries).values(values).returning({ id: meetingSeries.id })
    await tx.insert(seriesMembers).values({ seriesId: series!.id, userId: user.id, role: 'moderator' })
    return series!
  })
})
