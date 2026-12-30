import { readLogo } from '../utils/logo'

export default defineEventHandler(async () => ({ hasLogo: Boolean(await readLogo()), ldap: Boolean(process.env.LDAP_URL) }))
