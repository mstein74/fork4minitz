<script setup lang="ts">
const { toasts, dismiss } = useToast()
</script>

<template>
  <div class="toasts noprint">
    <div v-for="toast in toasts" :key="toast.id" class="toast" :class="toast.kind" :role="toast.kind === 'error' ? 'alert' : 'status'">
      <span>{{ toast.text }}</span>
      <IconButton icon="close" label="Meldung schließen" @click="dismiss(toast.id)" />
    </div>
  </div>
</template>
