<script setup lang="ts">
const { public: { appName } } = useRuntimeConfig()
const { data, error } = await useFetch('/api/health/ready')
const { data: branding } = await useFetch('/api/branding')

useHead({ title: appName })
</script>

<template>
  <header class="brand">
    <img v-if="branding?.hasLogo" :src="'/theme/logo'" alt="Logo" class="logo">
    <span class="title">{{ appName }}</span>
  </header>
  <div class="bar" />
  <main>
    <h1>Grundgerüst läuft</h1>
    <p role="status">
      Datenbank: <strong>{{ !error && data?.status === 'ok' ? 'verbunden' : 'nicht erreichbar' }}</strong>
    </p>
  </main>
</template>
