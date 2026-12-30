// Erlaubt sind nur Webadressen und Windows-Netzwerkpfade (UNC). Alles andere, etwa
// javascript:, data: oder file:, wird abgewiesen.
export function linkKind(target: string): 'url' | 'unc' | null {
  if (/^\\\\[^\\/:*?"<>|\r\n]+\\[^"<>|*?\r\n]+$/.test(target)) return 'unc'
  if (!/^https?:\/\/[^\s]+$/i.test(target)) return null
  try {
    new URL(target)
    return 'url'
  }
  catch {
    return null
  }
}
