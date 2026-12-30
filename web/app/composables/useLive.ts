type Presence = { userId: string, name: string, seen: number }

// Hält die Verbindung zum Ereigniskanal und führt die Liste der Mitlesenden
export function useLive(url: string, onChange: () => void) {
  const present = ref(new Map<string, Presence>())
  const myId = ref('')
  const connected = ref(true)
  let source: EventSource | undefined
  let cleanup: ReturnType<typeof setInterval> | undefined

  onMounted(() => {
    source = new EventSource(url)
    source.onopen = () => {
      connected.value = true
      // zwischen Seitenaufbau und Verbindung oder während einer Unterbrechung Geändertes holen
      onChange()
    }
    source.onerror = () => connected.value = false
    source.onmessage = ({ data }) => {
      const message = JSON.parse(data)
      if (message.kind === 'changed') onChange()
      else if (message.kind === 'hello') myId.value = message.userId
      else if (message.kind === 'gone') present.value.delete(message.conn)
      else if (message.kind !== 'ping') present.value.set(message.conn, { userId: message.userId, name: message.name, seen: Date.now() })
    }
    cleanup = setInterval(() => {
      for (const [conn, person] of present.value) {
        if (Date.now() - person.seen > 40_000) present.value.delete(conn)
      }
    }, 5000)
  })

  onBeforeUnmount(() => {
    source?.close()
    clearInterval(cleanup)
  })

  const others = computed(() => {
    const names = new Map([...present.value.values()].filter(p => p.userId !== myId.value).map(p => [p.userId, p.name]))
    return [...names.values()].sort((a, b) => a.localeCompare(b, 'de'))
  })

  return { others, connected }
}
