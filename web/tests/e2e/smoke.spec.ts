import { expect, test } from '@playwright/test'

test('Startseite zeigt verbundene Datenbank ohne CSP-Fehler', async ({ page }) => {
  const errors: string[] = []
  page.on('console', message => message.type() === 'error' && errors.push(message.text()))

  await page.goto('/')
  await expect(page.getByRole('status')).toContainText('verbunden')
  expect(errors).toEqual([])
})

test('Sicherheitsheader sind gesetzt', async ({ request }) => {
  const headers = (await request.get('/')).headers()
  expect(headers['content-security-policy']).toContain('script-src')
  expect(headers['x-content-type-options']).toBe('nosniff')
})
