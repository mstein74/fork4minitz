<script setup lang="ts">
const { public: { appName, browserTitle } } = useRuntimeConfig()
const { data: branding } = await useFetch('/api/branding')
const me = useState<{ name: string, admin?: boolean } | null>('me')
const { $csrfFetch } = useNuxtApp()
useHead({ title: browserTitle || appName })

async function logout() {
  await $csrfFetch('/api/auth/sign-out', { method: 'POST', body: {} })
  // vollständig neu laden, damit keine Daten im Browser zurückbleiben
  location.assign('/login')
}
</script>

<template>
  <header class="brand">
    <img v-if="branding?.hasLogo" :src="'/theme/logo'" alt="Logo" class="logo">
    <span class="title">{{ appName }}</span>
    <span v-if="me" class="user">
      <NuxtLink to="/konto">{{ me.name }}</NuxtLink>
      <IconButton icon="boxArrowRight" label="Abmelden" @click="logout" />
    </span>
  </header>
  <nav class="bar" aria-label="Hauptmenü">
    <NuxtLink v-if="me" to="/">Start</NuxtLink>
    <NuxtLink v-if="me" to="/aufgaben">Meine Aufgaben</NuxtLink>
    <NuxtLink v-if="me" to="/hilfe">Hilfe</NuxtLink>
    <NuxtLink v-if="me?.admin" to="/admin">Administration</NuxtLink>
  </nav>
  <NuxtPage />
  <Toaster />
</template>
