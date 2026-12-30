import { isAdmin } from '../services/admin'
import { requireUser } from '../utils/auth'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  return { ...user, admin: await isAdmin(user.id) }
})
