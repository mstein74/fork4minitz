<script setup lang="ts">
import { forbiddenDrives } from '#shared/links'

const me = useState<{ admin?: boolean } | null>('me')
if (!me.value?.admin) throw createError({ statusCode: 404, statusMessage: 'Nicht gefunden', fatal: true })

const { data: types, refresh } = await useFetch('/api/types')
const { $csrfFetch } = useNuxtApp()
const editId = ref<string | null>(null)
const form = reactive({ name: '', drives: '', extensions: '' })
const message = ref('')

function edit(type?: NonNullable<typeof types.value>[number]) {
  editId.value = type?.id ?? null
  Object.assign(form, {
    name: type?.name ?? '',
    drives: type?.drives.map(d => `${d.letter} ${d.label}`.trim()).join('\n') ?? '',
    extensions: type?.extensions.join(', ') ?? '',
  })
  message.value = ''
}

async function remove(type: NonNullable<typeof types.value>[number]) {
  if (!confirm(`Serientyp „${type.name}“ löschen? Serien mit diesem Typ lassen danach keine neuen Laufwerkslinks zu. Vorhandene Links bleiben.`)) return
  message.value = ''
  try {
    await $csrfFetch(`/api/types/${type.id}`, { method: 'DELETE' })
    if (editId.value === type.id) edit()
  }
  catch (e) {
    message.value = (e as { statusMessage?: string }).statusMessage ?? 'Löschen hat nicht geklappt.'
  }
  await refresh()
}

async function save() {
  message.value = ''
  const drives = form.drives.split('\n').map(line => line.trim()).filter(Boolean).map((line) => {
    const [, letter, label] = /^([a-z]):?\s*[=-]?\s*(.*)$/i.exec(line) ?? []
    return { letter: letter?.toUpperCase() ?? line, label: label ?? '' }
  })
  const bad = drives.find(d => !/^[A-Z]$/.test(d.letter) || forbiddenDrives.includes(d.letter))
  if (bad) return void (message.value = `„${bad.letter}“ geht nicht: eine Zeile je Laufwerk, z. B. „F Fileserver“. C und Z sind gesperrt.`)
  const extensions = [...new Set(form.extensions.toLowerCase().split(/[\s,;]+/).map(e => e.replace(/^\*?\./, '')).filter(Boolean))]
  try {
    await $csrfFetch(editId.value ? `/api/types/${editId.value}` : '/api/types', {
      method: editId.value ? 'PUT' : 'POST', body: { name: form.name, drives, extensions },
    })
    edit()
    await refresh()
  }
  catch (e) {
    message.value = (e as { statusMessage?: string }).statusMessage ?? 'Speichern hat nicht geklappt.'
  }
}
</script>

<template>
  <main>
    <h1>Administration</h1>
    <h2>Serientypen</h2>
    <p>Ein Serientyp legt fest, auf welche Laufwerke und Dateitypen Protokolle verlinken dürfen. Die Moderation wählt den Typ auf der Seite ihrer Serie.</p>
    <div v-for="type in types" :key="type.id" class="card row">
      <span>
        <strong>{{ type.name }}</strong><br>
        <span class="muted">
          Laufwerke: {{ type.drives.map(d => `${d.letter}: ${d.label}`.trim()).join(', ') || 'keine' }} ·
          Dateitypen: {{ type.extensions.join(', ') || 'alle' }}
        </span>
      </span>
      <span class="actions">
        <button type="button" :aria-label="`Bearbeiten: ${type.name}`" @click="edit(type)">Bearbeiten</button>
        <button type="button" :aria-label="`Löschen: ${type.name}`" @click="remove(type)">Löschen</button>
      </span>
    </div>
    <form class="card stack" @submit.prevent="save">
      <h2>{{ editId ? 'Serientyp ändern' : 'Neuer Serientyp' }}</h2>
      <label>Name <input v-model="form.name" required maxlength="100"></label>
      <label>Laufwerke (eine Zeile je Laufwerk) <textarea v-model="form.drives" rows="4" placeholder="F Fileserver&#10;G Gruppenlaufwerk&#10;X Austausch" /></label>
      <label>Erlaubte Dateitypen (leer = alle) <input v-model="form.extensions" placeholder="pdf, docx, xlsx, pptx"></label>
      <p v-if="message" role="alert" class="error">{{ message }}</p>
      <span class="actions">
        <button class="primary">Speichern</button>
        <button v-if="editId" type="button" @click="edit()">Abbrechen</button>
      </span>
    </form>
  </main>
</template>
