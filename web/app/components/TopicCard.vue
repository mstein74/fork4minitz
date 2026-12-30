<script setup lang="ts">
import type { Person, TopicView } from '#shared/minutes'
import type { Action } from '~~/server/services/actions'

export type NumberedTopic = TopicView & { number: string, children: NumberedTopic[] }

const props = defineProps<{
  topic: NumberedTopic
  // Geschwister und alle Themen, für Reihenfolge und Auswahllisten
  siblings: NumberedTopic[]
  roots: NumberedTopic[]
  all: { id: string, title: string }[]
  members: Person[]
  editable: boolean
  filtered?: boolean
}>()
const emit = defineEmits<{ action: [action: Action] }>()
const run = useRun()
const isSub = computed(() => Boolean(props.topic.parentId))
const index = computed(() => props.siblings.findIndex(t => t.id === props.topic.id))
const list = ref<HTMLElement>()
const subList = ref<HTMLElement>()

const itemIds = (topicId: string) => props.roots.flatMap(t => [t, ...t.children]).find(t => t.id === topicId)?.items.map(i => i.id)

// Ziehen mit Maus oder Finger, auch in ein anderes Thema
useSortable(list, () => props.editable && !props.filtered, { group: 'items', handle: '.item-grip' }, ({ id, from, to, index }) => {
  const target = itemIds(to)
  if (!target) return
  const ids = target.filter(other => other !== id)
  ids.splice(index, 0, id)
  if (from === to && ids.join() === target.join()) return
  emit('action', { type: 'moveItem', itemId: id, topicId: to, itemIds: ids })
})

// Unterpunkte lassen sich auch unter ein anderes Thema ziehen
useSortable(subList, () => props.editable && !props.filtered, { group: 'subtopics', handle: '.sub-grip' }, ({ id, from, to, index }) => {
  const target = props.roots.find(t => t.id === to)
  if (!target) return
  const current = target.children.map(t => t.id)
  const ids = current.filter(other => other !== id)
  ids.splice(index, 0, id)
  if (from === to && ids.join() === current.join()) return
  emit('action', { type: 'moveTopic', topicId: id, parentId: to, topicIds: ids })
})

// Alternativen ohne Maus: Pfeile und Auswahllisten
function shiftItem(id: string, step: -1 | 1) {
  const ids = itemIds(props.topic.id)!
  const from = ids.indexOf(id)
  ids.splice(from, 1)
  ids.splice(from + step, 0, id)
  emit('action', { type: 'moveItem', itemId: id, topicId: props.topic.id, itemIds: ids })
}

function shift(step: -1 | 1) {
  const ids = props.siblings.map(t => t.id)
  ids.splice(index.value, 1)
  ids.splice(index.value + step, 0, props.topic.id)
  emit('action', { type: 'sortTopics', topicIds: ids })
}

function moveTo(id: string, topicId: string) {
  emit('action', { type: 'moveItem', itemId: id, topicId, itemIds: [...itemIds(topicId)!, id] })
}

function reparent(event: Event) {
  const select = event.target as HTMLSelectElement
  const parentId = select.value || null
  select.value = props.topic.parentId ?? ''
  const target = parentId ? props.roots.find(t => t.id === parentId)!.children : props.roots
  emit('action', { type: 'moveTopic', topicId: props.topic.id, parentId, topicIds: [...target.map(t => t.id), props.topic.id] })
}

const kind = ref<'info' | 'task' | null>(null)
const draft = reactive({ text: '', assigneeId: '', due: '' })
const subTitle = ref<string | null>(null)

function add() {
  emit('action', { type: 'addItem', topicId: props.topic.id, kind: kind.value!, text: draft.text, assigneeId: draft.assigneeId || null, due: draft.due || null })
  Object.assign(draft, { text: '', assigneeId: '', due: '' })
  kind.value = null
}

async function addSub() {
  const result = await run({ type: 'addTopic', title: subTitle.value!, parentId: props.topic.id })
  if (result === 'ok') subTitle.value = null
}
</script>

<template>
  <section :id="`thema-${topic.id}`" class="topic" :class="isSub ? 'subtopic' : 'card'" :data-id="topic.id" :aria-label="topic.title">
    <div class="row head">
      <component :is="isSub ? 'h3' : 'h2'">
        <span v-if="editable && !filtered" class="grip noprint" :class="isSub ? 'sub-grip' : 'topic-grip'" title="Thema ziehen" aria-hidden="true">⠿</span>
        {{ topic.number }} {{ topic.title }} <span v-if="topic.isNew" class="chip accent">neu</span>
      </component>
      <span v-if="editable" class="actions noprint">
        <IconButton icon="arrowUp" :disabled="index === 0 || filtered" :label="`Thema nach oben: ${topic.title}`" tip="Thema nach oben" @click="shift(-1)" />
        <IconButton icon="arrowDown" :disabled="index === siblings.length - 1 || filtered" :label="`Thema nach unten: ${topic.title}`" tip="Thema nach unten" @click="shift(1)" />
        <select v-if="!filtered && !topic.children.length && roots.length > (isSub ? 0 : 1)" class="role" :value="topic.parentId ?? ''" :aria-label="`Einordnen: ${topic.title}`" @change="reparent">
          <option value="">eigener TOP</option>
          <option v-for="r in roots.filter(r => r.id !== topic.id)" :key="r.id" :value="r.id">unter {{ r.number }} {{ r.title }}</option>
        </select>
        <label class="check"><input type="checkbox" :checked="!topic.isOpen" @change="emit('action', { type: 'updateTopic', topicId: topic.id, isOpen: !topic.isOpen })"> Thema erledigt</label>
        <IconButton v-if="!filtered && topic.isNew && !topic.children.length" icon="trash" label="Thema löschen" @click="emit('action', { type: 'deleteTopic', topicId: topic.id })" />
      </span>
      <span v-else-if="!topic.isOpen" class="chip">erledigt</span>
    </div>
    <div v-if="topic.tags?.length || editable" class="topic-tags">
      <TagList target="topic" :id="topic.id" :name="topic.title" :tags="topic.tags ?? []" :editable="editable" />
    </div>
    <div v-if="topic.note || editable" class="explanation" :class="{ noprint: !topic.note }">
      <Explanation
        label="Erläuterung zum Thema" :value="topic.note ?? ''" :editable="editable" :edit-key="topic.id"
        :save="(note, base) => run({ type: 'updateTopic', topicId: topic.id, note, base: { note: base } })"
      />
    </div>
    <TopicLinks :topic-id="topic.id" :links="topic.links ?? []" :editable="editable" />
    <div ref="list" class="items" :data-id="topic.id">
      <ItemRow
        v-for="(item, i) in topic.items" :key="item.id" :item="item" :members="members" :editable="editable"
        :topics="all" :topic-id="topic.id" :first="filtered || i === 0" :last="filtered || i === topic.items.length - 1"
        @remove="emit('action', { type: 'deleteItem', itemId: item.id })"
        @shift="step => shiftItem(item.id, step)"
        @move="topicId => moveTo(item.id, topicId)"
      />
    </div>
    <template v-if="editable">
      <form v-if="kind" class="stack add" @submit.prevent="add">
        <label>{{ kind === 'task' ? 'Neue Aufgabe' : 'Neue Information' }} <textarea v-model="draft.text" required rows="2" /></label>
        <template v-if="kind === 'task'">
          <label>Zuständig
            <select v-model="draft.assigneeId">
              <option value="">niemand</option>
              <option v-for="m in members" :key="m.id" :value="m.id">{{ m.name }}</option>
            </select>
          </label>
          <label>Fällig am <input v-model="draft.due" type="date"></label>
        </template>
        <span class="actions"><IconButton icon="check" label="Hinzufügen" type="submit" class="primary boxed" /><IconButton icon="close" label="Abbrechen" class="boxed" @click="kind = null" /></span>
      </form>
      <form v-else-if="subTitle !== null" class="actions add" @submit.prevent="addSub">
        <label>Neuer Unterpunkt <input v-model="subTitle" required maxlength="200"></label>
        <IconButton icon="check" label="Unterpunkt speichern" type="submit" class="primary boxed" />
        <IconButton icon="close" label="Abbrechen" class="boxed" @click="subTitle = null" />
      </form>
      <div v-else class="actions add">
        <IconButton icon="info" label="+ Information" tip="Information hinzufügen" class="boxed" @click="kind = 'info'" />
        <IconButton icon="task" label="+ Aufgabe" tip="Aufgabe hinzufügen" class="boxed" @click="kind = 'task'" />
        <IconButton icon="subtopic" label="+ Unterpunkt" tip="Unterpunkt hinzufügen" v-if="!isSub" class="boxed" @click="subTitle = ''" />
        <a v-if="!isSub" href="#tagesordnung" class="up">↑ Tagesordnung</a>
      </div>
    </template>
    <div v-if="!isSub && (topic.children.length || editable)" ref="subList" class="subtopics" :data-id="topic.id">
      <TopicCard
        v-for="child in topic.children" :key="child.id" :topic="child" :siblings="topic.children" :roots="roots" :all="all"
        :members="members" :editable="editable" :filtered="filtered" @action="action => emit('action', action)"
      />
    </div>
  </section>
</template>
