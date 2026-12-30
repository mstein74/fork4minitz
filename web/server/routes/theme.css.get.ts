import { readFile } from 'node:fs/promises'

// Liefert die optionale Corporate-Design-Datei aus THEME_CSS_PATH (z. B. als Volume/ConfigMap).
export default defineEventHandler(async (event) => {
  setHeader(event, 'content-type', 'text/css; charset=utf-8')
  const path = process.env.THEME_CSS_PATH
  if (!path) return ''
  try {
    return await readFile(path, 'utf8')
  }
  catch (error) {
    console.warn('Theme-Datei nicht lesbar:', (error as Error).message)
    return ''
  }
})
