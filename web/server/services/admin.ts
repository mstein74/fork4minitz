import { eq } from 'drizzle-orm'
import type { H3Event } from 'h3'
import { z } from 'zod'
import { forbiddenDrives } from '../../shared/links'
import { admins } from '../db/schema'
import { requireUser } from '../utils/auth'
import { useDb } from '../utils/db'

export async function isAdmin(userId: string) {
  const [row] = await useDb().select().from(admins).where(eq(admins.userId, userId))
  return Boolean(row)
}

export async function requireAdmin(event: H3Event) {
  const user = await requireUser(event)
  if (!await isAdmin(user.id)) throw createError({ statusCode: 403, statusMessage: 'Nur für die Administration' })
  return user
}

export const seriesTypeBody = z.object({
  name: z.string().trim().min(1).max(100),
  drives: z.array(z.object({
    letter: z.string().regex(/^[A-Z]$/).refine(l => !forbiddenDrives.includes(l)),
    label: z.string().trim().max(100),
  })).max(24).refine(list => new Set(list.map(d => d.letter)).size === list.length),
  extensions: z.array(z.string().regex(/^[a-z0-9]{1,10}$/)).max(100),
})
