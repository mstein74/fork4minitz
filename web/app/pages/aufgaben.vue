<script setup lang="ts">
import type { TaskStatus } from '#shared/tasks'

// Suche, Filter und Seite stehen in der Adresse, damit „Zurück“ und Lesezeichen funktionieren
const route = useRoute()
const statuses: Record<TaskStatus, string> = { open: 'Offen', overdue: 'Überfällig', done: 'Erledigt', all: 'Alle' }
const status = computed(() => (String(route.query.status ?? '') in statuses ? route.query.status : 'open') as TaskStatus)
const page = computed(() => Math.max(1, Number(route.query.page) || 1))
const q = computed(() => String(route.query.q ?? ''))
const search = ref(q.value)

const { data, refresh } = await useFetch('/api/tasks', { query: { status, q, page } })

const go = (changes: { status?: TaskStatus, q?: string, page?: number }) => {
  const next = { status: status.value, q: q.value, page: 1, ...changes }
  return navigateTo({ query: { status: next.status, ...(next.q && { q: next.q }), ...(next.page > 1 && { page: next.page }) } })
}

let timer: ReturnType<typeof setTimeout> | undefined
watch(search, (value) => {
  clearTimeout(timer)
  timer = setTimeout(() => value.trim() !== q.value && go({ q: value.trim() }), 300)
})
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <main>
    <h1>Meine Aufgaben</h1>
    <div class="row taskfilter">
      <div class="actions" role="group" aria-label="Status">
        <button v-for="(label, value) in statuses" :key="value" type="button" :class="{ primary: status === value }" :aria-pressed="status === value" @click="go({ status: value })">{{ label }}</button>
      </div>
      <label>Suche <input v-model="search" type="search" maxlength="200" placeholder="Text, Serie, Projekt, Thema, Tag"></label>
    </div>
    <p class="muted" role="status">{{ data?.total ?? 0 }} {{ data?.total === 1 ? 'Aufgabe' : 'Aufgaben' }}</p>
    <div v-if="data?.tasks.length" class="card tasklist">
      <TaskRow v-for="task in data.tasks" :key="task.id" :task="task" @changed="refresh()" />
    </div>
    <nav v-if="data && data.pages > 1" class="pager" aria-label="Seiten">
      <button type="button" :disabled="data.page <= 1" @click="go({ page: data.page - 1 })">Zurück</button>
      <span>Seite {{ data.page }} von {{ data.pages }}</span>
      <button type="button" :disabled="data.page >= data.pages" @click="go({ page: data.page + 1 })">Weiter</button>
    </nav>
  </main>
</template>
