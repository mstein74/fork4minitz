<script setup lang="ts">
import type { ItemView, Person } from '#shared/minutes'

const props = defineProps<{
  item: ItemView
  members: Person[]
  editable: boolean
  topics: { id: string, title: string }[]
  topicId: string
  first: boolean
  last: boolean
}>()
const emit = defineEmits<{ remove: [], shift: [step: -1 | 1], move: [topicId: string] }>()
const run = useRun()
const route = useRoute()
const editor = useEditor(props.item.id, () => ({
  text: props.item.text,
  assigneeId: props.item.assignee?.id ?? '',
  due: props.item.due ?? '',
  topicId: props.topicId,
}))
const draft = editor.draft
const labels: Record<string, () => string> = {
  text: () => `Text: ${props.item.text}`,
  assigneeId: () => `Zuständig: ${props.item.assignee?.name ?? 'niemand'}`,
  due: () => `Fällig: ${props.item.due ? shortDate(props.item.due) : 'ohne Datum'}`,
  topicId: () => `Thema: ${props.topics.find(t => t.id === props.topicId)?.title}`,
}

const toggle = () => run({ type: 'updateItem', itemId: props.item.id, done: !props.item.done })

async function save() {
  let target: string | undefined
  const result = await editor.save(async ({ topicId, ...changes }, { topicId: _, ...base }) => {
    target = topicId
    if (!Object.keys(changes).length) return 'ok'
    // leere Auswahl heißt in der Datenbank „nichts“
    const clean = (fields: typeof changes) => ({
      text: fields.text,
      assigneeId: fields.assigneeId === undefined ? undefined : fields.assigneeId || null,
      due: fields.due === undefined ? undefined : fields.due || null,
    })
    return run({ type: 'updateItem', itemId: props.item.id, ...clean(changes), base: clean(base) })
  })
  if (result !== 'ok') return
  editor.close()
  if (target) emit('move', target)
}
</script>

<template>
  <div :id="`eintrag-${item.id}`" class="item" :class="{ target: route.hash === `#eintrag-${item.id}` }" :data-id="item.id">
    <span v-if="editable" class="grip item-grip noprint" title="Ziehen, auch in ein anderes Thema" aria-hidden="true">⠿</span>
    <span v-else />
    <input v-if="item.kind === 'task'" type="checkbox" :checked="item.done" :disabled="!editable" :aria-label="`Erledigt: ${item.text}`" @change="toggle">
    <span v-else />
    <form v-if="editor.editing.value && editable" class="stack" @submit.prevent="save">
      <label>Text <textarea v-model="draft.text" required rows="2" /></label>
      <template v-if="item.kind === 'task'">
        <label>Zuständig
          <select v-model="draft.assigneeId">
            <option value="">niemand</option>
            <option v-for="m in members" :key="m.id" :value="m.id">{{ m.name }}</option>
          </select>
        </label>
        <label>Fällig am <input v-model="draft.due" type="date"></label>
      </template>
      <label v-if="topics.length > 1">Thema
        <select v-model="draft.topicId">
          <option v-for="t in topics" :key="t.id" :value="t.id">{{ t.title }}</option>
        </select>
      </label>
      <p v-if="editor.outdated.value.length" class="remote" role="status">
        Inzwischen gespeichert:
        <span v-for="field in editor.outdated.value" :key="field" class="text">{{ labels[field]!() }}</span>
      </p>
      <span class="actions"><IconButton icon="check" label="Speichern" type="submit" class="primary boxed" /><IconButton icon="close" label="Abbrechen" class="boxed" @click="editor.close()" /></span>
    </form>
    <div v-else>
      <span class="text" :class="{ done: item.done }">{{ item.text }}</span><br>
      <span class="chip">{{ item.kind === 'task' ? 'Aufgabe' : 'Information' }}</span>
      <span v-if="item.isNew" class="chip accent">neu</span>
      <TagList target="item" :id="item.id" :name="item.text" :tags="item.tags ?? []" :editable="editable" />
    </div>
    <div class="muted side">
      <template v-if="item.kind === 'task'">{{ item.assignee?.name ?? 'nicht zugewiesen' }}<br><template v-if="item.due">bis {{ shortDate(item.due) }}</template></template>
      <span v-if="editable && !editor.editing.value" class="tools noprint">
        <IconButton icon="arrowUp" :disabled="first" :label="`Nach oben: ${item.text}`" tip="Nach oben" @click="emit('shift', -1)" />
        <IconButton icon="arrowDown" :disabled="last" :label="`Nach unten: ${item.text}`" tip="Nach unten" @click="emit('shift', 1)" />
        <IconButton icon="pencil" :label="`Bearbeiten: ${item.text}`" tip="Bearbeiten" @click="editor.open()" />
        <IconButton v-if="item.isNew" icon="trash" :label="`Löschen: ${item.text}`" tip="Löschen" @click="emit('remove')" />
      </span>
    </div>
  </div>
</template>
