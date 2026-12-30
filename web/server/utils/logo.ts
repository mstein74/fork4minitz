import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

// Das Logo liegt wie theme.css außerhalb des Images in THEME_DIR.
export async function readLogo(): Promise<{ type: string, data: Buffer } | undefined> {
  const dir = process.env.THEME_DIR
  if (!dir) return
  for (const [file, type] of [['logo.svg', 'image/svg+xml'], ['logo.png', 'image/png']] as const) {
    try {
      return { type, data: await readFile(join(dir, file)) }
    }
    catch {
      // nächste Variante probieren
    }
  }
}
