export type SaveResult = 'ok' | 'conflict' | 'error'
type Fields = Record<string, string>

// Ein Formular, das gleichzeitige Änderungen verträgt: Unberührte Felder folgen dem Stand
// auf dem Server, begonnene Eingaben bleiben stehen. `base` ist der Stand, auf dem die
// Eingabe aufbaut; damit erkennt der Server, ob inzwischen jemand anderes gespeichert hat.
export function useEditor<T extends Fields>(key: string, current: () => T) {
  // über useState bleibt die Eingabe auch erhalten, wenn jemand den Eintrag verschiebt
  const state = useState(`edit-${key}`, () => ({ editing: false, conflict: false, draft: {} as Fields, base: {} as Fields }))
  const draft = computed(() => state.value.draft as T)
  const fields = () => Object.keys(current())

  function open() {
    state.value = { editing: true, conflict: false, draft: { ...current() }, base: { ...current() } }
  }

  function close() {
    state.value.editing = false
  }

  watch(current, (now) => {
    const { editing, draft, base } = state.value
    if (!editing) return
    for (const field of fields()) {
      if (draft[field] === base[field]) draft[field] = base[field] = now[field]!
    }
  }, { immediate: true })

  // Felder, deren Stand sich während der Eingabe geändert hat
  const outdated = computed(() => !state.value.editing ? [] : fields().filter((field) => {
    const now = current()[field]!
    return state.value.draft[field] !== now && (state.value.conflict || state.value.base[field] !== now)
  }))

  async function save(send: (changes: Partial<T>, base: Partial<T>) => Promise<SaveResult>): Promise<SaveResult> {
    const { draft, base } = state.value
    const changed = fields().filter(field => draft[field] !== base[field])
    if (!changed.length) return 'ok'
    const pick = (from: Fields) => Object.fromEntries(changed.map(f => [f, from[f]])) as Partial<T>
    const result = await send(pick(draft), pick(base))
    if (result === 'conflict') {
      // Der fremde Stand wird angezeigt; erneutes Speichern überschreibt ihn bewusst
      for (const field of changed) base[field] = current()[field]!
      state.value.conflict = true
    }
    return result
  }

  return { editing: computed(() => state.value.editing), draft, outdated, open, close, save }
}
