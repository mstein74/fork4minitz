<script setup lang="ts">
defineProps<{ name: IconName }>()
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html : feste Dateien aus dem Paket, keine Eingaben -->
  <span class="glyph" aria-hidden="true" v-html="icons[name]" />
</template>
