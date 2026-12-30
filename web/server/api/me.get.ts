import { and, eq } from 'drizzle-orm'
import { account } from '../db/schema'
import { isAdmin } from '../services/admin'
import { useDb } from '../utils/db'
import { requireUser } from '../utils/auth'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const [local] = await useDb().select({ id: account.id }).from(account)
    .where(and(eq(account.userId, user.id), eq(account.providerId, 'credential')))
  // local: hat ein eigenes Passwort, AD-Konten ändern es im AD
  return { ...user, admin: await isAdmin(user.id), local: Boolean(local) }
})
