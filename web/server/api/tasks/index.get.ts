import { and, asc, count, eq, lt, sql, type SQL } from 'drizzle-orm'
import { z } from 'zod'
import { items, meetingSeries, seriesMembers, topics } from '../../db/schema'
import type { TaskPage } from '../../../shared/tasks'
import { requireUser } from '../../utils/auth'
import { useDb } from '../../utils/db'

const query = z.object({
  status: z.enum(['open', 'overdue', 'done', 'all']).default('open'),
  q: z.string().trim().max(200).default(''),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  size: z.coerce.number().int().min(1).max(100).default(20),
})

// Aufgaben der angemeldeten Person aus Serien, in denen sie (noch) Mitglied ist
export default defineEventHandler(async (event): Promise<TaskPage> => {
  const user = await requireUser(event)
  const { status, q, page, size } = await getValidatedQuery(event, query.parse)
  const db = useDb()

  const filters: (SQL | undefined)[] = [eq(items.assigneeId, user.id), eq(items.kind, 'task')]
  if (status === 'open' || status === 'overdue') filters.push(eq(items.done, false))
  if (status === 'done') filters.push(eq(items.done, true))
  if (status === 'overdue') filters.push(lt(items.due, sql`current_date`))
  if (q) {
    // % und _ aus der Suche wörtlich nehmen
    const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`
    filters.push(sql`concat_ws(' ', ${items.text}, ${meetingSeries.name}, ${meetingSeries.project}, ${topics.title}, array_to_string(${items.tags}, ' ')) ilike ${like}`)
  }
  const where = and(...filters)
  const mine = and(eq(seriesMembers.seriesId, topics.seriesId), eq(seriesMembers.userId, user.id))

  // Erst der Entwurf, falls die Aufgabe dort steht und man ihn sehen darf,
  // sonst das neueste abgeschlossene Protokoll, das sie enthält
  const minuteId = sql<string | null>`coalesce(
    (select m.id from minutes m where m.series_id = ${topics.seriesId} and m.finalized_at is null and ${seriesMembers.role} <> 'informed'
      and (not ${items.done} or ${items.doneInMinute} is null or ${items.doneInMinute} = m.id)),
    (select m.id from minutes m where m.series_id = ${topics.seriesId} and m.finalized_at is not null
      and jsonb_path_exists(m.snapshot, '$.topics[*].items[*] ? (@.id == $id)', jsonb_build_object('id', ${items.id}::text))
      order by m.date desc limit 1)
  )`

  const [found] = await db.select({ total: count() }).from(items)
    .innerJoin(topics, eq(topics.id, items.topicId))
    .innerJoin(meetingSeries, eq(meetingSeries.id, topics.seriesId))
    .innerJoin(seriesMembers, mine)
    .where(where)
  const total = found!.total
  const pages = Math.max(1, Math.ceil(total / size))
  const current = Math.min(page, pages)

  const order = status === 'done'
    ? [sql`${items.doneAt} desc nulls last`, asc(items.position)]
    : [asc(items.done), asc(items.due), asc(items.position)]
  const rows = await db.select({
    id: items.id, text: items.text, due: items.due, done: items.done, doneAt: items.doneAt, tags: items.tags,
    series: meetingSeries.name, project: meetingSeries.project, topic: topics.title, minuteId,
  }).from(items)
    .innerJoin(topics, eq(topics.id, items.topicId))
    .innerJoin(meetingSeries, eq(meetingSeries.id, topics.seriesId))
    .innerJoin(seriesMembers, mine)
    .where(where).orderBy(...order).limit(size).offset((current - 1) * size)

  return { tasks: rows.map(r => ({ ...r, doneAt: r.doneAt?.toISOString() ?? null })), total, page: current, pages }
})
