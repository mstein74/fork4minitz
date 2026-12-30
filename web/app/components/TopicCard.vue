<script setup lang="ts">
import type { Person, TopicView } from '#shared/minutes'
import type { Action } from '~~/server/services/actions'

const props = defineProps<{ topic: TopicView, number: number, members: Person[], editable: boolean }>()
const emit = defineEmits<{ action: [action: Action] }>()
const kind = ref<'info' | 'task' | null>(null)
const draft = reactive({ text: '', assigneeId: '', due: '' })

function add() {
  emit('action', { type: 'addItem', topicId: props.topic.id, kind: kind.value!, text: draft.text, assigneeId: draft.assigneeId || null, due: draft.due || null })
  Object.assign(draft, { text: '', assigneeId: '', due: '' })
  kind.value = null
}
</script>

<template>
  <section class="card topic" :aria-label="topic.title">
    <div class="row head">
      <h2>{{ number }}. {{ topic.title }} <span v-if="topic.isNew" class="chip accent">neu</span></h2>
      <span v-if="editable" class="actions">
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
    <ItemRow
      v-for="item in topic.items" :key="item.id" :item="item" :members="members" :editable="editable"
      @save="values => emit('action', { type: 'updateItem', itemId: item.id, ...values })"
      @remove="emit('action', { type: 'deleteItem', itemId: item.id })"
    />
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
      </div>
    </template>
  </section>
</template>
