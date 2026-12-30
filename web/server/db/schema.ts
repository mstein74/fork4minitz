import type { AnyPgColumn } from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import { boolean, date, index, integer, jsonb, pgTable, pgView, primaryKey, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import type { Drive } from '../../shared/links'
import { user } from './auth-schema'
import type { MinuteView, TopicLink } from '../../shared/minutes'

export * from './auth-schema'

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow()

const tags = () => text().array().notNull().default(sql`'{}'::text[]`)

// Serientypen legen fest, worauf Protokolle verlinken dürfen
export const seriesTypes = pgTable('series_types', {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull().unique(),
  drives: jsonb().$type<Drive[]>().notNull().default([]),
  extensions: text().array().notNull().default(sql`'{}'::text[]`),
})

export const admins = pgTable('admins', {
  userId: text('user_id').primaryKey().references(() => user.id, { onDelete: 'cascade' }),
})

export const meetingSeries = pgTable('meeting_series', {
  id: uuid().primaryKey().defaultRandom(),
  project: text().notNull(),
  typeId: uuid('type_id').references(() => seriesTypes.id, { onDelete: 'set null' }),
  name: text().notNull(),
  // Dauerhafte Erläuterung, erscheint in jedem Protokoll der Serie
  note: text().notNull().default(''),
  createdAt: createdAt(),
})

export const seriesMembers = pgTable('series_members', {
  seriesId: uuid('series_id').notNull().references(() => meetingSeries.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  role: text({ enum: ['moderator', 'invited', 'informed'] }).notNull(),
}, t => [primaryKey({ columns: [t.seriesId, t.userId] })])

export const minutes = pgTable('minutes', {
  id: uuid().primaryKey().defaultRandom(),
  seriesId: uuid('series_id').notNull().references(() => meetingSeries.id, { onDelete: 'cascade' }),
  date: date().notNull(),
  // Personen ohne Konto, ein Name je Zeile; gilt nur für dieses Protokoll
  guests: text().notNull().default(''),
  startTime: text('start_time').notNull().default(''),
  endTime: text('end_time').notNull().default(''),
  note: text().notNull().default(''),
  meetingForm: text('meeting_form').notNull().default(''),
  room: text().notNull().default(''),
  videoUrl: text('video_url').notNull().default(''),
  // Whiteboards und Tools, je Zeile „Bezeichnung https://…“
  tools: text().notNull().default(''),
  finalizedAt: timestamp('finalized_at', { withTimezone: true }),
  finalizedBy: text('finalized_by').references(() => user.id, { onDelete: 'set null' }),
  // Unveränderlicher Stand zum Zeitpunkt des Abschlusses
  snapshot: jsonb().$type<MinuteView>(),
  createdAt: createdAt(),
}, t => [
  uniqueIndex('minutes_series_date').on(t.seriesId, t.date),
  // höchstens ein Entwurf je Serie
  uniqueIndex('minutes_one_draft').on(t.seriesId).where(sql`${t.finalizedAt} is null`),
])

export const participants = pgTable('participants', {
  minuteId: uuid('minute_id').notNull().references(() => minutes.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  present: boolean().notNull().default(false),
  keeper: boolean().notNull().default(false),
}, t => [primaryKey({ columns: [t.minuteId, t.userId] })])

export const topics = pgTable('topics', {
  id: uuid().primaryKey().defaultRandom(),
  seriesId: uuid('series_id').notNull().references(() => meetingSeries.id, { onDelete: 'cascade' }),
  // höchstens eine Ebene: Unterpunkte haben selbst keine
  parentId: uuid('parent_id').references((): AnyPgColumn => topics.id, { onDelete: 'set null' }),
  links: jsonb().$type<TopicLink[]>().notNull().default([]),
  tags: tags(),
  title: text().notNull(),
  note: text().notNull().default(''),
  isOpen: boolean('is_open').notNull().default(true),
  createdInMinute: uuid('created_in_minute').notNull().references(() => minutes.id, { onDelete: 'cascade' }),
  // Reihenfolge per Drag & Drop; bei Gleichstand zählt die Anlagereihenfolge
  sort: integer().notNull().default(0),
  position: integer().generatedAlwaysAsIdentity(),
}, t => [index('topics_series').on(t.seriesId)])

export const items = pgTable('items', {
  id: uuid().primaryKey().defaultRandom(),
  topicId: uuid('topic_id').notNull().references(() => topics.id, { onDelete: 'cascade' }),
  kind: text({ enum: ['info', 'task'] }).notNull(),
  text: text().notNull(),
  tags: tags(),
  assigneeId: text('assignee_id').references(() => user.id, { onDelete: 'set null' }),
  due: date(),
  done: boolean().notNull().default(false),
  doneAt: timestamp('done_at', { withTimezone: true }),
  // null bei erledigten Aufgaben: zwischen zwei Sitzungen erledigt
  doneInMinute: uuid('done_in_minute').references(() => minutes.id, { onDelete: 'set null' }),
  createdInMinute: uuid('created_in_minute').notNull().references(() => minutes.id, { onDelete: 'cascade' }),
  sort: integer().notNull().default(0),
  position: integer().generatedAlwaysAsIdentity(),
}, t => [index('items_topic').on(t.topicId), index('items_assignee').on(t.assigneeId)])

// Gruppen aus dem Verzeichnisdienst, bei jeder Anmeldung aktualisiert
export const userGroups = pgTable('user_groups', {
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  name: text().notNull(),
}, t => [primaryKey({ columns: [t.userId, t.name] })])

export const seriesGroups = pgTable('series_groups', {
  seriesId: uuid('series_id').notNull().references(() => meetingSeries.id, { onDelete: 'cascade' }),
  name: text().notNull(),
  role: text({ enum: ['moderator', 'invited', 'informed'] }).notNull(),
}, t => [primaryKey({ columns: [t.seriesId, t.name] })])

// Sicht: wirksame Rolle je Person und Serie, direkt oder über Gruppen; die höchste gilt.
// Angelegt durch die Migration *_series_access.sql.
export const seriesAccess = pgView('series_access', {
  seriesId: uuid('series_id').notNull(),
  userId: text('user_id').notNull(),
  role: text({ enum: ['moderator', 'invited', 'informed'] }).notNull(),
}).existing()
