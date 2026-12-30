<script setup lang="ts">
import { cleanTarget, linkError, linkKind, type LinkRules } from '#shared/links'
import type { TopicLink } from '#shared/minutes'

const props = defineProps<{ topicId: string, links: TopicLink[], editable: boolean }>()
const run = useRun()
const rules = inject<Ref<LinkRules | null>>('linkRules')!
const adding = ref(false)
const copied = ref('')
const draft = reactive({ label: '', target: '' })
const toast = useToast()

async function add() {
  // erst beim Speichern prüfen, halb getippte Pfade sind noch kein Fehler
  toast.clear()
  const problem = linkError(cleanTarget(draft.target), rules.value)
  if (problem) return toast.show(problem)
  const result = await run({ type: 'addLink', topicId: props.topicId, label: draft.label, target: draft.target })
  if (result !== 'ok') return
  Object.assign(draft, { label: '', target: '' })
  adding.value = false
}

// Ohne sichere Verbindung (HTTP) gibt es keine Zwischenablage; der Pfad lässt sich dann markieren
async function copy(link: TopicLink) {
  try {
    await navigator.clipboard.writeText(link.target)
    copied.value = link.id
  }
  catch {
    window.prompt('Pfad kopieren (Strg+C):', link.target)
  }
}
</script>

<template>
  <div v-if="links.length || editable" class="links" :class="{ noprint: !links.length }">
    <ul v-if="links.length">
      <li v-for="link in links" :key="link.id">
        <a v-if="linkKind(link.target) === 'url'" :href="link.target" target="_blank" rel="noopener noreferrer">{{ link.label || link.target }}</a>
        <template v-else>
          <strong v-if="link.label">{{ link.label }}: </strong><code>{{ link.target }}</code>
          <IconButton class="noprint" :icon="copied === link.id ? 'clipboardCheck' : 'clipboard'" :label="copied === link.id ? 'Kopiert' : 'Pfad kopieren'" @click="copy(link)" />
        </template>
        <IconButton v-if="editable" icon="trash" class="noprint" :label="`Link entfernen: ${link.label || link.target}`" tip="Link entfernen" @click="run({ type: 'removeLink', topicId, linkId: link.id })" />
      </li>
    </ul>
    <form v-if="adding && editable" class="stack noprint" @submit.prevent="add">
      <label>Adresse oder UNC-Pfad <input v-model.trim="draft.target" required maxlength="2000" placeholder="https://…, F:\Ordner\datei.pdf oder \\server\freigabe\datei"></label>
      <p class="muted">
        Pfad im Explorer kopieren (Datei markieren, „Als Pfad kopieren“) und hier einfügen.
        <template v-if="rules?.drives.length">Laufwerke: {{ rules.drives.map(d => `${d.letter}: ${d.label}`.trim()).join(', ') }}.</template>
        <template v-if="rules?.extensions.length">Dateitypen: {{ rules.extensions.join(', ') }}.</template>
      </p>
      <label>Bezeichnung (optional) <input v-model="draft.label" maxlength="200"></label>
      <span class="actions"><IconButton icon="check" label="Link speichern" type="submit" class="primary boxed" /><IconButton icon="close" label="Abbrechen" class="boxed" @click="adding = false" /></span>
    </form>
    <IconButton v-else-if="editable" icon="link" class="noprint" label="+ Dokument verlinken" tip="Dokument verlinken" @click="adding = true" />
  </div>
</template>
