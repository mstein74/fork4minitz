<script setup lang="ts">
import type { Task } from '#shared/tasks'

const props = defineProps<{ task: Task }>()
const emit = defineEmits<{ changed: [] }>()
const { $csrfFetch } = useNuxtApp()
const toast = useToast()
const today = new Date().toISOString().slice(0, 10)
const overdue = computed(() => !props.task.done && props.task.due !== null && props.task.due < today)

async function toggle(event: Event) {
  const box = event.target as HTMLInputElement
  const done = box.checked
  try {
    await $csrfFetch(`/api/tasks/${props.task.id}/done`, { method: 'POST', body: { done } })
    toast.show(done ? 'Aufgabe erledigt. Du findest sie unter „Zuletzt erledigt“.' : 'Aufgabe ist wieder offen.', 'ok')
  }
  catch {
    box.checked = !done
    toast.show('Speichern hat nicht geklappt.')
  }
  emit('changed')
}
</script>

<template>
  <div class="task">
    <input type="checkbox" :checked="task.done" :aria-label="`Erledigt: ${task.text}`" :title="task.done ? 'Wieder öffnen' : 'Als erledigt markieren'" @change="toggle">
    <div>
      <NuxtLink v-if="task.minuteId" :to="`/minutes/${task.minuteId}#eintrag-${task.id}`" class="text" :class="{ done: task.done }" title="Im Protokoll ansehen">{{ task.text }}</NuxtLink>
      <span v-else class="text" :class="{ done: task.done }">{{ task.text }}</span>
      <br>
      <span class="muted" :class="{ error: overdue }">
        <template v-if="task.due">{{ overdue ? 'Überfällig seit' : 'Fällig am' }} {{ shortDate(task.due) }} · </template>{{ task.series }} · {{ task.topic }}
      </span>
      <span v-for="tag in task.tags" :key="tag" class="chip">#{{ tag }}</span>
    </div>
  </div>
</template>
