<script setup lang="ts">
const { public: { appName } } = useRuntimeConfig()
const { data, error } = await useFetch('/api/health/ready')

useHead({ title: appName })
</script>

<template>
  <header class="bar">{{ appName }}</header>
  <main>
    <h1>Grundgerüst läuft</h1>
    <p role="status">
      Datenbank: <strong>{{ !error && data?.status === 'ok' ? 'verbunden' : 'nicht erreichbar' }}</strong>
    </p>
  </main>
</template>
