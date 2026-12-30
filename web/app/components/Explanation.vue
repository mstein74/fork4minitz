<script setup lang="ts">
import type { SaveResult } from '~/composables/useEditor'

const props = defineProps<{
  label: string
  value: string
  editable: boolean
  editKey: string
  save: (value: string, base: string) => Promise<SaveResult>
}>()
const editor = useEditor(props.editKey, () => ({ value: props.value }))

async function submit() {
  const result = await editor.save((changes, base) => props.save(changes.value!, base.value!))
  if (result === 'ok') editor.close()
}
</script>

<template>
  <form v-if="editor.editing.value && editable" class="stack" @submit.prevent="submit">
    <label>{{ label }} <textarea v-model="editor.draft.value.value" rows="3" maxlength="5000" /></label>
    <p v-if="editor.outdated.value.length" class="remote" role="status">Inzwischen gespeichert: <span class="text">{{ value || '(leer)' }}</span></p>
    <span class="actions"><button class="primary">Speichern</button><button type="button" @click="editor.close()">Abbrechen</button></span>
  </form>
  <div v-else>
    <template v-if="value">
      <strong>{{ label }}</strong>
      <p class="text">{{ value }}</p>
    </template>
    <button v-if="editable" type="button" class="link noprint" @click="editor.open()">{{ value ? `${label} bearbeiten` : `+ ${label}` }}</button>
  </div>
</template>
