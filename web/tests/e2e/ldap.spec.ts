import { expect, test, type Page } from '@playwright/test'

test.skip(!process.env.LDAP_TEST, 'nur mit Test-Verzeichnis (compose.ldap.yml)')
test.describe.configure({ timeout: 90_000 })

const password = process.env.E2E_PASSWORD ?? ''

// Die Anmeldung ist begrenzt (wenige Versuche je 10 Sekunden); der Test wartet, statt den Schutz abzuschalten
async function login(page: Page, username: string) {
  await page.goto('/login')
  await page.getByLabel('Windows-Anmeldename').fill(username)
  await page.getByLabel('Passwort', { exact: true }).fill(password)
  await expect(async () => {
    await page.getByRole('button', { name: 'Anmelden', exact: true }).click({ timeout: 1000 })
    await expect(page.getByRole('heading', { name: 'Sitzungsserien' })).toBeVisible({ timeout: 3000 })
  }).toPass({ timeout: 30_000 })
}

test('falsches Passwort und unbekannte Namen werden abgewiesen', async ({ request, baseURL }) => {
  await new Promise(resolve => setTimeout(resolve, 11_000))
  for (const [username, secret] of [['erika', 'falsches-passwort'], ['*', password], ['niemand', password]]) {
    const response = await request.post('/api/auth/sign-in/ldap', { headers: { origin: baseURL! }, data: { username, password: secret } })
    expect(response.status(), username).toBe(401)
  }
})

test('AD-Gruppen geben Rollen und Administration', async ({ browser }) => {
  const [first, second] = await Promise.all([browser.newContext(), browser.newContext()])
  const erika = await first.newPage()
  const max = await second.newPage()
  const series = `AD-Serie ${Date.now()}`

  await login(erika, 'erika')
  await expect(erika.getByRole('link', { name: 'Administration' })).toBeVisible()
  await erika.getByLabel('Projekt').fill('E2E')
  await erika.getByLabel('Name der Serie').fill(series)
  await erika.getByRole('button', { name: 'Serie anlegen' }).click()

  await login(max, 'max')
  await expect(max.getByRole('link', { name: 'Administration' })).toHaveCount(0)
  await expect(max.getByText(series)).toHaveCount(0)

  // Gruppe zuordnen, Schreibweise spielt keine Rolle
  await erika.getByLabel('Gruppenname').fill('abteilungsleitungen')
  await erika.getByRole('combobox', { name: 'Rolle der Gruppe' }).selectOption('invited')
  await erika.getByRole('button', { name: 'Gruppe hinzufügen' }).click()
  await expect(erika.getByText('(über Gruppe)')).toBeVisible()

  await max.reload()
  await max.getByRole('link', { name: series }).click()
  await expect(max.getByRole('button', { name: 'Protokoll anlegen' })).toHaveCount(0)

  // Gruppenmitglieder stehen in neuen Protokollen als Teilnehmende
  await erika.getByLabel('Datum der Sitzung').fill('2027-04-06')
  await erika.getByRole('button', { name: 'Protokoll anlegen' }).click()
  await erika.locator('.people summary').click()
  await expect(erika.getByRole('checkbox', { name: 'Max Muster', exact: true })).toBeVisible()
  // Rolle aus der Gruppe lässt sich nicht an der Person herabsetzen, aber anheben
  await erika.getByRole('combobox', { name: 'Rolle: Max Muster' }).selectOption('informed')
  await expect(erika.getByRole('alert')).toContainText('aus einer Gruppe')
  await erika.getByRole('combobox', { name: 'Rolle: Max Muster' }).selectOption('moderator')
  await expect(erika.getByRole('combobox', { name: 'Rolle: Max Muster' })).toHaveValue('moderator')

  // AD-Konten ändern ihr Passwort nicht hier
  await max.goto('/konto')
  await expect(max.getByText('Windows-Konto')).toBeVisible()
  await Promise.all([first.close(), second.close()])
})
