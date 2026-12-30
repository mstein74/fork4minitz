<script setup lang="ts">
const props = defineProps<{ tags: string[], target: 'topic' | 'item', id: string, name: string, editable: boolean }>()
const run = useRun()
const known = useTags()
const adding = ref(false)
const draft = ref('')

async function add() {
  const result = await run({ type: 'tag', target: props.target, id: props.id, tag: draft.value, on: true })
  if (result !== 'ok') return
  draft.value = ''
  adding.value = false
}
</script>

<template>
  <span class="tags">
    <span v-for="tag in tags" :key="tag" class="chip tag">
      #{{ tag }}
      <IconButton v-if="editable" icon="close" class="noprint" :label="`Tag ${tag} entfernen: ${name}`" tip="Tag entfernen" @click="run({ type: 'tag', target, id, tag, on: false })" />
    </span>
    <form v-if="adding && editable" class="noprint" @submit.prevent="add">
      <input v-model="draft" list="known-tags" required maxlength="30" :aria-label="`Neues Tag: ${name}`" @keydown.esc="adding = false">
      <IconButton icon="check" label="OK" type="submit" class="primary boxed" />
      <datalist id="known-tags"><option v-for="tag in known" :key="tag" :value="tag" /></datalist>
    </form>
    <IconButton v-else-if="editable" icon="tag" class="noprint" :label="`Tag hinzufügen: ${name}`" tip="Tag hinzufügen" @click="adding = true" />
  </span>
</template>
