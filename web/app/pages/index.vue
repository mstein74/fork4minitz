<script setup lang="ts">
const { data: series } = await useFetch('/api/series')
const { data: open, refresh: refreshOpen } = await useFetch('/api/tasks', { query: { status: 'open', size: 10 } })
const { data: finished, refresh: refreshFinished } = await useFetch('/api/tasks', { query: { status: 'done', size: 5 } })
const refreshTasks = () => Promise.all([refreshOpen(), refreshFinished()])
const { $csrfFetch } = useNuxtApp()
const project = ref('')
const name = ref('')

async function create() {
  const { id } = await $csrfFetch<{ id: string }>('/api/series', { method: 'POST', body: { project: project.value, name: name.value } })
  await navigateTo(`/series/${id}`)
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
    <aside>
      <div class="card">
        <h2>Meine Aufgaben</h2>
        <p v-if="!open?.total" class="muted">Keine offenen Aufgaben.</p>
        <TaskRow v-for="task in open?.tasks" :key="task.id" :task="task" @changed="refreshTasks" />
        <p><NuxtLink to="/aufgaben">Alle meine Aufgaben<template v-if="open && open.total > open.tasks.length"> ({{ open.total }} offen)</template></NuxtLink></p>
      </div>
      <div v-if="finished?.total" class="card">
        <h2>Zuletzt erledigt</h2>
        <TaskRow v-for="task in finished.tasks" :key="task.id" :task="task" @changed="refreshTasks" />
        <p><NuxtLink to="/aufgaben?status=done">Alle erledigten ({{ finished.total }})</NuxtLink></p>
      </div>
    </aside>
  </main>
</template>
