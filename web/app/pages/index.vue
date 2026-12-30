<script setup lang="ts">
const { data: series } = await useFetch('/api/series')
const { data: tasks, refresh } = await useFetch('/api/tasks')
const { $csrfFetch } = useNuxtApp()
const project = ref('')
const name = ref('')
const today = new Date().toISOString().slice(0, 10)

async function create() {
  const { id } = await $csrfFetch<{ id: string }>('/api/series', { method: 'POST', body: { project: project.value, name: name.value } })
  await navigateTo(`/series/${id}`)
}

async function done(id: string) {
  await $csrfFetch(`/api/tasks/${id}/done`, { method: 'POST', body: {} })
  await refresh()
}
</script>

<template>
  <main class="columns">
    <section class="main">
      <h1>Sitzungsserien</h1>
      <p v-if="!series?.length">Noch keine Serie. Lege unten die erste an.</p>
      <NuxtLink v-for="s in series" :key="s.id" :to="`/series/${s.id}`" class="card row">
        <span>
          <strong>{{ s.name }}</strong><br>
          <span class="muted">{{ s.project }}<template v-if="s.lastDate"> · letztes Protokoll {{ longDate(s.lastDate) }}</template></span>
        </span>
        <span v-if="s.lastDate" class="chip" :class="{ accent: s.draft }">{{ s.draft ? 'Entwurf offen' : 'Abgeschlossen' }}</span>
      </NuxtLink>
      <form class="card stack" @submit.prevent="create">
        <h2>Neue Serie</h2>
        <label>Projekt <input v-model="project" required maxlength="100"></label>
        <label>Name der Serie <input v-model="name" required maxlength="200"></label>
        <IconButton icon="plus" label="Serie anlegen" type="submit" class="primary boxed" />
      </form>
    </section>
    <aside class="card">
      <h2>Meine Aufgaben</h2>
      <p v-if="!tasks?.length" class="muted">Keine offenen Aufgaben.</p>
      <label v-for="t in tasks" :key="t.id" class="check">
        <input type="checkbox" @change="done(t.id)">
        <span>{{ t.text }}<br>
          <span class="muted" :class="{ error: t.due && t.due < today }">
            <template v-if="t.due">{{ t.due < today ? 'Überfällig seit' : 'Fällig am' }} {{ shortDate(t.due) }} · </template>{{ t.series }}
          </span>
        </span>
      </label>
    </aside>
  </main>
</template>
