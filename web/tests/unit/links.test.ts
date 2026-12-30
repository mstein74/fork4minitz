import { describe, expect, it } from 'vitest'
import { cleanTarget, linkError, linkKind, toolLinks } from '../../shared/links'

const rules = { drives: [{ letter: 'F', label: 'Fileserver' }], extensions: ['pdf', 'docx'] }

describe('linkKind', () => {
  it('erkennt Webadressen, UNC- und Laufwerkspfade', () => {
    expect(linkKind('https://example.org/a?b=1')).toBe('url')
    expect(linkKind('\\\\server\\freigabe\\Ordner mit Leerzeichen\\Datei.pdf')).toBe('unc')
    expect(linkKind('F:\\Ablage\\Datei.pdf')).toBe('drive')
    expect(linkKind(cleanTarget('"F:\\Ablage\\Datei.pdf"'))).toBe('drive')
  })
  it('weist gefährliche und unvollständige Angaben ab', () => {
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'file:///etc/passwd', 'example.org', '\\\\server', 'https://',
      'F:Datei.pdf', 'F:\\a\\..\\b.pdf', 'F:\\programm.exe.', 'F:\\datei.pdf:versteckt', '\\\\localhost\\c$\\x.pdf']) {
      expect(linkKind(bad), bad).toBeNull()
    }
  })
})

describe('linkError', () => {
  it('lässt nur freigegebene Laufwerke und Dateitypen zu', () => {
    expect(linkError('f:\\Ablage\\Plan.PDF', rules)).toBeNull()
    expect(linkError('F:\\Ablage\\Unterordner', rules)).toBeNull()
    expect(linkError('F:\\Stand v1.2\\', rules)).toBeNull()
    expect(linkError('\\\\server\\freigabe.alt', rules)).toBeNull()
    expect(linkError('F:\\tool.exe', rules)).toContain('.exe')
    expect(linkError('\\\\server\\freigabe\\tool.exe', rules)).toContain('.exe')
    expect(linkError('G:\\a.pdf', rules)).toContain('nicht freigegeben')
    expect(linkError('C:\\a.pdf', rules)).toContain('nicht freigegeben')
    expect(linkError('F:\\a.pdf', null)).toContain('keine Laufwerke')
    expect(linkError('https://example.org/x.exe', rules)).toBeNull()
  })
})

it('Whiteboards und Tools: nur Webadressen, Bezeichnung optional', () => {
  expect(toolLinks('Board https://a.example.org/x\n\nhttps://b.example.org')).toEqual([
    { label: 'Board', url: 'https://a.example.org/x' }, { label: 'b.example.org', url: 'https://b.example.org' },
  ])
  expect(toolLinks('Board javascript:alert(1)')).toBeNull()
})
