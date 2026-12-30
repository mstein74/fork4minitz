export type Health = { status: 'ok' | 'unavailable' }

export async function checkReadiness(ping: () => Promise<unknown>): Promise<Health> {
  try {
    await ping()
    return { status: 'ok' }
  }
  catch {
    return { status: 'unavailable' }
  }
}
