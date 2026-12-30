<script setup lang="ts">
import type { Person, TopicView } from '#shared/minutes'
import type { Action } from '~~/server/services/actions'

const props = defineProps<{ topic: TopicView, number: number, topics: TopicView[], members: Person[], editable: boolean }>()
const emit = defineEmits<{ action: [action: Action], shift: [step: -1 | 1] }>()
const list = ref<HTMLElement>()

const itemIds = (topic: TopicView) => topic.items.map(i => i.id)

// Ziehen mit Maus oder Finger, auch in ein anderes Thema
useSortable(list, () => props.editable, 'items', ({ id, from, to, index }) => {
  const target = props.topics.find(t => t.id === to)
  if (!target) return
  const ids = itemIds(target).filter(other => other !== id)
  ids.splice(index, 0, id)
  if (from === to && ids.join() === itemIds(target).join()) return
  emit('action', { type: 'moveItem', itemId: id, topicId: to, itemIds: ids })
})

// Alternative ohne Maus: Pfeile und „Thema“ im Bearbeiten-Formular
function shiftItem(id: string, step: -1 | 1) {
  const ids = itemIds(props.topic)
  const from = ids.indexOf(id)
  ids.splice(from, 1)
  ids.splice(from + step, 0, id)
  emit('action', { type: 'moveItem', itemId: id, topicId: props.topic.id, itemIds: ids })
}

function moveTo(id: string, topicId: string) {
  const target = props.topics.find(t => t.id === topicId)!
  emit('action', { type: 'moveItem', itemId: id, topicId, itemIds: [...itemIds(target), id] })
}
const kind = ref<'info' | 'task' | null>(null)
const draft = reactive({ text: '', assigneeId: '', due: '' })

function add() {
  emit('action', { type: 'addItem', topicId: props.topic.id, kind: kind.value!, text: draft.text, assigneeId: draft.assigneeId || null, due: draft.due || null })
  Object.assign(draft, { text: '', assigneeId: '', due: '' })
  kind.value = null
}
</script>

<template>
  <section :id="`thema-${topic.id}`" class="card topic" :data-id="topic.id" :aria-label="topic.title">
    <div class="row head">
      <h2>
        <span v-if="editable" class="grip topic-grip noprint" title="Thema ziehen" aria-hidden="true">⠿</span>
        {{ number }}. {{ topic.title }} <span v-if="topic.isNew" class="chip accent">neu</span>
      </h2>
      <span v-if="editable" class="actions noprint">
        <button type="button" class="icon" :disabled="number === 1" :aria-label="`Thema nach oben: ${topic.title}`" @click="emit('shift', -1)">↑</button>
        <button type="button" class="icon" :disabled="number === topics.length" :aria-label="`Thema nach unten: ${topic.title}`" @click="emit('shift', 1)">↓</button>
        <label class="check"><input type="checkbox" :checked="!topic.isOpen" @change="emit('action', { type: 'updateTopic', topicId: topic.id, title: topic.title, isOpen: !topic.isOpen })"> Thema erledigt</label>
        <button v-if="topic.isNew" type="button" class="link" @click="emit('action', { type: 'deleteTopic', topicId: topic.id })">Thema löschen</button>
      </span>
      <span v-else-if="!topic.isOpen" class="chip">erledigt</span>
    </div>
    <div v-if="topic.note || editable" class="explanation" :class="{ noprint: !topic.note }">
      <Explanation
        label="Erläuterung zum Thema" :value="topic.note ?? ''" :editable="editable"
        @save="note => emit('action', { type: 'updateTopic', topicId: topic.id, title: topic.title, isOpen: topic.isOpen, note })"
      />
    </div>
    <div ref="list" class="items" :data-id="topic.id">
      <ItemRow
        v-for="(item, i) in topic.items" :key="item.id" :item="item" :members="members" :editable="editable"
        :topics="topics" :topic-id="topic.id" :first="i === 0" :last="i === topic.items.length - 1"
        @save="values => emit('action', { type: 'updateItem', itemId: item.id, ...values })"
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
        <span class="actions"><button class="primary">Hinzufügen</button><button type="button" @click="kind = null">Abbrechen</button></span>
      </form>
      <div v-else class="actions add">
        <button type="button" @click="kind = 'info'">+ Information</button>
        <button type="button" @click="kind = 'task'">+ Aufgabe</button>
        <a href="#tagesordnung" class="up">↑ Tagesordnung</a>
      </div>
    </template>
  </section>
</template>
