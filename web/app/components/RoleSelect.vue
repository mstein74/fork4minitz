<script setup lang="ts">
import type { Role } from '#shared/minutes'

const props = defineProps<{ name: string, role: Role }>()
const emit = defineEmits<{ change: [role: Role] }>()
const select = ref<HTMLSelectElement>()
const roles = { moderator: 'Moderation (darf bearbeiten)', invited: 'Eingeladen (liest)', informed: 'Informiert' }

// Die Anzeige folgt immer dem gespeicherten Stand, auch wenn der Server ablehnt
function change() {
  const role = select.value!.value as Role
  select.value!.value = props.role
  emit('change', role)
}
</script>

<template>
  <select ref="select" class="role noprint" :value="role" :aria-label="`Rolle: ${name}`" @change="change">
    <option v-for="(label, value) in roles" :key="value" :value="value">{{ label }}</option>
  </select>
</template>
