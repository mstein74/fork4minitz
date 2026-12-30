import type { BetterAuthPlugin } from 'better-auth'
import { APIError, createAuthEndpoint } from 'better-auth/api'
import { setSessionCookie } from 'better-auth/cookies'
import type { NodePgDatabase } from 'drizzle-orm/node-postgres'
import { z } from 'zod'
import { setUserGroups } from '../services/groups'
import { ldapAuthenticate, type LdapConfig } from './ldap'

const denied = () => new APIError('UNAUTHORIZED', { message: 'Anmeldung fehlgeschlagen' })

// Der Pfad beginnt mit /sign-in und fällt damit unter die Anmeldebremse von Better Auth
export const ldapPlugin = (config: LdapConfig, db: NodePgDatabase<Record<string, unknown>>) => ({
  id: 'ldap',
  endpoints: {
    signInLdap: createAuthEndpoint('/sign-in/ldap', {
      method: 'POST',
      body: z.object({ username: z.string().trim().min(1).max(256), password: z.string().min(1).max(1024) }),
    }, async (ctx) => {
      let found
      try {
        found = await ldapAuthenticate(config, ctx.body.username, ctx.body.password)
      }
      catch (error) {
        console.error('LDAP nicht nutzbar:', (error as Error).message)
        throw new APIError('SERVICE_UNAVAILABLE', { message: 'Verzeichnisdienst nicht erreichbar' })
      }
      if (!found) throw denied()

      const adapter = ctx.context.internalAdapter
      const linked = await adapter.findAccountByKey({ providerId: 'ldap', accountId: found.id })
      let user = linked ? await adapter.findUserById(linked.userId) : null
      if (!user) {
        // Konten werden über die E-Mail-Adresse aus dem AD zusammengeführt
        const existing = await adapter.findUserByEmail(found.email, { includeAccounts: true })
        // gleiche Adresse, aber anderes AD-Konto (z. B. neu vergeben): nicht übernehmen
        if (existing?.accounts.some(a => a.providerId === 'ldap')) {
          console.warn('LDAP: Adresse ist schon mit einem anderen Verzeichniskonto verknüpft')
          throw denied()
        }
        user = existing?.user ?? await adapter.createUser({ email: found.email, name: found.name, emailVerified: true }, { method: 'ldap' })
        await adapter.linkAccount({ userId: user.id, providerId: 'ldap', accountId: found.id })
      }
      else if (user.name !== found.name) {
        user = await adapter.updateUser(user.id, { name: found.name })
      }
      await setUserGroups(db, user!.id, found.groups)

      const session = await adapter.createSession(user!.id)
      await setSessionCookie(ctx, { session, user: user! })
      return ctx.json({ ok: true })
    }),
  },
}) satisfies BetterAuthPlugin
