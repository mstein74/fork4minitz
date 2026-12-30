import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import type { Role } from '../../shared/minutes'
import { seriesMembers } from '../db/schema'
import type { useDb } from '../utils/db'

export type Db = ReturnType<typeof useDb>
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

export const notFound = () => createError({ statusCode: 404, statusMessage: 'Nicht gefunden' })

export function parseId(value: string | undefined): string {
  const id = z.uuid().safeParse(value)
  if (!id.success) throw notFound()
  return id.data
}

// Nichtmitglieder erfahren nicht, ob es eine Serie gibt (404 statt 403).
export async function requireRole(db: Db | Tx, seriesId: string, userId: string, need?: 'moderator'): Promise<Role> {
  const [member] = await db.select({ role: seriesMembers.role }).from(seriesMembers)
    .where(and(eq(seriesMembers.seriesId, seriesId), eq(seriesMembers.userId, userId)))
  if (!member) throw notFound()
  if (need && member.role !== need) throw createError({ statusCode: 403, statusMessage: 'Nur für die Moderation' })
  return member.role
}
