import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import type { NodePgDatabase } from 'drizzle-orm/node-postgres'
import * as schema from '../db/auth-schema'

export function createAuth(db: NodePgDatabase<Record<string, unknown>>) {
  const secret = process.env.BETTER_AUTH_SECRET
  if (!secret || secret.length < 32) throw new Error('BETTER_AUTH_SECRET fehlt oder ist kürzer als 32 Zeichen')
  const baseURL = process.env.BETTER_AUTH_URL ?? 'http://localhost:3000'
  const url = new URL(baseURL)

  return betterAuth({
    secret,
    baseURL,
    // localhost und 127.0.0.1 sind beim lokalen Testen gleichwertig
    trustedOrigins: url.hostname === 'localhost' ? [`http://127.0.0.1:${url.port || 80}`] : [],
    database: drizzleAdapter(db, { provider: 'pg', schema }),
    advanced: { ipAddress: { ipAddressHeaders: ['x-client-ip'] } },
    emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 12 },
  })
}
