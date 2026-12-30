// Schreibweisen: "12. Januar 2027", "19.01.2027", "09:00 bis 10:30 Uhr"
const parse = (iso: string) => new Date(`${iso}T00:00:00Z`)

export const longDate = (iso: string) =>
  new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(parse(iso))

export const shortDate = (iso: string) =>
  new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(parse(iso))

export function timeRange(start: string, end: string): string {
  if (start && end) return `${start} bis ${end} Uhr`
  return start || end ? `${start || end} Uhr` : ''
}
