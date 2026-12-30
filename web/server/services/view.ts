import { asc, eq } from 'drizzle-orm'
import { buildAgenda, type MinuteView } from '../../shared/minutes'
import { items, meetingSeries, minutes, participants, topics, user } from '../db/schema'
import type { Db, Tx } from './access'

export async function draftView(db: Db | Tx, minute: typeof minutes.$inferSelect): Promise<MinuteView> {
  const people = await db.select({ id: user.id, name: user.name, present: participants.present, keeper: participants.keeper })
    .from(participants).innerJoin(user, eq(user.id, participants.userId))
    .where(eq(participants.minuteId, minute.id)).orderBy(asc(user.name))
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
    seriesNote: series?.note ?? '',
    participants: people,
    topics: buildAgenda(minute.id, topicRows, itemRows.map(({ item, assigneeName }) => ({
      ...item,
      assignee: item.assigneeId && assigneeName ? { id: item.assigneeId, name: assigneeName } : null,
    }))),
  }
}
