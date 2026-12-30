import { describe, expect, it } from 'vitest'
import { checkReadiness } from '../../shared/health'

describe('checkReadiness', () => {
  it('meldet ok, wenn die Datenbank antwortet', async () => {
    await expect(checkReadiness(async () => 1)).resolves.toEqual({ status: 'ok' })
  })

  it('meldet unavailable ohne Fehlerdetails', async () => {
    const result = await checkReadiness(async () => { throw new Error('interner Hostname') })
    expect(result).toEqual({ status: 'unavailable' })
  })
})
