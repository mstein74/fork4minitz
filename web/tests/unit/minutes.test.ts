import { describe, expect, it } from 'vitest'
import { buildAgenda } from '../../shared/minutes'
import { longDate, shortDate, timeRange } from '../../shared/utils/format'

const topic = (id: string, isOpen = true, createdInMinute = 'alt') => ({ id, title: id, isOpen, createdInMinute })
const item = (id: string, topicId: string, extra: object = {}) => ({
  id, topicId, kind: 'task' as const, text: id, assignee: null, due: null, done: false, doneInMinute: null, createdInMinute: 'alt', ...extra,
})

describe('buildAgenda', () => {
  it('übernimmt offene Aufgaben, aber keine alten Informationen', () => {
    const [result] = buildAgenda('neu', [topic('t')], [item('offen', 't'), item('info', 't', { kind: 'info' })])
    expect(result!.items.map(i => i.id)).toEqual(['offen'])
  })

  it('zeigt Erledigtes nur bis zum nächsten Abschluss', () => {
    const items = [item('zwischendurch', 't', { done: true }), item('früher', 't', { done: true, doneInMinute: 'alt' })]
    expect(buildAgenda('neu', [topic('t')], items)[0]!.items.map(i => i.id)).toEqual(['zwischendurch'])
  })

  it('lässt erledigte Themen ohne offene Punkte weg', () => {
    expect(buildAgenda('neu', [topic('zu', false)], [])).toEqual([])
    expect(buildAgenda('neu', [topic('zu', false)], [item('offen', 'zu')])).toHaveLength(1)
  })
})

describe('Schreibweisen', () => {
  it('formatiert Datum und Zeit', () => {
    expect(longDate('2027-01-12')).toBe('12. Januar 2027')
    expect(shortDate('2027-01-02')).toBe('02.01.2027')
    expect(timeRange('09:00', '10:30')).toBe('09:00 bis 10:30 Uhr')
  })
})

describe('Unterpunkte', () => {
  const topic = (id: string, parentId: string | null, isOpen: boolean) => ({ id, parentId, title: id, isOpen, createdInMinute: 'alt' })

  it('folgen ihrem Thema und halten es sichtbar', () => {
    const agenda = buildAgenda('neu', [topic('a1', 'a', true), topic('a', null, false), topic('b', null, true), topic('b1', 'b', false)], [])
    expect(agenda.map(t => t.id)).toEqual(['a', 'a1', 'b'])
  })
})
