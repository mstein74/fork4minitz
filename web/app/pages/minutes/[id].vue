<script setup lang="ts">
import type { Action } from '~~/server/services/actions'

const route = useRoute()
const { data, error, refresh } = await useFetch(`/api/minutes/${route.params.id}`)
if (error.value) throw createError({ statusCode: error.value.statusCode, statusMessage: 'Protokoll nicht gefunden', fatal: true })
const { $csrfFetch } = useNuxtApp()
const message = ref('')
const title = ref('')
const head = reactive({ note: '', startTime: '', endTime: '' })
watch(() => data.value?.view, (view) => {
  if (view) Object.assign(head, { note: view.note, startTime: view.startTime, endTime: view.endTime })
}, { immediate: true })

const editable = computed(() => Boolean(data.value?.canEdit && !data.value.finalized))

async function run(action: Action) {
  message.value = ''
  try {
    await $csrfFetch(`/api/minutes/${route.params.id}`, { method: 'POST', body: action })
    if (action.type === 'delete') return await navigateTo(`/series/${data.value!.series.id}`)
  }
  catch (e) {
    message.value = (e as { statusMessage?: string }).statusMessage ?? 'Speichern hat nicht geklappt.'
  }
  await refresh()
}

async function addTopic() {
  await run({ type: 'addTopic', title: title.value })
  title.value = ''
}

function confirmRun(question: string, action: Action) {
  if (confirm(question)) run(action)
}

const printPage = () => window.print()

const topicList = ref<HTMLElement>()
const topicIds = () => data.value!.view.topics.map(t => t.id)

function sortTopic(id: string, index: number) {
  const ids = topicIds().filter(other => other !== id)
  ids.splice(index, 0, id)
  if (ids.join() !== topicIds().join()) run({ type: 'sortTopics', topicIds: ids })
}
useSortable(topicList, () => editable.value, 'topics', ({ id, index }) => sortTopic(id, index))

const count = (items: { kind: string }[], kind: string) => items.filter(i => i.kind === kind).length
</script>

<template>
  <main v-if="data">
    <div class="row toolbar">
      <div>
        <p class="muted">{{ data.series.project }} · <NuxtLink :to="`/series/${data.series.id}`">{{ data.series.name }}</NuxtLink></p>
        <h1>Protokoll vom {{ longDate(data.view.date) }}</h1>
        <span class="chip" :class="{ accent: !data.finalized }">{{ data.finalized ? 'Abgeschlossen' : 'Entwurf' }}</span>
        <span class="muted"> {{ timeRange(data.view.startTime, data.view.endTime) }}</span>
      </div>
      <span class="actions noprint">
        <button type="button" @click="printPage">Druckansicht</button>
        <button v-if="editable" type="button" class="primary" @click="confirmRun('Protokoll abschließen?', { type: 'finalize' })">Protokoll abschließen</button>
        <button v-if="editable" type="button" @click="confirmRun('Entwurf mit allen neuen Einträgen löschen?', { type: 'delete' })">Entwurf löschen</button>
        <button v-if="data.canReopen" type="button" @click="run({ type: 'reopen' })">Wieder öffnen</button>
      </span>
    </div>
    <p v-if="message" role="alert" class="error">{{ message }}</p>
    <div class="columns inner">
      <div class="main">
        <nav v-if="data.view.topics.length" id="tagesordnung" class="card agenda" aria-labelledby="agenda-title">
          <h2 id="agenda-title">Tagesordnung</h2>
          <ol>
            <li v-for="topic in data.view.topics" :key="topic.id">
              <a :href="`#thema-${topic.id}`">{{ topic.title }}</a>
              <span class="muted">
                <template v-if="count(topic.items, 'info')"> · {{ count(topic.items, 'info') }} Info</template>
                <template v-if="count(topic.items, 'task')"> · {{ count(topic.items, 'task') }} Aufg.</template>
              </span>
            </li>
          </ol>
        </nav>
        <div v-if="data.view.seriesNote || editable" class="card stack" :class="{ noprint: !data.view.seriesNote }">
          <Explanation
            label="Erläuterung zur Serie" :value="data.view.seriesNote ?? ''" :editable="editable"
            @save="note => run({ type: 'setSeriesNote', note })"
          />
        </div>
        <form v-if="editable" class="card note stack" @submit.prevent="run({ type: 'setHead', ...head })">
          <label>Gesamtnotiz (nur dieses Protokoll) <textarea v-model="head.note" rows="2" /></label>
          <span class="actions">
            <label>Beginn <input v-model="head.startTime" type="time"></label>
            <label>Ende <input v-model="head.endTime" type="time"></label>
            <button>Speichern</button>
          </span>
        </form>
        <div v-else-if="data.view.note" class="card note"><strong>Gesamtnotiz</strong><p class="text">{{ data.view.note }}</p></div>
        <div ref="topicList" class="topics">
          <TopicCard
            v-for="(topic, i) in data.view.topics" :key="topic.id" :topic="topic" :number="i + 1" :topics="data.view.topics"
            :members="data.members" :editable="editable" @action="run" @shift="step => sortTopic(topic.id, i + step)"
          />
        </div>
        <form v-if="editable" class="card actions" @submit.prevent="addTopic">
          <label>Neues Thema <input v-model="title" required maxlength="200"></label>
          <button class="primary">+ Thema hinzufügen</button>
        </form>
      </div>
      <aside>
        <div class="card">
          <h2>Teilnehmende</h2>
          <div v-for="p in data.view.participants" :key="p.id" class="participant">
            <label class="check">
              <input type="checkbox" :checked="p.present" :disabled="!editable" @change="run({ type: 'setParticipant', userId: p.id, present: !p.present, keeper: p.keeper })">
              <span>{{ p.name }}<span v-if="p.keeper" class="muted"> (Protokollführung)</span></span>
            </label>
            <button v-if="editable" type="button" class="link noprint" :aria-label="`Protokollführung: ${p.name}`" @click="run({ type: 'setParticipant', userId: p.id, present: p.present, keeper: !p.keeper })">
              {{ p.keeper ? 'Führung abgeben' : 'führt Protokoll' }}
            </button>
          </div>
        </div>
        <div v-if="data.others.length" class="card noprint">
          <h2>Weitere Protokolle</h2>
          <p v-for="o in data.others" :key="o.id"><NuxtLink :to="`/minutes/${o.id}`">{{ longDate(o.date) }}</NuxtLink></p>
        </div>
      </aside>
    </div>
  </main>
</template>
