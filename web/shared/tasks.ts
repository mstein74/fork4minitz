export type TaskStatus = 'open' | 'overdue' | 'done' | 'all'
export type Task = {
  id: string
  text: string
  due: string | null
  done: boolean
  doneAt: string | null
  tags: string[]
  series: string
  project: string
  topic: string
  // Protokoll, in dem sich die Aufgabe ansehen lässt
  minuteId: string | null
}
export type TaskPage = { tasks: Task[], total: number, page: number, pages: number }
