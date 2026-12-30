import Sortable from 'sortablejs'

type Move = { id: string, from: string, to: string, index: number }

// solange gezogen wird, darf sich die Liste nicht unter dem Finger ändern
export const dragging = { active: false }

// Macht eine Liste ziehbar. Vue bleibt Herr über das DOM: die Verschiebung wird sofort
// zurückgenommen und erst durch die neuen Daten vom Server sichtbar.
export function useSortable(list: Ref<HTMLElement | undefined>, enabled: () => boolean, options: { group: string, handle: string }, onMove: (move: Move) => void) {
  let sortable: Sortable | undefined
  let next: ChildNode | null = null

  watch([list, enabled], ([element, active]) => {
    sortable?.destroy()
    sortable = undefined
    if (!element || !active) return
    sortable = Sortable.create(element, {
      ...options,
      animation: 150,
      // leere Listen sind sonst kaum zu treffen
      emptyInsertThreshold: 30,
      // gleiches Verhalten in allen Browsern und auf Touch-Geräten
      forceFallback: true,
      onStart: (event) => {
        dragging.active = true
        next = event.item.nextSibling
      },
      onEnd: ({ item, from, to, newIndex }) => {
        dragging.active = false
        from.insertBefore(item, next)
        if (newIndex === undefined) return
        onMove({ id: item.dataset.id!, from: from.dataset.id ?? '', to: to.dataset.id ?? '', index: newIndex })
      },
    })
  }, { flush: 'post', immediate: true })

  onBeforeUnmount(() => sortable?.destroy())
}
