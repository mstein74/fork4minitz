// Erlaubt sind Webadressen, Windows-Netzwerkpfade (UNC) und Pfade auf freigegebenen
// Laufwerksbuchstaben. Alles andere, etwa javascript:, data: oder file:, wird abgewiesen.
export type Drive = { letter: string, label: string }
export type LinkRules = { drives: Drive[], extensions: string[] }
export type LinkKind = 'url' | 'unc' | 'drive'

// Lokale bzw. persönliche Laufwerke lassen sich auch in der Administration nicht freigeben
export const forbiddenDrives = ['C', 'Z']

// Der Explorer setzt bei „Als Pfad kopieren“ Anführungszeichen um den Pfad
export const cleanTarget = (input: string) => input.trim().replace(/^"(.*)"$/, '$1').trim()

export function linkKind(target: string): LinkKind | null {
  if (/^https?:\/\/[^\s]+$/i.test(target)) {
    try {
      new URL(target)
      return 'url'
    }
    catch {
      return null
    }
  }
  const unc = /^\\\\([^\\/:*?"<>|\r\n]+)\\([^\\/:*?"<>|\r\n]+)(\\[^:*?"<>|/\r\n]*)*$/.exec(target)
  const drive = /^[a-z]:\\[^:*?"<>|/\r\n]*$/i.test(target)
  if (!unc && !drive) return null
  // „..“ sowie Punkt oder Leerzeichen am Ende verschleiern, was Windows wirklich öffnet
  if (target.split('\\').some(part => part === '..' || /[. ]$/.test(part))) return null
  // \\rechner\c$ wäre ein Umweg auf das gesperrte lokale Laufwerk
  if (unc && /^[cz]\$$/i.test(unc[2]!)) return null
  return drive ? 'drive' : 'unc'
}

// Dateiendung eines Pfads; Ordner (ohne Endung oder mit \ am Ende) haben keine
function extension(target: string, kind: LinkKind) {
  const parts = target.split('\\')
  const inside = parts.slice(kind === 'unc' ? 4 : 1)
  const name = inside.at(-1) ?? ''
  return /\.([^.]+)$/.exec(name)?.[1]?.toLowerCase() ?? null
}

// Fehlermeldung oder null, wenn der Link nach den Regeln der Serie zulässig ist
export function linkError(target: string, rules: LinkRules | null): string | null {
  const kind = linkKind(target)
  if (!kind) return 'Erlaubt sind Adressen mit http:// oder https://, UNC-Pfade wie \\\\server\\freigabe\\datei und freigegebene Laufwerke.'
  if (kind === 'url') return null
  if (kind === 'drive') {
    const letter = target[0]!.toUpperCase()
    const allowed = rules?.drives ?? []
    if (!allowed.some(d => d.letter === letter)) {
      return allowed.length
        ? `Laufwerk ${letter}: ist nicht freigegeben. Erlaubt: ${allowed.map(d => `${d.letter}:`).join(', ')}`
        : 'Für diese Serie sind keine Laufwerke freigegeben.'
    }
  }
  const ext = extension(target, kind)
  if (ext && rules?.extensions.length && !rules.extensions.includes(ext)) {
    return `Dateityp .${ext} ist nicht erlaubt. Erlaubt: ${rules.extensions.join(', ')}. Ordner mit Punkt im Namen mit \\ abschließen.`
  }
  return null
}

export const isWebUrl = (target: string) => linkKind(target) === 'url'

export const meetingForms = { onsite: 'Präsenz', video: 'Videokonferenz', hybrid: 'Hybrid-Sitzung' } as const

// Whiteboards und Tools: je Zeile eine Adresse, davor optional eine Bezeichnung.
// null, wenn eine Zeile nicht auf eine http- oder https-Adresse endet.
export function toolLinks(lines: string): { label: string, url: string }[] | null {
  const links = []
  for (const line of lines.split('\n').map(l => l.trim()).filter(Boolean)) {
    const url = line.split(/\s+/).at(-1)!
    if (!isWebUrl(url)) return null
    links.push({ label: line.slice(0, -url.length).trim() || new URL(url).hostname, url })
  }
  return links
}
