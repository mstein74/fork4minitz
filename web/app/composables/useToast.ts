export type Toast = { id: number, text: string, kind: 'error' | 'ok' }

// Meldungen, die über der Seite liegen
export function useToast() {
  const toasts = useState<Toast[]>('toasts', () => [])
  const next = useState('toast-id', () => 0)

  function dismiss(id: number) {
    toasts.value = toasts.value.filter(t => t.id !== id)
  }

  function show(text: string, kind: Toast['kind'] = 'error') {
    const id = ++next.value
    toasts.value = [...toasts.value.filter(t => t.text !== text), { id, text, kind }]
    if (import.meta.client) setTimeout(dismiss, kind === 'ok' ? 5000 : 12_000, id)
  }

  const clear = () => toasts.value = []

  return { toasts, show, dismiss, clear }
}
