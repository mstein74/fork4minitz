import { checkReadiness } from '../../../shared/health'
import { usePool } from '../../utils/db'

export default defineEventHandler(async (event) => {
  // Abfrage auf die erste Tabelle: prüft Verbindung und eingespielte Migrationen
  const health = await checkReadiness(() => usePool().query('select 1 from meeting_series limit 1'))
  if (health.status !== 'ok') setResponseStatus(event, 503)
  return health
})
