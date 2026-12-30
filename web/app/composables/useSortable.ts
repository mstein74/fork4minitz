import Sortable from 'sortablejs'

type Move = { id: string, from: string, to: string, index: number }

// Macht eine Liste ziehbar. Vue bleibt Herr über das DOM: die Verschiebung wird sofort
// zurückgenommen und erst durch die neuen Daten vom Server sichtbar.
export function useSortable(list: Ref<HTMLElement | undefined>, enabled: () => boolean, group: 'topics' | 'items', onMove: (move: Move) => void) {
  let sortable: Sortable | undefined
  let next: ChildNode | null = null

  watch([list, enabled], ([element, active]) => {
    sortable?.destroy()
    sortable = undefined
    if (!element || !active) return
    sortable = Sortable.create(element, {
      group,
      handle: group === 'topics' ? '.topic-grip' : '.item-grip',
      animation: 150,
      // gleiches Verhalten in allen Browsern und auf Touch-Geräten
      forceFallback: true,
      onStart: event => next = event.item.nextSibling,
      onEnd: ({ item, from, to, newIndex }) => {
        from.insertBefore(item, next)
        if (newIndex === undefined) return
        onMove({ id: item.dataset.id!, from: from.dataset.id ?? '', to: to.dataset.id ?? '', index: newIndex })
      },
    })
  }, { flush: 'post', immediate: true })

  onBeforeUnmount(() => sortable?.destroy())
}
