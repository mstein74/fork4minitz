<script setup lang="ts">
import type { ItemView, Person } from '#shared/minutes'

const props = defineProps<{ item: ItemView, members: Person[], editable: boolean }>()
const emit = defineEmits<{ save: [item: { text: string, assigneeId: string | null, due: string | null, done: boolean }], remove: [] }>()
const editing = ref(false)
const draft = reactive({ text: '', assigneeId: '', due: '' })

function edit() {
  Object.assign(draft, { text: props.item.text, assigneeId: props.item.assignee?.id ?? '', due: props.item.due ?? '' })
  editing.value = true
}

function save(done = props.item.done) {
  emit('save', editing.value
    ? { text: draft.text, assigneeId: draft.assigneeId || null, due: draft.due || null, done }
    : { text: props.item.text, assigneeId: props.item.assignee?.id ?? null, due: props.item.due, done })
  editing.value = false
}
</script>

<template>
  <div class="item">
    <input v-if="item.kind === 'task'" type="checkbox" :checked="item.done" :disabled="!editable" :aria-label="`Erledigt: ${item.text}`" @change="save(!item.done)">
    <span v-else />
    <form v-if="editing" class="stack" @submit.prevent="save()">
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
      <span class="actions"><button class="primary">Speichern</button><button type="button" @click="editing = false">Abbrechen</button></span>
    </form>
    <div v-else>
      <span class="text" :class="{ done: item.done }">{{ item.text }}</span><br>
      <span class="chip">{{ item.kind === 'task' ? 'Aufgabe' : 'Information' }}</span>
      <span v-if="item.isNew" class="chip accent">neu</span>
    </div>
    <div class="muted side">
      <template v-if="item.kind === 'task'">{{ item.assignee?.name ?? 'nicht zugewiesen' }}<br><template v-if="item.due">bis {{ shortDate(item.due) }}</template></template>
      <template v-if="editable && !editing">
        <br><button type="button" class="link" :aria-label="`Bearbeiten: ${item.text}`" @click="edit">Bearbeiten</button>
        <button v-if="item.isNew" type="button" class="link" :aria-label="`Löschen: ${item.text}`" @click="emit('remove')">Löschen</button>
      </template>
    </div>
  </div>
</template>
