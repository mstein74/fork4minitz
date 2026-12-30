// Legt ein Konto an oder setzt dessen Passwort neu:
//   docker compose run --rm migrate user.mjs <E-Mail> "<Name>"
import { randomBytes } from 'node:crypto'
import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import { createAuth } from '../server/auth/config'

const [email = process.env.USER_EMAIL, name = process.env.USER_NAME] = process.argv.slice(2)
if (!email?.includes('@') || !name) {
  console.error('Aufruf: user.mjs <E-Mail> "<Name>"')
  process.exit(1)
}
const given = process.env.USER_PASSWORD
if (given !== undefined && given.length < 12) {
  console.error('Das Passwort braucht mindestens 12 Zeichen (USER_PASSWORD bzw. E2E_PASSWORD).')
  process.exit(1)
}
const password = given ?? randomBytes(15).toString('base64url')

const pool = new pg.Pool()
try {
  const context = await createAuth(drizzle(pool)).$context
  const hash = await context.password.hash(password)
  const existing = await context.internalAdapter.findUserByEmail(email.toLowerCase())
  if (existing) {
    await context.internalAdapter.updatePassword(existing.user.id, hash)
  }
  else {
    const user = await context.internalAdapter.createUser({ email: email.toLowerCase(), name, emailVerified: true })
    await context.internalAdapter.linkAccount({ userId: user.id, providerId: 'credential', accountId: user.id, password: hash })
  }
  console.log(existing ? 'Passwort neu gesetzt.' : 'Konto angelegt.')
  if (given === undefined) console.log(`Einmalig angezeigtes Passwort: ${password}`)
}
finally {
  await pool.end()
}
