import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'

export const meetingSeries = pgTable('meeting_series', {
  id: uuid().primaryKey().defaultRandom(),
  project: text().notNull(),
  name: text().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})
