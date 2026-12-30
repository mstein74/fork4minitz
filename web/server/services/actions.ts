import { randomUUID } from 'node:crypto'
import { and, desc, eq, inArray, isNull, max } from 'drizzle-orm'
import { z } from 'zod'
import { items, meetingSeries, minutes, participants, seriesAccess, seriesTypes, topics } from '../db/schema'
import { notFound, requireRole, type Db, type Tx } from './access'
import { cleanTarget, isWebUrl, linkError, toolLinks } from '../../shared/links'
import { publish } from '../utils/bus'
import { draftView } from './view'

const text = (max: number) => z.string().trim().min(1).max(max)
const time = z.union([z.literal(''), z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)])

export const actionSchema = z.discriminatedUnion('type', [
  // Änderungen nennen nur die geänderten Felder. `base` ist der Stand, auf dem die Eingabe
  // aufbaut: weicht der gespeicherte Stand davon ab, hat inzwischen jemand anderes gespeichert.
  z.object({ type: z.literal('setHead'), note: z.string().max(5000).optional(), startTime: time.optional(), endTime: time.optional(), guests: z.string().max(2000).optional(),
    meetingForm: z.enum(['', 'onsite', 'video', 'hybrid']).optional(), room: z.string().trim().max(100).optional(),
    videoUrl: z.string().trim().max(2000).refine(v => !v || isWebUrl(v), 'Der Videokonferenzlink muss mit http:// oder https:// beginnen').optional(),
    tools: z.string().max(4000).refine(v => toolLinks(v) !== null, 'Jede Zeile bei Whiteboards und Tools muss mit einer http- oder https-Adresse enden').optional(),
    base: z.object({ note: z.string(), startTime: z.string(), endTime: z.string(), guests: z.string(), meetingForm: z.string(), room: z.string(), videoUrl: z.string(), tools: z.string() }).partial().optional() }),
  z.object({ type: z.literal('setSeriesNote'), note: z.string().max(5000), base: z.string().optional() }),
  z.object({ type: z.literal('setParticipant'), userId: z.string(), present: z.boolean().optional(), keeper: z.boolean().optional() }),
  z.object({ type: z.literal('addTopic'), title: text(200), parentId: z.uuid().optional() }),
  z.object({ type: z.literal('moveTopic'), topicId: z.uuid(), parentId: z.uuid().nullable(), topicIds: z.array(z.uuid()).max(500) }),
  z.object({ type: z.literal('addLink'), topicId: z.uuid(), label: z.string().trim().max(200), target: z.string().max(2000).transform(cleanTarget) }),
  z.object({ type: z.literal('tag'), target: z.enum(['topic', 'item']), id: z.uuid(), tag: z.string().trim().transform(t => t.replace(/^#+/, '')).pipe(text(30)), on: z.boolean() }),
  z.object({ type: z.literal('removeLink'), topicId: z.uuid(), linkId: z.uuid() }),
  z.object({ type: z.literal('updateTopic'), topicId: z.uuid(), title: text(200).optional(), isOpen: z.boolean().optional(), note: z.string().max(5000).optional(),
    base: z.object({ note: z.string() }).partial().optional() }),
  z.object({ type: z.literal('deleteTopic'), topicId: z.uuid() }),
  z.object({ type: z.literal('addItem'), topicId: z.uuid(), kind: z.enum(['info', 'task']), text: text(5000), assigneeId: z.string().nullable(), due: z.iso.date().nullable() }),
  z.object({ type: z.literal('updateItem'), itemId: z.uuid(), text: text(5000).optional(), assigneeId: z.string().nullable().optional(),
    due: z.iso.date().nullable().optional(), done: z.boolean().optional(),
    base: z.object({ text: z.string(), assigneeId: z.string().nullable(), due: z.string().nullable() }).partial().optional() }),
  z.object({ type: z.literal('deleteItem'), itemId: z.uuid() }),
  // Reihenfolge: die sichtbaren Einträge in der neuen Abfolge
  z.object({ type: z.literal('sortTopics'), topicIds: z.array(z.uuid()).max(500) }),
  z.object({ type: z.literal('moveItem'), itemId: z.uuid(), topicId: z.uuid(), itemIds: z.array(z.uuid()).max(500) }),
  z.object({ type: z.literal('finalize') }),
  z.object({ type: z.literal('reopen') }),
  z.object({ type: z.literal('delete') }),
])
export type Action = z.infer<typeof actionSchema>

const conflict = (statusMessage: string) => createError({ statusCode: 409, statusMessage })

function unchanged<T>(current: T, base: T | undefined, next: T | undefined) {
  if (base !== undefined && next !== undefined && current !== base && current !== next) {
    throw conflict('Inzwischen hat jemand anderes dieses Feld geändert. Deine Eingabe ist noch da.')
  }
}

async function topicOf(tx: Tx, seriesId: string, topicId: string) {
  const [topic] = await tx.select().from(topics).where(and(eq(topics.id, topicId), eq(topics.seriesId, seriesId)))
  if (!topic) throw notFound()
  return topic
}

async function itemOf(tx: Tx, seriesId: string, itemId: string) {
  const [row] = await tx.select({ item: items }).from(items).innerJoin(topics, eq(topics.id, items.topicId))
    .where(and(eq(items.id, itemId), eq(topics.seriesId, seriesId)))
  if (!row) throw notFound()
  return row.item
}

// Aufgaben lassen sich nur an Mitglieder der Serie vergeben
async function checkAssignee(tx: Tx, seriesId: string, userId: string | null) {
  if (userId) await requireRole(tx, seriesId, userId)
}

// Unterpunkte hängen nur an Themen der obersten Ebene derselben Serie
async function parentOf(tx: Tx, seriesId: string, parentId: string) {
  const parent = await topicOf(tx, seriesId, parentId)
  if (parent.parentId) throw conflict('Unterpunkte können keine eigenen Unterpunkte haben')
}

// Außer der Moderation darf die Protokollführung den Inhalt ihres Termins bearbeiten.
// Abschließen, Löschen, Protokollführung vergeben und Angaben zur Serie bleiben bei der Moderation.
async function checkMayEdit(tx: Tx, minute: typeof minutes.$inferSelect, userId: string, action: Action) {
  const role = await requireRole(tx, minute.seriesId, userId)
  if (role === 'moderator') return
  const [own] = await tx.select({ keeper: participants.keeper }).from(participants)
    .where(and(eq(participants.minuteId, minute.id), eq(participants.userId, userId)))
  const moderatorOnly = ['finalize', 'reopen', 'delete', 'setSeriesNote'].includes(action.type)
    || (action.type === 'setParticipant' && action.keeper !== undefined)
  if (role === 'informed' || !own?.keeper || moderatorOnly) {
    throw createError({ statusCode: 403, statusMessage: 'Nur für die Moderation' })
  }
}

// Ein Tag setzen oder entfernen; Groß- und Kleinschreibung zählt beim Vergleich nicht
function withTag(tags: string[], tag: string, on: boolean) {
  const rest = tags.filter(t => t.toLocaleLowerCase('de') !== tag.toLocaleLowerCase('de'))
  if (!on) return rest
  if (rest.length >= 10) throw conflict('Mehr als 10 Tags je Eintrag sind nicht möglich')
  return [...rest, tag].sort((a, b) => a.localeCompare(b, 'de'))
}

export async function applyAction(db: Db, minuteId: string, userId: string, action: Action): Promise<void> {
  await db.transaction(async (tx) => {
    // Die Zeilensperre serialisiert Änderungen mit dem Abschluss des Protokolls
    const [minute] = await tx.select().from(minutes).where(eq(minutes.id, minuteId)).for('update')
    if (!minute) throw notFound()
    await checkMayEdit(tx, minute, userId, action)
    // wird nur zugestellt, wenn die Änderung durchgeht
    await publish(tx, { kind: 'changed', seriesId: minute.seriesId })

    if (action.type === 'reopen') {
      const [latest] = await tx.select({ id: minutes.id }).from(minutes)
        .where(eq(minutes.seriesId, minute.seriesId)).orderBy(desc(minutes.date)).limit(1)
      if (latest?.id !== minute.id) throw conflict('Nur das neueste Protokoll kann wieder geöffnet werden')
      await tx.update(minutes).set({ finalizedAt: null, finalizedBy: null, snapshot: null }).where(eq(minutes.id, minute.id))
      return
    }
    if (minute.finalizedAt) throw conflict('Das Protokoll ist abgeschlossen')

    switch (action.type) {
      case 'setHead': {
        const { type: _, base, ...changes } = action
        for (const field of Object.keys(changes) as (keyof typeof changes)[]) unchanged(minute[field], base?.[field], changes[field])
        if (Object.values(changes).some(v => v !== undefined)) {
          await tx.update(minutes).set(changes).where(eq(minutes.id, minute.id))
        }
        break
      }
      case 'setSeriesNote': {
        const [series] = await tx.select({ note: meetingSeries.note }).from(meetingSeries).where(eq(meetingSeries.id, minute.seriesId))
        unchanged(series!.note, action.base, action.note)
        await tx.update(meetingSeries).set({ note: action.note }).where(eq(meetingSeries.id, minute.seriesId))
        break
      }
      case 'setParticipant': {
        const { userId: person, present, keeper } = action
        if (present === undefined && keeper === undefined) break
        if (await requireRole(tx, minute.seriesId, person) === 'informed') throw notFound()
        await tx.insert(participants).values({ minuteId: minute.id, userId: person, present, keeper })
          .onConflictDoUpdate({ target: [participants.minuteId, participants.userId], set: { present, keeper } })
        break
      }
      case 'addTopic': {
        if (action.parentId) await parentOf(tx, minute.seriesId, action.parentId)
        const [last] = await tx.select({ sort: max(topics.sort) }).from(topics).where(eq(topics.seriesId, minute.seriesId))
        await tx.insert(topics).values({ seriesId: minute.seriesId, parentId: action.parentId, title: action.title, createdInMinute: minute.id, sort: (last?.sort ?? 0) + 1 })
        break
      }
      case 'moveTopic': {
        const topic = await topicOf(tx, minute.seriesId, action.topicId)
        if (action.parentId) {
          if (action.parentId === topic.id) throw conflict('Ein Thema kann nicht unter sich selbst stehen')
          await parentOf(tx, minute.seriesId, action.parentId)
          const [child] = await tx.select({ id: topics.id }).from(topics).where(eq(topics.parentId, topic.id)).limit(1)
          if (child) throw conflict('Ein Thema mit Unterpunkten kann nicht selbst Unterpunkt werden')
        }
        await tx.update(topics).set({ parentId: action.parentId }).where(eq(topics.id, topic.id))
        const own = await tx.select({ id: topics.id }).from(topics)
          .where(and(eq(topics.seriesId, minute.seriesId), inArray(topics.id, action.topicIds)))
        for (const [sort, id] of action.topicIds.filter(id => own.some(t => t.id === id)).entries()) {
          await tx.update(topics).set({ sort: sort + 1 }).where(eq(topics.id, id))
        }
        break
      }
      case 'addLink': {
        const topic = await topicOf(tx, minute.seriesId, action.topicId)
        if (topic.links.length >= 50) throw conflict('Mehr als 50 Links je Thema sind nicht möglich')
        const { label, target } = action
        const [type] = await tx.select({ drives: seriesTypes.drives, extensions: seriesTypes.extensions }).from(meetingSeries)
          .innerJoin(seriesTypes, eq(seriesTypes.id, meetingSeries.typeId)).where(eq(meetingSeries.id, minute.seriesId))
        const problem = linkError(target, type ?? null)
        if (problem) throw createError({ statusCode: 422, statusMessage: 'Link nicht zulässig', message: problem, data: { problem } })
        await tx.update(topics).set({ links: [...topic.links, { id: randomUUID(), label, target }] }).where(eq(topics.id, topic.id))
        break
      }
      case 'removeLink': {
        const topic = await topicOf(tx, minute.seriesId, action.topicId)
        await tx.update(topics).set({ links: topic.links.filter(link => link.id !== action.linkId) }).where(eq(topics.id, topic.id))
        break
      }
      case 'updateTopic': {
        const topic = await topicOf(tx, minute.seriesId, action.topicId)
        const { title, isOpen, note, base } = action
        unchanged(topic.note, base?.note, note)
        if ([title, isOpen, note].some(v => v !== undefined)) {
          await tx.update(topics).set({ title, isOpen, note }).where(eq(topics.id, topic.id))
        }
        break
      }
      case 'deleteTopic': {
        const topic = await topicOf(tx, minute.seriesId, action.topicId)
        if (topic.createdInMinute !== minute.id) throw conflict('Ältere Themen werden als erledigt markiert, nicht gelöscht')
        const [child] = await tx.select({ id: topics.id }).from(topics).where(eq(topics.parentId, topic.id)).limit(1)
        if (child) throw conflict('Erst die Unterpunkte löschen oder verschieben')
        await tx.delete(topics).where(eq(topics.id, topic.id))
        break
      }
      case 'addItem': {
        await topicOf(tx, minute.seriesId, action.topicId)
        await checkAssignee(tx, minute.seriesId, action.assigneeId)
        const { topicId, kind, text, assigneeId, due } = action
        const [last] = await tx.select({ sort: max(items.sort) }).from(items).where(eq(items.topicId, topicId))
        await tx.insert(items).values({ topicId, kind, text, assigneeId, due, createdInMinute: minute.id, sort: (last?.sort ?? 0) + 1 })
        break
      }
      case 'updateItem': {
        const item = await itemOf(tx, minute.seriesId, action.itemId)
        const { text, assigneeId, due, done, base } = action
        unchanged(item.text, base?.text, text)
        unchanged(item.assigneeId, base?.assigneeId, assigneeId)
        unchanged(item.due, base?.due, due)
        if (assigneeId !== undefined && assigneeId !== item.assigneeId) await checkAssignee(tx, minute.seriesId, assigneeId)
        const doneInMinute = done === undefined ? undefined : !done ? null : item.done ? item.doneInMinute : minute.id
        if ([text, assigneeId, due, done].some(v => v !== undefined)) {
          await tx.update(items).set({ text, assigneeId, due, done, doneInMinute, doneAt: done === undefined || done === item.done ? undefined : done ? new Date() : null }).where(eq(items.id, item.id))
        }
        break
      }
      case 'deleteItem': {
        const item = await itemOf(tx, minute.seriesId, action.itemId)
        if (item.createdInMinute !== minute.id) throw conflict('Ältere Einträge bleiben für die Historie erhalten')
        await tx.delete(items).where(eq(items.id, item.id))
        break
      }
      case 'sortTopics': {
        const own = await tx.select({ id: topics.id }).from(topics)
          .where(and(eq(topics.seriesId, minute.seriesId), inArray(topics.id, action.topicIds)))
        for (const [sort, id] of action.topicIds.filter(id => own.some(t => t.id === id)).entries()) {
          await tx.update(topics).set({ sort: sort + 1 }).where(eq(topics.id, id))
        }
        break
      }
      case 'moveItem': {
        const item = await itemOf(tx, minute.seriesId, action.itemId)
        await topicOf(tx, minute.seriesId, action.topicId)
        await tx.update(items).set({ topicId: action.topicId }).where(eq(items.id, item.id))
        const own = await tx.select({ id: items.id }).from(items)
          .where(and(eq(items.topicId, action.topicId), inArray(items.id, action.itemIds)))
        for (const [sort, id] of action.itemIds.filter(id => own.some(i => i.id === id)).entries()) {
          await tx.update(items).set({ sort: sort + 1 }).where(eq(items.id, id))
        }
        break
      }
      case 'tag': {
        if (action.target === 'topic') {
          const topic = await topicOf(tx, minute.seriesId, action.id)
          await tx.update(topics).set({ tags: withTag(topic.tags, action.tag, action.on) }).where(eq(topics.id, topic.id))
        }
        else {
          const item = await itemOf(tx, minute.seriesId, action.id)
          await tx.update(items).set({ tags: withTag(item.tags, action.tag, action.on) }).where(eq(items.id, item.id))
        }
        break
      }
      case 'finalize': {
        const snapshot = await draftView(tx, minute)
        // zwischen den Sitzungen Erledigtes gehört zu diesem Protokoll
        for (const item of snapshot.topics.flatMap(t => t.items)) {
          if (item.done) {
            await tx.update(items).set({ doneInMinute: minute.id }).where(and(eq(items.id, item.id), isNull(items.doneInMinute)))
          }
        }
        await tx.update(minutes).set({ finalizedAt: new Date(), finalizedBy: userId, snapshot }).where(eq(minutes.id, minute.id))
        break
      }
      case 'delete':
        await tx.delete(minutes).where(eq(minutes.id, minute.id))
        break
    }
  })
}

export async function createMinute(db: Db, seriesId: string, userId: string, date: string): Promise<string> {
  return db.transaction(async (tx) => {
    await requireRole(tx, seriesId, userId, 'moderator')
    const existing = await tx.select().from(minutes).where(eq(minutes.seriesId, seriesId)).orderBy(desc(minutes.date))
    if (existing.some(m => !m.finalizedAt)) throw conflict('Es gibt schon einen offenen Entwurf')
    if (existing[0] && date <= existing[0].date) throw conflict('Das Datum muss nach dem letzten Protokoll liegen')
    await publish(tx, { kind: 'changed', seriesId })
    // Raum, Videolink und Tools bleiben meist gleich und werden aus der letzten Sitzung übernommen
    const { meetingForm, room, videoUrl, tools } = existing[0] ?? {}
    const [minute] = await tx.insert(minutes).values({ seriesId, date, meetingForm, room, videoUrl, tools }).returning({ id: minutes.id })
    const members = await tx.select().from(seriesAccess).where(eq(seriesAccess.seriesId, seriesId))
    const attending = members.filter(m => m.role !== 'informed')
    await tx.insert(participants).values(attending.map(m => ({ minuteId: minute!.id, userId: m.userId })))
    return minute!.id
  })
}
