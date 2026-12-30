import { expect, test, type Page } from '@playwright/test'

const password = process.env.E2E_PASSWORD ?? ''

async function login(page: Page) {
  await page.goto('/login')
  await page.getByLabel('E-Mail-Adresse').fill('e2e@example.test')
  await page.getByLabel('Passwort', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Anmelden' }).click()
  await expect(page.getByRole('heading', { name: 'Sitzungsserien' })).toBeVisible()
}

test('ohne Anmeldung gibt es keine Daten', async ({ page, request }) => {
  expect((await request.get('/api/series')).status()).toBe(401)
  expect((await request.get('/api/tasks')).status()).toBe(401)
  await page.goto('/')
  await expect(page).toHaveURL(/\/login$/)
})

test('Registrierung ist gesperrt', async ({ request, baseURL }) => {
  const response = await request.post('/api/auth/sign-up/email', {
    headers: { origin: baseURL! },
    data: { email: 'fremd@example.test', password: 'ein-langes-passwort', name: 'Fremd' },
  })
  expect(response.ok()).toBe(false)
})

test('Sicherheitsheader sind gesetzt', async ({ request }) => {
  const headers = (await request.get('/login')).headers()
  expect(headers['content-security-policy']).toContain('script-src')
  expect(headers['x-content-type-options']).toBe('nosniff')
})

test('Passwort ändern verlangt eine Wiederholung und kann angezeigt werden', async ({ page }) => {
  await login(page)
  await page.getByRole('link', { name: 'E2E Test' }).click()
  const fresh = page.getByLabel('Neues Passwort (mindestens 12 Zeichen)')
  await page.getByLabel('Aktuelles Passwort').fill(password)
  await fresh.fill('ein-neues-passwort-1')
  await page.getByLabel('Neues Passwort wiederholen').fill('ein-neues-passwort-2')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByRole('status')).toHaveText('Die beiden neuen Passwörter stimmen nicht überein.')
  await expect(fresh).toHaveAttribute('type', 'password')
  await page.getByLabel('Passwörter anzeigen').check()
  await expect(fresh).toHaveAttribute('type', 'text')
})

test('Protokoll anlegen, abschließen und offene Aufgabe übernehmen', async ({ page }) => {
  const errors: string[] = []
  page.on('console', message => message.type() === 'error' && errors.push(message.text()))
  page.on('dialog', dialog => dialog.accept())
  const series = `Testserie ${Date.now()}`
  await login(page)

  await page.getByLabel('Projekt').fill('E2E')
  await page.getByLabel('Name der Serie').fill(series)
  await page.getByRole('button', { name: 'Serie anlegen' }).click()
  await page.getByLabel('Datum der Sitzung').fill('2027-01-12')
  await page.getByRole('button', { name: 'Protokoll anlegen' }).click()

  await page.getByLabel('Neues Thema').fill('Thema <eins>')
  await page.getByRole('button', { name: '+ Thema hinzufügen' }).click()
  await page.getByRole('button', { name: '+ Erläuterung zur Serie' }).click()
  await page.getByLabel('Erläuterung zur Serie').fill('Gilt für jede Sitzung')
  await page.getByRole('button', { name: 'Speichern', exact: true }).first().click()
  await expect(page.getByText('Gilt für jede Sitzung')).toBeVisible()
  await page.getByRole('button', { name: '+ Erläuterung zum Thema' }).click()
  await page.getByLabel('Erläuterung zum Thema').fill('Hintergrund zum Thema')
  await page.locator('.explanation').getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByText('Hintergrund zum Thema')).toBeVisible()
  await page.getByRole('button', { name: '+ Information' }).click()
  await page.getByLabel('Neue Information').fill('Nur heute wichtig')
  await page.getByRole('button', { name: 'Hinzufügen', exact: true }).click()
  await page.getByRole('button', { name: '+ Aufgabe' }).click()
  await page.getByLabel('Neue Aufgabe').fill(`Aufgabe für ${series}`)
  await page.getByLabel('Zuständig').selectOption({ label: 'E2E Test' })
  await page.getByRole('button', { name: 'Hinzufügen', exact: true }).click()
  await expect(page.getByText('Nur heute wichtig')).toBeVisible()

  // Reihenfolge: zweites Thema anlegen, per Tastatur nach oben, Aufgabe per Maus hineinziehen
  await page.getByLabel('Neues Thema').fill('Zweites')
  await page.getByRole('button', { name: '+ Thema hinzufügen' }).click()
  await page.getByRole('button', { name: 'Thema nach oben: Zweites' }).click()
  const agenda = page.getByRole('navigation', { name: 'Tagesordnung' }).getByRole('link')
  await expect(agenda).toHaveText(['Zweites', 'Thema <eins>'])

  const task = page.locator('.item', { hasText: `Aufgabe für ${series}` })
  const from = (await task.locator('.item-grip').boundingBox())!
  const to = (await page.locator('section[aria-label="Zweites"] .items').boundingBox())!
  await page.mouse.move(from.x + 3, from.y + 3)
  await page.mouse.down()
  await page.mouse.move(to.x + 40, to.y + to.height / 2, { steps: 20 })
  await page.mouse.up()
  await expect(page.locator('section[aria-label="Zweites"]').getByText(`Aufgabe für ${series}`)).toBeVisible()
  await page.reload()
  await expect(page.locator('section[aria-label="Zweites"]').getByText(`Aufgabe für ${series}`)).toBeVisible()

  // Sprungmarke
  await agenda.filter({ hasText: 'Thema <eins>' }).click()
  await expect(page).toHaveURL(/#thema-/)

  await page.getByRole('button', { name: 'Protokoll abschließen' }).click()
  await expect(page.getByRole('button', { name: 'Wieder öffnen' })).toBeVisible()
  await expect(page.getByRole('button', { name: '+ Aufgabe' })).toHaveCount(0)
  // Änderungen an abgeschlossenen Protokollen lehnt auch der Server ab
  const id = page.url().split('/').pop()!
  const token = await page.locator('meta[name="csrf-token"]').getAttribute('content')
  const status = await page.evaluate(async ([minute, csrf]) => (await fetch(`/api/minutes/${minute}`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'csrf-token': csrf! }, body: JSON.stringify({ type: 'addTopic', title: 'zu spät' }),
  })).status, [id, token])
  expect(status).toBe(409)
  errors.length = 0

  await page.getByRole('link', { name: series }).click()
  await page.getByLabel('Datum der Sitzung').fill('2027-01-19')
  await page.getByRole('button', { name: 'Protokoll anlegen' }).click()
  await expect(page.getByRole('heading', { name: 'Protokoll vom 19. Januar 2027' })).toBeVisible()
  await expect(page.getByText(`Aufgabe für ${series}`).first()).toBeVisible()
  await expect(page.getByText('Nur heute wichtig')).toHaveCount(0)
  await expect(page.getByText('Gilt für jede Sitzung')).toBeVisible()
  await expect(page.getByText('Hintergrund zum Thema')).toBeVisible()

  await page.getByRole('link', { name: 'Start' }).click()
  // erst wenn die Startseite steht: die Protokollseite hat eine gleich benannte Checkbox
  await expect(page.getByRole('heading', { name: 'Meine Aufgaben' })).toBeVisible()
  await page.getByRole('checkbox', { name: new RegExp(`Aufgabe für ${series}`) }).click()
  await expect(page.getByRole('checkbox', { name: new RegExp(`Aufgabe für ${series}`) })).toHaveCount(0)
  expect(errors).toEqual([])
})
