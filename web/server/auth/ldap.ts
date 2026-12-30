// Anmeldung gegen Active Directory über LDAPS. Ohne LDAP_URL ist sie abgeschaltet.
import { readFileSync } from 'node:fs'
import { Client, Filter, type Entry } from 'ldapts'

export type LdapConfig = NonNullable<ReturnType<typeof ldapConfig>>
export type LdapUser = { id: string, email: string, name: string, groups: string[] }

// Standardfilter für Active Directory: aktive Benutzerkonten, Gruppen auch verschachtelt
const AD_USER_FILTER = '(&(objectCategory=person)(objectClass=user)(!(userAccountControl:1.2.840.113556.1.4.803:=2))(|(sAMAccountName={login})(userPrincipalName={login})))'
const AD_GROUP_FILTER = '(&(objectClass=group)(member:1.2.840.113556.1.4.1941:={dn}))'

export function ldapConfig(env = process.env) {
  if (!env.LDAP_URL) return null
  // Passwörter gehen nie unverschlüsselt über die Leitung
  if (!env.LDAP_URL.startsWith('ldaps://')) throw new Error('LDAP_URL muss mit ldaps:// beginnen')
  const required = (name: string) => {
    const value = env[name]
    if (!value) throw new Error(`${name} fehlt`)
    return value
  }
  // eigene Zertifizierungsstelle; eine leere Datei heißt: nur öffentliche CAs
  const ca = env.LDAP_CA_FILE ? readFileSync(env.LDAP_CA_FILE, 'utf8').trim() : ''
  return {
    url: env.LDAP_URL,
    ca: ca || undefined,
    bindDn: required('LDAP_BIND_DN'),
    bindPassword: required('LDAP_BIND_PASSWORD'),
    baseDn: required('LDAP_BASE_DN'),
    userFilter: env.LDAP_USER_FILTER || AD_USER_FILTER,
    groupBaseDn: env.LDAP_GROUP_BASE_DN || required('LDAP_BASE_DN'),
    groupFilter: env.LDAP_GROUP_FILTER || AD_GROUP_FILTER,
    loginGroup: env.LDAP_LOGIN_GROUP || '',
  }
}

const first = (entry: Entry, name: string) => {
  const value = entry[name]
  return Array.isArray(value) ? value[0] : value
}
const text = (entry: Entry, name: string) => first(entry, name)?.toString() || ''

// null: unbekannt, falsches Passwort oder nicht berechtigt. Verbindungsfehler werden geworfen.
export async function ldapAuthenticate(config: LdapConfig, login: string, password: string): Promise<LdapUser | null> {
  // Ein leeres Passwort wäre eine anonyme Anmeldung und würde vom Server akzeptiert
  if (!password) return null
  const connect = () => new Client({ url: config.url, tlsOptions: config.ca ? { ca: [config.ca] } : undefined, connectTimeout: 5000, timeout: 10_000 })
  const directory = connect()
  try {
    await directory.bind(config.bindDn, config.bindPassword)
    const { searchEntries } = await directory.search(config.baseDn, {
      filter: config.userFilter.replaceAll('{login}', () => Filter.escape(login)),
      attributes: ['mail', 'userPrincipalName', 'displayName', 'givenName', 'sn', 'cn', 'objectGUID', 'entryUUID'],
      explicitBufferAttributes: ['objectGUID'],
      sizeLimit: 2,
    })
    const entry = searchEntries.length === 1 ? searchEntries[0]! : null
    if (!entry) return null

    const own = connect()
    try {
      await own.bind(entry.dn, password)
    }
    catch (error) {
      // 49: invalidCredentials
      if ((error as { code?: number }).code === 49) return null
      throw error
    }
    finally {
      await own.unbind().catch(() => {})
    }

    const found = await directory.search(config.groupBaseDn, {
      filter: config.groupFilter.replaceAll('{dn}', () => Filter.escape(entry.dn)),
      attributes: ['cn'],
      paged: true,
    })
    const groups = found.searchEntries.map(group => text(group, 'cn')).filter(Boolean)
    if (config.loginGroup && !groups.some(g => g.toLowerCase() === config.loginGroup.toLowerCase())) return null

    const guid = first(entry, 'objectGUID')
    const email = (text(entry, 'mail') || text(entry, 'userPrincipalName')).toLowerCase()
    return {
      id: guid ? Buffer.from(guid).toString('base64') : text(entry, 'entryUUID') || entry.dn,
      email: email.includes('@') ? email : `${login.toLowerCase().replace(/[^a-z0-9._-]/g, '_')}@ldap.invalid`,
      name: text(entry, 'displayName') || `${text(entry, 'givenName')} ${text(entry, 'sn')}`.trim() || text(entry, 'cn') || login,
      groups,
    }
  }
  finally {
    await directory.unbind().catch(() => {})
  }
}
