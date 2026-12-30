<script setup lang="ts">
const props = defineProps<{ label: string, value: string, editable: boolean }>()
const emit = defineEmits<{ save: [value: string] }>()
const editing = ref(false)
const draft = ref('')

function edit() {
  draft.value = props.value
  editing.value = true
}

function save() {
  emit('save', draft.value)
  editing.value = false
}
</script>

<template>
  <form v-if="editing" class="stack" @submit.prevent="save">
    <label>{{ label }} <textarea v-model="draft" rows="3" maxlength="5000" /></label>
    <span class="actions"><button class="primary">Speichern</button><button type="button" @click="editing = false">Abbrechen</button></span>
  </form>
  <div v-else>
    <template v-if="value">
      <strong>{{ label }}</strong>
      <p class="text">{{ value }}</p>
    </template>
    <button v-if="editable" type="button" class="link noprint" @click="edit">{{ value ? `${label} bearbeiten` : `+ ${label}` }}</button>
  </div>
</template>
