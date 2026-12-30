import { eq } from 'drizzle-orm'
import type { NodePgDatabase } from 'drizzle-orm/node-postgres'
import { userGroups } from '../db/schema'

// Ersetzt die Gruppen einer Person durch den Stand aus dem Verzeichnis
export async function setUserGroups(db: NodePgDatabase<Record<string, unknown>>, userId: string, names: string[]) {
  await db.transaction(async (tx) => {
    await tx.delete(userGroups).where(eq(userGroups.userId, userId))
    if (names.length) await tx.insert(userGroups).values([...new Set(names)].map(name => ({ userId, name }))).onConflictDoNothing()
  })
}
