import { describe, expect, it } from 'vitest'
import { linkKind } from '../../shared/links'

describe('linkKind', () => {
  it('erkennt Webadressen und UNC-Pfade', () => {
    expect(linkKind('https://example.org/a?b=1')).toBe('url')
    expect(linkKind('http://intranet/wiki')).toBe('url')
    expect(linkKind('\\\\server\\freigabe\\Ordner mit Leerzeichen\\Datei.pdf')).toBe('unc')
  })
  it('weist gefährliche und unvollständige Angaben ab', () => {
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'file:///etc/passwd', 'example.org', '\\\\server', 'C:\\temp\\a.txt', 'https://', ' https://example.org']) {
      expect(linkKind(bad), bad).toBeNull()
    }
  })
})
