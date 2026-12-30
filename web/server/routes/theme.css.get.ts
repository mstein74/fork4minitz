import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

// Liefert die optionale Corporate-Design-Datei theme.css aus THEME_DIR (z. B. als Volume/ConfigMap).
export default defineEventHandler(async (event) => {
  setHeader(event, 'content-type', 'text/css; charset=utf-8')
  const dir = process.env.THEME_DIR
  if (!dir) return ''
  try {
    return await readFile(join(dir, 'theme.css'), 'utf8')
  }
  catch (error) {
    console.warn('Theme-Datei nicht lesbar:', (error as Error).message)
    return ''
  }
})
