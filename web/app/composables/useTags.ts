const key = Symbol('tags') as InjectionKey<Ref<string[]>>

// Die im Protokoll verwendeten Tags, als Vorschläge und für den Filter
export const provideTags = (tags: Ref<string[]>) => provide(key, tags)
export const useTags = () => inject(key)!
