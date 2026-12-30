import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

// Standardzeichen: „journal-text“ aus Bootstrap Icons (MIT) auf farbigem Grund
const standard = (color: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-3 -3 22 22" fill="#fff"><rect x="-3" y="-3" width="22" height="22" rx="4" fill="${color}"/><path d="M5 10.5a.5.5 0 0 1 .5-.5h2a.5.5 0 0 1 0 1h-2a.5.5 0 0 1-.5-.5m0-2a.5.5 0 0 1 .5-.5h5a.5.5 0 0 1 0 1h-5a.5.5 0 0 1-.5-.5m0-2a.5.5 0 0 1 .5-.5h5a.5.5 0 0 1 0 1h-5a.5.5 0 0 1-.5-.5m0-2a.5.5 0 0 1 .5-.5h5a.5.5 0 0 1 0 1h-5a.5.5 0 0 1-.5-.5"/><path d="M3 0h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2v-1h1v1a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V2a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1v1H1V2a2 2 0 0 1 2-2"/><path d="M1 5v-.5a.5.5 0 0 1 1 0V5h.5a.5.5 0 0 1 0 1h-2a.5.5 0 0 1 0-1zm0 3v-.5a.5.5 0 0 1 1 0V8h.5a.5.5 0 0 1 0 1h-2a.5.5 0 0 1 0-1zm0 3v-.5a.5.5 0 0 1 1 0v.5h.5a.5.5 0 0 1 0 1h-2a.5.5 0 0 1 0-1z"/></svg>`

// Die Grundfarbe folgt --color-primary aus theme.css (auskommentierte Werte zählen nicht)
async function themeColor(dir: string | undefined) {
  if (!dir) return
  try {
    const css = (await readFile(join(dir, 'theme.css'), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '')
    return /--color-primary\s*:\s*(#[0-9a-f]{3,8})\b/i.exec(css)?.[1]
  }
  catch {
    return undefined
  }
}

// favicon.svg, .png oder .ico aus THEME_DIR ersetzen das Standardzeichen
export default defineEventHandler(async (event) => {
  const dir = process.env.THEME_DIR
  if (dir) {
    for (const [file, type] of [['favicon.svg', 'image/svg+xml'], ['favicon.png', 'image/png'], ['favicon.ico', 'image/x-icon']] as const) {
      try {
        const data = await readFile(join(dir, file))
        setHeader(event, 'content-type', type)
        return data
      }
      catch {
        // nächste Variante probieren
      }
    }
  }
  setHeader(event, 'content-type', 'image/svg+xml')
  return standard(await themeColor(dir) ?? '#1f4e79')
})
