import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'

// Verbindungsdaten kommen aus den Standardvariablen PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE
let pool: pg.Pool | undefined

export function usePool(): pg.Pool {
  if (!pool) {
    pool = new pg.Pool({ connectionTimeoutMillis: 3000 })
    pool.on('error', error => console.error('PostgreSQL-Verbindung verloren:', error.message))
  }
  return pool
}

export function useDb() {
  return drizzle(usePool())
}
