export type Role = 'moderator' | 'invited' | 'informed'
export type Person = { id: string, name: string }

export type ItemView = {
  id: string
  kind: 'info' | 'task'
  text: string
  assignee: Person | null
  due: string | null
  done: boolean
  isNew: boolean
}
export type TopicView = { id: string, title: string, note?: string, isOpen: boolean, isNew: boolean, items: ItemView[] }
export type ParticipantView = Person & { present: boolean, keeper: boolean }
export type MinuteView = {
  id: string
  date: string
  startTime: string
  endTime: string
  note: string
  // fehlt in Protokollen, die vor Einführung der Erläuterung abgeschlossen wurden
  seriesNote?: string
  participants: ParticipantView[]
  // fehlt in Protokollen, die vor Einführung der Gäste abgeschlossen wurden
  guests?: string
  topics: TopicView[]
}

type TopicRow = { id: string, title: string, note?: string, isOpen: boolean, createdInMinute: string }
type ItemRow = {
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

  return topics.flatMap((topic) => {
    const own = visible.filter(item => item.topicId === topic.id)
    const isNew = topic.createdInMinute === minuteId
    if (!topic.isOpen && !isNew && own.length === 0) return []
    return [{
      id: topic.id,
      title: topic.title,
      note: topic.note ?? '',
      isOpen: topic.isOpen,
      isNew,
      items: own.map(({ id, kind, text, assignee, due, done, createdInMinute }) =>
        ({ id, kind, text, assignee, due, done, isNew: createdInMinute === minuteId })),
    }]
  })
}
