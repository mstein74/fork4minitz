<script setup lang="ts">
import type { Action } from '~~/server/services/actions'
import { isWebUrl, meetingForms, toolLinks } from '#shared/links'
import type { Role } from '#shared/minutes'
import type { NumberedTopic } from '~/components/TopicCard.vue'
import type { SaveResult } from '~/composables/useEditor'

const route = useRoute()
const { data, error } = await useFetch(`/api/minutes/${route.params.id}`)
if (error.value) throw createError({ statusCode: error.value.statusCode, statusMessage: 'Protokoll nicht gefunden', fatal: true })
const { $csrfFetch } = useNuxtApp()
const toast = useToast()
const title = ref('')
const seriesId = data.value!.series.id

// Neu laden, ohne die Seite bei einem Fehler zu leeren; nur die jüngste Antwort zählt
let loads = 0
async function reload() {
  if (dragging.active) return void setTimeout(reload, 300)
  const load = ++loads
  try {
    const fresh = await $fetch(`/api/minutes/${route.params.id}`)
    if (load === loads) data.value = fresh
  }
  catch (e) {
    // inzwischen gelöscht oder Zugriff entzogen
    if ((e as { statusCode?: number }).statusCode === 404) await navigateTo(`/series/${seriesId}`)
  }
}
const { others, connected } = useLive(`/api/minutes/${route.params.id}/events`, reload)

const head = useEditor(`head-${route.params.id}`, () => ({
  note: data.value!.view.note, startTime: data.value!.view.startTime, endTime: data.value!.view.endTime,
  meetingForm: data.value!.view.meetingForm ?? '', room: data.value!.view.room ?? '',
  videoUrl: data.value!.view.videoUrl ?? '', tools: data.value!.view.tools ?? '',
}))
head.open()
const guests = useEditor(`guests-${route.params.id}`, () => ({ guests: data.value!.view.guests ?? '' }))
guests.open()

const headLabels = { note: 'Gesamtnotiz', startTime: 'Beginn', endTime: 'Ende', meetingForm: 'Sitzungsform', room: 'Raum', videoUrl: 'Videokonferenzlink', tools: 'Whiteboards und Tools' }

const meeting = computed(() => {
  const { meetingForm, room, videoUrl, tools } = data.value!.view
  return {
    form: meetingForms[meetingForm as keyof typeof meetingForms], room,
    video: videoUrl && isWebUrl(videoUrl) ? videoUrl : '', tools: toolLinks(tools ?? '') ?? [],
  }
})

const editable = computed(() => Boolean(data.value?.canEdit && !data.value.finalized))
const moderating = computed(() => editable.value && Boolean(data.value?.canModerate))

async function run(action: Action): Promise<SaveResult> {
  toast.clear()
  let result: SaveResult = 'ok'
  try {
    await $csrfFetch(`/api/minutes/${route.params.id}`, { method: 'POST', body: action })
    if (action.type === 'delete') {
      await navigateTo(`/series/${seriesId}`)
      return result
    }
  }
  catch (e) {
    const { statusCode, statusMessage } = e as { statusCode?: number, statusMessage?: string }
    result = statusCode === 409 ? 'conflict' : 'error'
    toast.show(statusMessage ?? 'Speichern hat nicht geklappt.')
  }
  await reload()
  return result
}
provideRun(run)

async function saveHead() {
  const result = await head.save((changes, base) => run({ type: 'setHead', ...changes, base } as Action))
  if (result === 'ok') head.open()
}

// Die Rolle gilt für die ganze Serie, nicht nur für dieses Protokoll
async function setRole(userId: string, role: Role) {
  toast.clear()
  try {
    await $csrfFetch(`/api/series/${seriesId}/members`, { method: 'POST', body: { userId, role } })
  }
  catch (e) {
    toast.show((e as { statusMessage?: string }).statusMessage ?? 'Speichern hat nicht geklappt.')
  }
  await reload()
}
const roleOf = (userId: string) => data.value!.members.find(m => m.id === userId)?.role

const roleNames = { moderator: 'Moderation', invited: 'Eingeladen', informed: 'Informiert' }
const peopleSummary = computed(() => {
  const list = data.value!.view.participants
  const keepers = list.filter(p => p.keeper).map(p => p.name).join(', ')
  const guestCount = (data.value!.view.guests ?? '').split('\n').filter(g => g.trim()).length
  return [`${list.filter(p => p.present).length} von ${list.length} anwesend`, `Protokollführung: ${keepers || 'offen'}`, guestCount && `Gäste: ${guestCount}`]
    .filter(Boolean).join(' · ')
})

// Zugeklappte Inhalte fehlen sonst im Ausdruck
const people = ref<HTMLDetailsElement>()
let wasOpen = false
const openForPrint = () => { wasOpen = people.value!.open; people.value!.open = true }
const restoreAfterPrint = () => { people.value!.open = wasOpen }
onMounted(() => {
  addEventListener('beforeprint', openForPrint)
  addEventListener('afterprint', restoreAfterPrint)
})
onBeforeUnmount(() => {
  removeEventListener('beforeprint', openForPrint)
  removeEventListener('afterprint', restoreAfterPrint)
})

async function saveGuests() {
  const result = await guests.save((changes, base) => run({ type: 'setHead', ...changes, base }))
  if (result === 'ok') guests.open()
}

async function addTopic() {
  await run({ type: 'addTopic', title: title.value })
  title.value = ''
}

function confirmRun(question: string, action: Action) {
  if (confirm(question)) run(action)
}

const printPage = () => window.print()

// Cookie statt localStorage: so steht die Ansicht schon beim ersten Rendern fest
const sidebar = useCookie<'on' | 'off'>('sidebar', { default: () => 'on', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })

provide('linkRules', computed(() => data.value?.linkRules ?? null))

// Tags: Vorschläge und Filter
const tagFilter = ref('')
const usedTags = computed(() => [...new Set(data.value!.view.topics.flatMap(t => [t, ...t.items]).flatMap(x => x.tags ?? []))]
  .sort((a, b) => a.localeCompare(b, 'de')))
provideTags(usedTags)
watch(usedTags, tags => tagFilter.value && !tags.includes(tagFilter.value) && (tagFilter.value = ''))

const topicList = ref<HTMLElement>()

// Themen der obersten Ebene mit ihren Unterpunkten, nummeriert als 1. und 1.1
const numbered = computed<NumberedTopic[]>(() => {
  const topics = data.value!.view.topics
  return topics.filter(t => !t.parentId).map((topic, i) => ({
    ...topic,
    number: `${i + 1}.`,
    children: topics.filter(t => t.parentId === topic.id).map((child, j) => ({ ...child, number: `${i + 1}.${j + 1}`, children: [] })),
  }))
})
// Mit Filter: Themen mit dem Tag samt Inhalt, sonst nur die passenden Einträge. Nummern bleiben.
const tree = computed<NumberedTopic[]>(() => {
  const tag = tagFilter.value
  if (!tag) return numbered.value
  const keep = (topic: NumberedTopic): NumberedTopic[] => {
    if (topic.tags?.includes(tag)) return [topic]
    const items = topic.items.filter(i => i.tags?.includes(tag))
    const children = topic.children.flatMap(keep)
    return items.length || children.length ? [{ ...topic, items, children }] : []
  }
  return numbered.value.flatMap(keep)
})
const all = computed(() => numbered.value.flatMap(t => [t, ...t.children]).map(t => ({ id: t.id, title: `${t.number} ${t.title}` })))

useSortable(topicList, () => editable.value && !tagFilter.value, { group: 'topics', handle: '.topic-grip' }, ({ id, index }) => {
  const current = tree.value.map(t => t.id)
  const ids = current.filter(other => other !== id)
  ids.splice(index, 0, id)
  if (ids.join() !== current.join()) run({ type: 'sortTopics', topicIds: ids })
})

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
        <IconButton
          v-if="data.others.length" class="boxed" :icon="sidebar === 'on' ? 'chevronsRight' : 'chevronsLeft'"
          :label="sidebar === 'on' ? 'Seitenleiste ausblenden' : 'Seitenleiste einblenden'" @click="sidebar = sidebar === 'on' ? 'off' : 'on'"
        />
        <IconButton icon="printer" label="Druckansicht" class="boxed" @click="printPage" />
        <IconButton icon="lock" label="Protokoll abschließen" v-if="moderating" class="primary boxed" @click="confirmRun('Protokoll abschließen?', { type: 'finalize' })" />
        <IconButton icon="trash" label="Entwurf löschen" v-if="moderating" class="boxed" @click="confirmRun('Entwurf mit allen neuen Einträgen löschen?', { type: 'delete' })" />
        <IconButton icon="unlock" label="Wieder öffnen" v-if="data.canReopen" class="boxed" @click="run({ type: 'reopen' })" />
      </span>
    </div>
    <p v-if="meeting.form || meeting.room || meeting.video || meeting.tools.length" class="meeting">
      <strong v-if="meeting.form">{{ meeting.form }}</strong>
      <span v-if="meeting.room">Raum: {{ meeting.room }}</span>
      <a v-if="meeting.video" :href="meeting.video" target="_blank" rel="noopener noreferrer">Videokonferenz beitreten</a>
      <a v-for="(tool, i) in meeting.tools" :key="i" :href="tool.url" target="_blank" rel="noopener noreferrer">{{ tool.label }}</a>
    </p>
    <p v-if="!connected" role="status" class="error noprint">Keine Live-Verbindung. Falls der Hinweis bleibt, bitte die Seite neu laden.</p>
    <p v-if="others.length" class="present noprint" role="status">Auch hier: <span v-for="name in others" :key="name" class="chip">{{ name }}</span></p>
    <div class="columns inner">
      <div class="main">
        <details ref="people" class="card people">
          <summary><h2>Teilnehmende</h2> <span class="muted">{{ peopleSummary }}</span></summary>
          <p v-if="moderating" class="muted noprint">Alle Mitglieder der Serie außer „Informiert“. Die Rolle gilt für die ganze Serie; bearbeiten dürfen die Moderation und die Protokollführung des Termins. <NuxtLink :to="`/series/${data.series.id}`">Mitglieder verwalten</NuxtLink></p>
          <div class="scroll">
            <table>
              <thead>
                <tr><th scope="col">Name</th><th scope="col">Anwesend</th><th scope="col">Protokollführung</th><th v-if="!data.finalized" scope="col" class="noprint">Rolle</th></tr>
              </thead>
              <tbody>
                <tr v-for="p in data.view.participants" :key="p.id">
                  <th scope="row">{{ p.name }}</th>
                  <td><input type="checkbox" :aria-label="p.name" :checked="p.present" :disabled="!editable" @change="run({ type: 'setParticipant', userId: p.id, present: !p.present })"></td>
                  <td><input type="checkbox" :aria-label="`Protokollführung: ${p.name}`" :checked="p.keeper" :disabled="!moderating" @change="run({ type: 'setParticipant', userId: p.id, keeper: !p.keeper })"></td>
                  <td v-if="!data.finalized" class="noprint">
                    <RoleSelect v-if="moderating && roleOf(p.id)" :name="p.name" :role="roleOf(p.id)!" @change="role => setRole(p.id, role)" />
                    <span v-else-if="roleOf(p.id)">{{ roleNames[roleOf(p.id)!] }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <form v-if="editable" class="stack guests" @submit.prevent="saveGuests">
            <label>Gäste (ein Name je Zeile) <textarea v-model="guests.draft.value.guests" rows="2" maxlength="2000" /></label>
            <p v-if="guests.outdated.value.length" class="remote" role="status">Inzwischen gespeichert: <span class="text">{{ data.view.guests || '(leer)' }}</span></p>
            <span class="actions noprint"><IconButton icon="check" label="Gäste speichern" type="submit" class="boxed" /></span>
          </form>
          <div v-else-if="data.view.guests" class="guests"><strong>Gäste</strong><p class="text">{{ data.view.guests }}</p></div>
        </details>
        <nav v-if="data.view.topics.length" id="tagesordnung" class="card agenda" aria-labelledby="agenda-title">
          <h2 id="agenda-title">Tagesordnung</h2>
          <ol>
            <li v-for="topic in tree" :key="topic.id">
              <span class="number">{{ topic.number }}</span> <a :href="`#thema-${topic.id}`">{{ topic.title }}</a>
              <span class="muted">
                <template v-if="count(topic.items, 'info')"> · {{ count(topic.items, 'info') }} Info</template>
                <template v-if="count(topic.items, 'task')"> · {{ count(topic.items, 'task') }} Aufg.</template>
              </span>
              <ol v-if="topic.children.length">
                <li v-for="child in topic.children" :key="child.id">
                  <span class="number">{{ child.number }}</span> <a :href="`#thema-${child.id}`">{{ child.title }}</a>
                  <span class="muted">
                    <template v-if="count(child.items, 'info')"> · {{ count(child.items, 'info') }} Info</template>
                    <template v-if="count(child.items, 'task')"> · {{ count(child.items, 'task') }} Aufg.</template>
                  </span>
                </li>
              </ol>
            </li>
          </ol>
        </nav>
        <div v-if="data.view.seriesNote || moderating" class="card stack" :class="{ noprint: !data.view.seriesNote }">
          <Explanation
            label="Erläuterung zur Serie" :value="data.view.seriesNote ?? ''" :editable="moderating" :edit-key="`series-${data.series.id}`"
            :save="(note, base) => run({ type: 'setSeriesNote', note, base })"
          />
        </div>
        <form v-if="editable" class="card note stack" @submit.prevent="saveHead">
          <label>Gesamtnotiz (nur dieses Protokoll) <textarea v-model="head.draft.value.note" rows="2" maxlength="5000" /></label>
          <p v-if="head.outdated.value.length" class="remote" role="status">
            Inzwischen gespeichert:
            <span v-for="field in head.outdated.value" :key="field" class="text">{{ headLabels[field as keyof typeof headLabels] }}: {{ data.view[field as keyof typeof headLabels] || '(leer)' }}</span>
          </p>
          <span class="actions">
            <label>Beginn <input v-model="head.draft.value.startTime" type="time"></label>
            <label>Ende <input v-model="head.draft.value.endTime" type="time"></label>
            <label>Sitzungsform
              <select v-model="head.draft.value.meetingForm">
                <option value="">keine Angabe</option>
                <option v-for="(label, value) in meetingForms" :key="value" :value="value">{{ label }}</option>
              </select>
            </label>
            <label>Raum <input v-model="head.draft.value.room" maxlength="100"></label>
          </span>
          <label>Videokonferenzlink <input v-model="head.draft.value.videoUrl" type="url" maxlength="2000" placeholder="https://…"></label>
          <label>Whiteboards und Tools (je Zeile eine Adresse, davor optional ein Name) <textarea v-model="head.draft.value.tools" rows="2" maxlength="4000" placeholder="Whiteboard https://…" /></label>
          <span class="actions"><IconButton icon="check" label="Speichern" type="submit" class="boxed" /></span>
        </form>
        <div v-else-if="data.view.note" class="card note"><strong>Gesamtnotiz</strong><p class="text">{{ data.view.note }}</p></div>
        <div v-if="usedTags.length" class="tagfilter noprint" role="group" aria-label="Nach Tag filtern">
          <span class="muted">Filtern:</span>
          <button v-for="tag in usedTags" :key="tag" type="button" class="chip" :class="{ accent: tagFilter === tag }" :aria-pressed="tagFilter === tag" @click="tagFilter = tagFilter === tag ? '' : tag">#{{ tag }}</button>
          <span v-if="tagFilter" class="muted">Umsortieren ist während des Filterns aus.</span>
        </div>
        <div ref="topicList" class="topics">
          <TopicCard
            v-for="topic in tree" :key="topic.id" :topic="topic" :siblings="tree" :roots="tree" :all="all"
            :members="data.members" :editable="editable" :filtered="Boolean(tagFilter)" @action="run"
          />
        </div>
        <form v-if="editable" class="card actions" @submit.prevent="addTopic">
          <label>Neues Thema <input v-model="title" required maxlength="200"></label>
          <IconButton icon="plus" label="+ Thema hinzufügen" tip="Thema hinzufügen" type="submit" class="primary boxed" />
        </form>
      </div>
      <aside v-if="data.others.length && sidebar === 'on'" class="noprint">
        <div class="card">
          <h2>Weitere Protokolle</h2>
          <p v-for="o in data.others" :key="o.id"><NuxtLink :to="`/minutes/${o.id}`">{{ longDate(o.date) }}</NuxtLink></p>
        </div>
      </aside>
    </div>
  </main>
</template>
