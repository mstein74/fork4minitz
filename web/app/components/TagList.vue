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
      <button v-if="editable" type="button" class="noprint" :aria-label="`Tag ${tag} entfernen: ${name}`" @click="run({ type: 'tag', target, id, tag, on: false })">✕</button>
    </span>
    <form v-if="adding && editable" class="noprint" @submit.prevent="add">
      <input v-model="draft" list="known-tags" required maxlength="30" :aria-label="`Neues Tag: ${name}`" @keydown.esc="adding = false">
      <button>OK</button>
      <datalist id="known-tags"><option v-for="tag in known" :key="tag" :value="tag" /></datalist>
    </form>
    <button v-else-if="editable" type="button" class="link noprint" :aria-label="`Tag hinzufügen: ${name}`" @click="adding = true">+ Tag</button>
  </span>
</template>
