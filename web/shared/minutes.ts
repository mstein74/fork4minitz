export type Role = 'moderator' | 'invited' | 'informed'
export type Person = { id: string, name: string }

export type ItemView = {
  // fehlt in früher abgeschlossenen Protokollen
  tags?: string[]
  id: string
  kind: 'info' | 'task'
  text: string
  assignee: Person | null
  due: string | null
  done: boolean
  isNew: boolean
}
export type TopicLink = { id: string, label: string, target: string }
// parentId und links fehlen in Protokollen, die früher abgeschlossen wurden
export type TopicView = { id: string, parentId?: string | null, links?: TopicLink[], tags?: string[], title: string, note?: string, isOpen: boolean, isNew: boolean, items: ItemView[] }
export type ParticipantView = Person & { present: boolean, keeper: boolean }
export type MinuteView = {
  id: string
  date: string
  startTime: string
  endTime: string
  note: string
  // fehlen in Protokollen, die vor Einführung der Sitzungsangaben abgeschlossen wurden
  meetingForm?: string
  room?: string
  videoUrl?: string
  tools?: string
  // fehlt in Protokollen, die vor Einführung der Erläuterung abgeschlossen wurden
  seriesNote?: string
  participants: ParticipantView[]
  // fehlt in Protokollen, die vor Einführung der Gäste abgeschlossen wurden
  guests?: string
  topics: TopicView[]
}

type TopicRow = { id: string, parentId?: string | null, links?: TopicLink[], tags?: string[], title: string, note?: string, isOpen: boolean, createdInMinute: string }
type ItemRow = {
  tags?: string[]
  id: string
  topicId: string
  kind: 'info' | 'task'
  text: string
  assignee: Person | null
  due: string | null
  done: boolean
  doneInMinute: string | null
  createdInMinute: string
}

// Was steht in einem Entwurf? Neue Einträge, offene Aufgaben und seit der letzten Sitzung Erledigtes.
// Themen bleiben, solange sie offen sind, offene Aufgaben haben oder in dieser Sitzung etwas passiert ist.
export function buildAgenda(minuteId: string, topics: TopicRow[], items: ItemRow[]): TopicView[] {
  const visible = items.filter(item => item.createdInMinute === minuteId
    || (item.kind === 'task' && (!item.done || item.doneInMinute === null || item.doneInMinute === minuteId)))

  const view = (topic: TopicRow, keep: boolean): TopicView[] => {
    const own = visible.filter(item => item.topicId === topic.id)
    const isNew = topic.createdInMinute === minuteId
    if (!keep && !topic.isOpen && !isNew && own.length === 0) return []
    return [{
      id: topic.id,
      parentId: topic.parentId ?? null,
      links: topic.links ?? [],
      tags: topic.tags ?? [],
      title: topic.title,
      note: topic.note ?? '',
      isOpen: topic.isOpen,
      isNew,
      items: own.map(({ id, kind, text, tags, assignee, due, done, createdInMinute }) =>
        ({ id, kind, text, tags: tags ?? [], assignee, due, done, isNew: createdInMinute === minuteId })),
    }]
  }

  // Reihenfolge: jedes Thema, gefolgt von seinen Unterpunkten. Ein sichtbarer Unterpunkt hält
  // sein Thema sichtbar.
  return topics.filter(topic => !topic.parentId).flatMap((topic) => {
    const children = topics.filter(child => child.parentId === topic.id).flatMap(child => view(child, false))
    return [...view(topic, children.length > 0), ...children]
  })
}
