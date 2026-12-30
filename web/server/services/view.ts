import { and, asc, eq, ne, sql } from 'drizzle-orm'
import { buildAgenda, type MinuteView } from '../../shared/minutes'
import { items, meetingSeries, minutes, participants, seriesAccess, topics, user } from '../db/schema'
import type { Db, Tx } from './access'

export async function draftView(db: Db | Tx, minute: typeof minutes.$inferSelect): Promise<MinuteView> {
  // Im Entwurf zählen die heutigen Mitglieder der Serie, auch nachträglich hinzugefügte.
  // Anwesenheit und Protokollführung werden erst beim Ankreuzen gespeichert.
  const people = await db.select({
    id: user.id,
    name: user.name,
    present: sql<boolean>`coalesce(${participants.present}, false)`,
    keeper: sql<boolean>`coalesce(${participants.keeper}, false)`,
  })
    .from(seriesAccess).innerJoin(user, eq(user.id, seriesAccess.userId))
    .leftJoin(participants, and(eq(participants.userId, seriesAccess.userId), eq(participants.minuteId, minute.id)))
    .where(and(eq(seriesAccess.seriesId, minute.seriesId), ne(seriesAccess.role, 'informed'))).orderBy(asc(user.name))
  const [series] = await db.select({ note: meetingSeries.note }).from(meetingSeries).where(eq(meetingSeries.id, minute.seriesId))
  const topicRows = await db.select().from(topics).where(eq(topics.seriesId, minute.seriesId)).orderBy(asc(topics.sort), asc(topics.position))
  const itemRows = await db.select({ item: items, assigneeName: user.name }).from(items)
    .innerJoin(topics, eq(topics.id, items.topicId))
    .leftJoin(user, eq(user.id, items.assigneeId))
    .where(eq(topics.seriesId, minute.seriesId)).orderBy(asc(items.sort), asc(items.position))

  return {
    id: minute.id,
    date: minute.date,
    startTime: minute.startTime,
    endTime: minute.endTime,
    note: minute.note,
    meetingForm: minute.meetingForm,
    room: minute.room,
    videoUrl: minute.videoUrl,
    tools: minute.tools,
    seriesNote: series?.note ?? '',
    participants: people,
    guests: minute.guests,
    topics: buildAgenda(minute.id, topicRows, itemRows.map(({ item, assigneeName }) => ({
      ...item,
      assignee: item.assigneeId && assigneeName ? { id: item.assigneeId, name: assigneeName } : null,
    }))),
  }
}
