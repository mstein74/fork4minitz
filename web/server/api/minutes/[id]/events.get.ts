import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { minutes } from '../../../db/schema'
import { notFound, parseId, requireRole } from '../../../services/access'
import { requireUser } from '../../../utils/auth'
import { publish, subscribe } from '../../../utils/bus'
import { useDb } from '../../../utils/db'

// Server-Sent Events: meldet Änderungen und wer das Protokoll gerade offen hat.
// Inhalte gehen nicht über diesen Kanal, der Browser lädt sie mit den üblichen Rechten nach.
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const minuteId = parseId(getRouterParam(event, 'id'))
  const db = useDb()
  const [minute] = await db.select().from(minutes).where(eq(minutes.id, minuteId))
  if (!minute) throw notFound()
  const role = await requireRole(db, minute.seriesId, user.id)
  if (role === 'informed' && !minute.finalizedAt) throw notFound()

  const conn = randomUUID()
  const me = { minuteId, conn, userId: user.id, name: user.name }
  const stream = createEventStream(event)
  const push = (data: object) => void stream.push(JSON.stringify(data)).catch(() => {})
  const announce = (kind: 'join' | 'here' | 'gone') => publish(db, { kind, ...me }).catch(() => {})

  const unsubscribe = await subscribe((message) => {
    if (message.kind === 'changed') {
      if (message.seriesId === null || message.seriesId === minute.seriesId) push({ kind: 'changed' })
    }
    else if (message.minuteId === minuteId && message.conn !== conn) {
      push({ kind: message.kind, conn: message.conn, userId: message.userId, name: message.name })
      // wer neu dazukommt, soll die Anwesenden sofort sehen
      if (message.kind === 'join') announce('here')
    }
  })

  const heartbeat = setInterval(async () => {
    // Entzogene Rechte beenden die Verbindung
    try {
      await requireRole(db, minute.seriesId, user.id)
    }
    catch {
      return stream.close()
    }
    push({ kind: 'ping' })
    announce('here')
  }, 15_000)

  stream.onClosed(async () => {
    clearInterval(heartbeat)
    unsubscribe()
    await announce('gone')
    await stream.close()
  })

  push({ kind: 'hello', conn, userId: user.id })
  announce('join')
  return stream.send()
})
