// Legt ein Konto an oder setzt dessen Passwort neu:
//   docker compose run --rm migrate user.mjs <E-Mail> "<Name>" [--admin]
// Vorhandenes Konto zur Administration machen:
//   docker compose run --rm migrate user.mjs <E-Mail> --admin
import { randomBytes } from 'node:crypto'
import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import { admins } from '../server/db/schema'
import { createAuth } from '../server/auth/config'

const args = process.argv.slice(2)
const makeAdmin = args.includes('--admin') || process.env.USER_ADMIN === 'true'
const [email = process.env.USER_EMAIL, name = process.env.USER_NAME] = args.filter(a => !a.startsWith('--'))
// „user.mjs <E-Mail> --admin“ ohne Namen macht ein vorhandenes Konto zur Administration, ohne das Passwort zu ändern
const promoteOnly = makeAdmin && !name
if (!email?.includes('@') || (!name && !promoteOnly)) {
  console.error('Aufruf: user.mjs <E-Mail> "<Name>" [--admin]  oder  user.mjs <E-Mail> --admin')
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
  const db = drizzle(pool)
  const context = await createAuth(db).$context
  const existing = await context.internalAdapter.findUserByEmail(email.toLowerCase())
  let userId = existing?.user.id
  if (promoteOnly) {
    if (!userId) {
      console.error('Kein Konto mit dieser E-Mail-Adresse. Zum Anlegen den Namen mitgeben.')
      process.exitCode = 1
    }
  }
  else {
    const hash = await context.password.hash(password)
    if (userId) {
      await context.internalAdapter.updatePassword(userId, hash)
    }
    else {
      const user = await context.internalAdapter.createUser({ email: email.toLowerCase(), name: name!, emailVerified: true })
      await context.internalAdapter.linkAccount({ userId: user.id, providerId: 'credential', accountId: user.id, password: hash })
      userId = user.id
    }
    console.log(existing ? 'Passwort neu gesetzt.' : 'Konto angelegt.')
    if (given === undefined) console.log(`Einmalig angezeigtes Passwort: ${password}`)
  }
  if (makeAdmin && userId) {
    await db.insert(admins).values({ userId }).onConflictDoNothing()
    console.log('Konto hat Zugang zur Administration.')
  }
}
finally {
  await pool.end()
}
