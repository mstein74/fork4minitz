import { useAuth } from '../../utils/auth'

export default defineEventHandler((event) => {
  // Für die Anmeldebremse zählt die Adresse der Verbindung; ein mitgeschickter Header wird überschrieben
  event.node.req.headers['x-client-ip'] = event.node.req.socket.remoteAddress ?? ''
  return useAuth().handler(toWebRequest(event))
})
