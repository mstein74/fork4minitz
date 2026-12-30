<script setup lang="ts">
// label: Name für Vorlesesoftware; tip: Erklärung beim Überfahren mit der Maus
defineProps<{ icon: IconName, label: string, tip?: string }>()
</script>

<template>
  <button type="button" class="icon" :aria-label="label" :title="tip ?? label"><Icon :name="icon" /></button>
</template>
