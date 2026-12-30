import { expect, test, type Page } from '@playwright/test'

const password = process.env.E2E_PASSWORD ?? ''

async function login(page: Page, email = 'e2e@example.test') {
  await page.goto('/login')
  if (process.env.LDAP_TEST) await page.getByRole('button', { name: 'Mit lokalem Konto anmelden' }).click()
  await page.getByLabel('E-Mail-Adresse').fill(email)
  await page.getByLabel('Passwort', { exact: true }).fill(password)
  // Die Anmeldung ist begrenzt (wenige Versuche je 10 Sekunden); der Test wartet, statt den Schutz abzuschalten
  await expect(async () => {
    await page.getByRole('button', { name: 'Anmelden', exact: true }).click({ timeout: 1000 })
    await expect(page.getByRole('heading', { name: 'Sitzungsserien' })).toBeVisible({ timeout: 3000 })
  }).toPass({ timeout: 25_000 })
}

// Die Teilnehmenden sind zunächst zugeklappt
const openPeople = (page: Page) => page.locator('.people summary').click()

test('ohne Anmeldung gibt es keine Daten', async ({ page, request }) => {
  expect((await request.get('/api/series')).status()).toBe(401)
  expect((await request.get('/api/tasks')).status()).toBe(401)
  await page.goto('/')
  await expect(page).toHaveURL(/\/login$/)
})

test('Titel und Favicon sind vorhanden', async ({ page, request }) => {
  await page.goto('/login')
  await expect(page).toHaveTitle('Protokolle')
  const icon = await request.get('/theme/favicon')
  expect(icon.status()).toBe(200)
  expect(icon.headers()['content-type']).toBe('image/svg+xml')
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
  await expect(page.getByRole('alert')).toContainText('Die beiden neuen Passwörter stimmen nicht überein.')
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
  // Sitzungsangaben; die Notiz-Karte hat ihre eigene Speichern-Schaltfläche
  const head = page.locator('form.note')
  await head.getByLabel('Sitzungsform').selectOption('hybrid')
  await head.getByLabel('Raum').fill('2.14')
  await head.getByLabel('Videokonferenzlink').fill('https://meet.example.org/runde')
  await head.getByLabel(/^Whiteboards und Tools/).fill('javascript:alert(1)')
  await head.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await head.getByLabel(/^Whiteboards und Tools/).fill('Whiteboard https://board.example.org/a')
  await head.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.locator('.meeting')).toContainText('Raum: 2.14')
  await expect(page.locator('.meeting').getByRole('link', { name: 'Whiteboard' })).toHaveAttribute('href', 'https://board.example.org/a')

  await openPeople(page)
  await page.getByLabel('Gäste (ein Name je Zeile)').fill('Gast Eins')
  await page.getByRole('button', { name: 'Gäste speichern' }).click()
  await page.reload()
  await openPeople(page)
  await expect(page.getByLabel('Gäste (ein Name je Zeile)')).toHaveValue('Gast Eins')

  // Reihenfolge: zweites Thema anlegen, per Tastatur nach oben, Aufgabe per Maus hineinziehen
  await page.getByLabel('Neues Thema').fill('Zweites')
  await page.getByRole('button', { name: '+ Thema hinzufügen' }).click()
  await page.getByRole('button', { name: 'Thema nach oben: Zweites' }).click()
  const agenda = page.getByRole('navigation', { name: 'Tagesordnung' }).getByRole('link')
  await expect(agenda).toHaveText(['Zweites', 'Thema <eins>'])

  // Quelle und Ziel müssen gleichzeitig sichtbar sein
  await page.setViewportSize({ width: 1280, height: 1800 })
  const task = page.locator('.item', { hasText: `Aufgabe für ${series}` })
  const from = (await task.locator('.item-grip').boundingBox())!
  const to = (await page.locator('section[aria-label="Zweites"] > .items').boundingBox())!
  await page.mouse.move(from.x + 3, from.y + 3)
  await page.mouse.down()
  await page.mouse.move(to.x + 40, to.y + to.height / 2, { steps: 20 })
  await page.mouse.up()
  await expect(page.locator('section[aria-label="Zweites"]').getByText(`Aufgabe für ${series}`)).toBeVisible()
  await page.reload()
  await expect(page.locator('section[aria-label="Zweites"]').getByText(`Aufgabe für ${series}`)).toBeVisible()

  // Unterpunkt und Dokumentlinks
  await page.locator('section[aria-label="Zweites"]').getByRole('button', { name: '+ Unterpunkt' }).click()
  await page.getByLabel('Neuer Unterpunkt').fill('Teil A')
  await page.getByRole('button', { name: 'Unterpunkt speichern' }).click()
  await expect(agenda).toHaveText(['Zweites', 'Teil A', 'Thema <eins>'])
  await expect(page.getByRole('heading', { name: '1.1 Teil A' })).toBeVisible()
  const part = page.locator('section[aria-label="Teil A"]')
  await part.getByRole('button', { name: '+ Dokument verlinken' }).click()
  await part.getByLabel('Adresse oder UNC-Pfad').fill('javascript:alert(1)')
  await part.getByRole('button', { name: 'Link speichern' }).click()
  await expect(page.getByRole('alert')).toContainText('Erlaubt sind')
  await part.getByLabel('Adresse oder UNC-Pfad').fill('https://example.org/vorlage')
  await part.getByRole('button', { name: 'Link speichern' }).click()
  await expect(part.getByRole('link', { name: 'https://example.org/vorlage' })).toHaveAttribute('rel', 'noopener noreferrer')
  // Laufwerke gehen erst mit einem Serientyp
  await part.getByRole('button', { name: '+ Dokument verlinken' }).click()
  await part.getByLabel('Adresse oder UNC-Pfad').fill('F:\\Ablage\\plan.pdf')
  await part.getByRole('button', { name: 'Link speichern' }).click()
  await expect(page.getByRole('alert')).toContainText('keine Laufwerke')
  await part.getByRole('button', { name: 'Abbrechen' }).click()

  // Tags und Filter
  await page.getByRole('button', { name: 'Tag hinzufügen: Teil A' }).click()
  await page.getByLabel('Neues Tag: Teil A').fill('#Haushalt')
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  const filter = page.getByRole('group', { name: 'Nach Tag filtern' }).getByRole('button', { name: '#Haushalt' })
  await filter.click()
  await expect(page.locator('section[aria-label="Thema <eins>"]')).toHaveCount(0)
  await expect(page.locator('section[aria-label="Teil A"]')).toBeVisible()
  await filter.click()
  await expect(page.locator('section[aria-label="Thema <eins>"]')).toBeVisible()

  await part.getByRole('button', { name: '+ Dokument verlinken' }).click()
  await part.getByLabel('Adresse oder UNC-Pfad').fill('\\\\server\\freigabe\\plan.pdf')
  await part.getByRole('button', { name: 'Link speichern' }).click()
  await expect(part.getByRole('button', { name: 'Pfad kopieren' })).toBeVisible()
  // Unterpunkt unter das andere Thema und wieder zurück
  const zweites = await page.locator('section[aria-label="Zweites"]').getAttribute('data-id')
  await page.getByRole('combobox', { name: 'Einordnen: Teil A' }).selectOption({ label: 'unter 2. Thema <eins>' })
  await expect(page.getByRole('heading', { name: '2.1 Teil A' })).toBeVisible()
  await page.getByRole('combobox', { name: 'Einordnen: Teil A' }).selectOption(zweites!)
  await expect(page.getByRole('heading', { name: '1.1 Teil A' })).toBeVisible()

  // Sprungmarke
  await agenda.filter({ hasText: 'Thema <eins>' }).click()
  await expect(page).toHaveURL(/#thema-/)

  await page.getByRole('button', { name: 'Protokoll abschließen' }).click()
  await expect(page.getByRole('button', { name: 'Wieder öffnen' })).toBeVisible()
  await expect(page.getByRole('button', { name: '+ Aufgabe' })).toHaveCount(0)
  await expect(page.getByText('Gast Eins')).toBeHidden()
  // Im Ausdruck stehen die Teilnehmenden auch ohne Aufklappen
  await page.evaluate(() => dispatchEvent(new Event('beforeprint')))
  await expect(page.getByText('Gast Eins')).toBeVisible()
  await page.evaluate(() => dispatchEvent(new Event('afterprint')))
  await expect(page.getByText('Gast Eins')).toBeHidden()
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

  // Sitzungsangaben kommen aus dem letzten Protokoll mit
  await expect(page.locator('.meeting')).toContainText('Raum: 2.14')

  // Rechte Spalte lässt sich ausblenden und bleibt es nach dem Neuladen
  const aside = page.getByRole('heading', { name: 'Weitere Protokolle' })
  await page.getByRole('button', { name: 'Seitenleiste ausblenden' }).click()
  await expect(aside).toHaveCount(0)
  await page.reload()
  await expect(aside).toHaveCount(0)
  await page.getByRole('button', { name: 'Seitenleiste einblenden' }).click()
  await expect(aside).toBeVisible()

  await page.getByRole('link', { name: 'Start' }).click()
  // erst wenn die Startseite steht: die Protokollseite hat eine gleich benannte Checkbox
  await expect(page.getByRole('heading', { name: 'Meine Aufgaben' })).toBeVisible()
  const box = page.getByRole('checkbox', { name: `Erledigt: Aufgabe für ${series}` })
  // Klick auf den Text springt zur Aufgabe, ohne sie zu erledigen
  await page.getByRole('link', { name: `Aufgabe für ${series}`, exact: true }).click()
  await expect(page.locator('.item.target')).toContainText(`Aufgabe für ${series}`)
  await page.getByRole('link', { name: 'Start' }).click()
  await expect(box).not.toBeChecked()
  // Erledigen, in der Liste wiederfinden und wieder öffnen
  await box.click()
  await expect(box).toBeChecked()
  await page.getByRole('navigation', { name: 'Hauptmenü' }).getByRole('link', { name: 'Meine Aufgaben' }).click()
  await expect(box).toHaveCount(0)
  await page.getByRole('button', { name: 'Erledigt', exact: true }).click()
  await page.getByLabel('Suche').fill(series)
  await expect(page).toHaveURL(/q=Testserie/)
  await expect(box).toBeChecked()
  await box.click()
  await expect(box).toHaveCount(0)
  await page.getByRole('button', { name: 'Offen', exact: true }).click()
  await expect(box).not.toBeChecked()
  await page.getByLabel('Suche').fill('gibt es nicht %')
  await expect(page.getByText('0 Aufgaben')).toBeVisible()
  expect(errors).toEqual([])
})

test('zwei Personen bearbeiten dasselbe Protokoll', async ({ browser }) => {
  test.setTimeout(60_000)
  const [first, second] = await Promise.all([browser.newContext(), browser.newContext()])
  const a = await first.newPage()
  const b = await second.newPage()
  const series = `Gemeinsam ${Date.now()}`
  await login(a)
  await a.getByLabel('Projekt').fill('E2E')
  await a.getByLabel('Name der Serie').fill(series)
  await a.getByRole('button', { name: 'Serie anlegen' }).click()
  await expect(a.getByRole('button', { name: 'Protokoll anlegen' })).toBeVisible()
  const seriesId = a.url().split('/').pop()!
  await a.getByLabel('Datum der Sitzung').fill('2027-02-02')
  await a.getByRole('button', { name: 'Protokoll anlegen' }).click()
  await expect(a.getByRole('heading', { name: /Protokoll vom/ })).toBeVisible()
  await expect(a.getByRole('checkbox', { name: 'E2E Zwei', exact: true })).toHaveCount(0)

  // Erst jetzt hinzugefügt: erscheint trotzdem im Entwurf und lässt sich ankreuzen
  const token = await a.locator('meta[name="csrf-token"]').getAttribute('content')
  const added = await a.evaluate(async ([id, csrf]) => (await fetch(`/api/series/${id}/members`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'csrf-token': csrf! },
    body: JSON.stringify({ email: 'e2e-zwei@example.test', role: 'invited' }),
  })).status, [seriesId, token])
  expect(added).toBe(200)
  await openPeople(a)
  await a.getByRole('checkbox', { name: 'E2E Zwei', exact: true }).click()
  await expect(a.getByRole('checkbox', { name: 'E2E Zwei', exact: true })).toBeChecked()
  await a.reload()
  await openPeople(a)
  await expect(a.getByRole('checkbox', { name: 'E2E Zwei', exact: true })).toBeChecked()

  await login(b, 'e2e-zwei@example.test')
  await b.goto(a.url())
  await openPeople(b)
  await expect(a.getByText('Auch hier:')).toContainText('E2E Zwei')
  await expect(b.getByText('Auch hier:')).toContainText('E2E Test')

  // Eingeladene lesen nur; mit der Rolle Moderation darf ohne Neuladen bearbeitet werden
  await expect(b.getByRole('button', { name: '+ Thema hinzufügen' })).toHaveCount(0)
  // Protokollführung darf den Inhalt bearbeiten, aber nicht abschließen
  await a.getByRole('checkbox', { name: 'Protokollführung: E2E Zwei' }).click()
  await expect(b.getByRole('button', { name: '+ Thema hinzufügen' })).toBeVisible()
  await expect(b.getByRole('button', { name: 'Protokoll abschließen' })).toHaveCount(0)
  await expect(b.getByRole('combobox', { name: /^Rolle:/ })).toHaveCount(0)
  await b.getByLabel('Neues Thema').fill('Von der Protokollführung')
  await b.getByRole('button', { name: '+ Thema hinzufügen' }).click()
  await expect(a.getByRole('heading', { name: /Von der Protokollführung/ })).toBeVisible()
  await a.getByRole('checkbox', { name: 'Protokollführung: E2E Zwei' }).click()
  await expect(b.getByRole('button', { name: '+ Thema hinzufügen' })).toHaveCount(0)

  await a.getByRole('combobox', { name: 'Rolle: E2E Zwei' }).selectOption('moderator')
  await expect(b.getByRole('button', { name: '+ Thema hinzufügen' })).toBeVisible()
  // die einzige Moderation kann sich nicht selbst herabstufen
  await a.getByRole('combobox', { name: 'Rolle: E2E Zwei' }).selectOption('invited')
  await expect(b.getByRole('button', { name: '+ Thema hinzufügen' })).toHaveCount(0)
  await a.getByRole('combobox', { name: 'Rolle: E2E Test' }).selectOption('invited')
  await expect(a.getByRole('alert')).toContainText('Moderation')
  await expect(a.getByRole('combobox', { name: 'Rolle: E2E Test' })).toHaveValue('moderator')
  await a.getByRole('combobox', { name: 'Rolle: E2E Zwei' }).selectOption('moderator')
  await expect(b.getByRole('button', { name: '+ Thema hinzufügen' })).toBeVisible()

  // Neues erscheint ohne Neuladen beim anderen
  await a.getByLabel('Neues Thema').fill('Live')
  await a.getByRole('button', { name: '+ Thema hinzufügen' }).click()
  await expect(b.getByRole('heading', { name: /Live/ })).toBeVisible()
  await a.locator('section[aria-label="Live"]').getByRole('button', { name: '+ Information' }).click()
  await a.getByLabel('Neue Information').fill('Erster Stand')
  await a.getByRole('button', { name: 'Hinzufügen', exact: true }).click()
  await expect(b.getByText('Erster Stand')).toBeVisible()

  // Beide bearbeiten denselben Eintrag: die zweite Eingabe wird nicht überschrieben und überschreibt nicht unbemerkt
  await a.getByRole('button', { name: 'Bearbeiten: Erster Stand' }).click()
  await b.getByRole('button', { name: 'Bearbeiten: Erster Stand' }).click()
  await a.locator('.item textarea').fill('Fassung A')
  await b.locator('.item textarea').fill('Fassung B')
  await a.locator('.item').getByRole('button', { name: 'Speichern' }).click()
  await expect(b.locator('.remote')).toContainText('Fassung A')
  await expect(b.locator('.item textarea')).toHaveValue('Fassung B')
  await b.locator('.item').getByRole('button', { name: 'Speichern' }).click()
  await expect(b.getByRole('alert')).toContainText('jemand anderes')
  await expect(a.getByText('Fassung A')).toBeVisible()
  await b.locator('.item').getByRole('button', { name: 'Speichern' }).click()
  await expect(a.getByText('Fassung B')).toBeVisible()

  // Die Gesamtnotiz folgt, solange man selbst nichts getippt hat
  const noteA = a.getByLabel('Gesamtnotiz (nur dieses Protokoll)')
  const noteB = b.getByLabel('Gesamtnotiz (nur dieses Protokoll)')
  await noteA.fill('Notiz von A')
  await a.locator('form.note').getByRole('button', { name: 'Speichern' }).click()
  await expect(noteB).toHaveValue('Notiz von A')

  await second.close()
  await expect(a.getByText('Auch hier:')).toHaveCount(0)
  await first.close()
})

test('Administration: Serientyp gibt Laufwerke und Dateitypen frei', async ({ page }) => {
  const stamp = Date.now()
  await login(page)
  await page.getByRole('link', { name: 'Administration' }).click()
  await page.getByLabel('Name', { exact: true }).fill(`Typ ${stamp}`)
  await page.getByLabel(/^Laufwerke/).fill('C Lokal')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByRole('alert')).toContainText('gesperrt')
  await page.getByLabel(/^Laufwerke/).fill('F Fileserver\nG Gruppenlaufwerk')
  await page.getByLabel(/^Erlaubte Dateitypen/).fill('pdf, .docx')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByRole('button', { name: `Bearbeiten: Typ ${stamp}` })).toBeVisible()

  await page.getByRole('link', { name: 'Start' }).click()
  await page.getByLabel('Projekt').fill('E2E')
  await page.getByLabel('Name der Serie').fill(`Laufwerke ${stamp}`)
  await page.getByRole('button', { name: 'Serie anlegen' }).click()
  await page.getByRole('combobox', { name: 'Serientyp' }).selectOption({ label: `Typ ${stamp}` })
  await page.getByLabel('Datum der Sitzung').fill('2027-03-02')
  await page.getByRole('button', { name: 'Protokoll anlegen' }).click()
  await page.getByLabel('Neues Thema').fill('Ablage')
  await page.getByRole('button', { name: '+ Thema hinzufügen' }).click()
  await page.getByRole('button', { name: '+ Dokument verlinken' }).click()
  const path = page.getByLabel('Adresse oder UNC-Pfad')
  await path.fill('X:\\a.pdf')
  await page.getByRole('button', { name: 'Link speichern' }).click()
  await expect(page.getByRole('alert')).toContainText('nicht freigegeben')
  await path.fill('F:\\tool.exe')
  await page.getByRole('button', { name: 'Link speichern' }).click()
  await expect(page.getByRole('alert')).toContainText('.exe')
  await path.fill('"F:\\Ablage\\Plan.pdf"')
  await page.getByRole('button', { name: 'Link speichern' }).click()
  await expect(page.locator('.links code')).toHaveText('F:\\Ablage\\Plan.pdf')

  // Der Server prüft dieselben Regeln
  const minute = page.url().split('/').pop()!
  const topic = await page.locator('section[aria-label="Ablage"]').getAttribute('data-id')
  const token = await page.locator('meta[name="csrf-token"]').getAttribute('content')
  const status = await page.evaluate(async ([id, topicId, csrf]) => (await fetch(`/api/minutes/${id}`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'csrf-token': csrf! },
    body: JSON.stringify({ type: 'addLink', topicId, label: '', target: 'C:\\geheim.pdf' }),
  })).status, [minute, topic, token])
  expect(status).toBe(422)

  // Löschen: die Serie bleibt, ist danach ohne Typ
  page.on('dialog', dialog => dialog.accept())
  await page.getByRole('link', { name: 'Administration' }).click()
  await page.getByRole('button', { name: `Löschen: Typ ${stamp}` }).click()
  await expect(page.getByRole('button', { name: `Bearbeiten: Typ ${stamp}` })).toHaveCount(0)
  await page.goto(`/minutes/${minute}`)
  await expect(page.locator('.links code')).toHaveText('F:\\Ablage\\Plan.pdf')
})
