import type { H3Event } from 'h3'
import { createAuth } from '../auth/config'
import { useDb } from './db'

let auth: ReturnType<typeof createAuth> | undefined

export function useAuth() {
  auth ??= createAuth(useDb())
  return auth
}

export async function requireUser(event: H3Event) {
  const session = await useAuth().api.getSession({ headers: event.headers })
  if (!session) throw createError({ statusCode: 401, statusMessage: 'Nicht angemeldet' })
  return { id: session.user.id, name: session.user.name, email: session.user.email }
}
