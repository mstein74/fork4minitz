import { sql } from 'drizzle-orm'
import pg from 'pg'
import type { Db, Tx } from '../services/access'

// Verteilt Änderungen über PostgreSQL LISTEN/NOTIFY. Damit sehen sich auch Nutzer,
// die später auf verschiedenen Instanzen (Kubernetes-Pods) landen.
export type BusMessage =
  | { kind: 'changed', seriesId: string | null }
  | { kind: 'join' | 'here' | 'gone', minuteId: string, conn: string, userId: string, name: string }

const subscribers = new Set<(message: BusMessage) => void>()
let listener: Promise<void> | undefined

const fanOut = (message: BusMessage) => subscribers.forEach(send => send(message))

async function listen(reconnected: boolean) {
  const client = new pg.Client({ connectionTimeoutMillis: 3000, keepAlive: true })
  let lost = false
  const retry = (error?: Error) => {
    if (lost) return
    lost = true
    if (error) console.error('Live-Verbindung zu PostgreSQL verloren:', error.message)
    client.end().catch(() => {})
    setTimeout(() => listener = listen(true), 2000)
  }
  client.on('error', retry)
  client.on('end', () => retry())
  client.on('notification', ({ payload }) => fanOut(JSON.parse(payload!)))
  try {
    await client.connect()
    await client.query('LISTEN protokolle')
    // während der Unterbrechung kann etwas verpasst worden sein
    if (reconnected) fanOut({ kind: 'changed', seriesId: null })
  }
  catch (error) {
    retry(error as Error)
  }
}

export async function subscribe(send: (message: BusMessage) => void): Promise<() => void> {
  subscribers.add(send)
  await (listener ??= listen(false))
  return () => subscribers.delete(send)
}

// In einer Transaktion wird die Nachricht erst beim Commit zugestellt
export async function publish(db: Db | Tx, message: BusMessage) {
  await db.execute(sql`select pg_notify('protokolle', ${JSON.stringify(message)})`)
}
