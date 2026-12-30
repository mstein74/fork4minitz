<script setup lang="ts">
const email = ref('')
const password = ref('')
const show = ref(false)
const toast = useToast()
const busy = ref(false)
// Mit AD ist dessen Anmeldung der Normalfall, lokale Konten bleiben als Rückfallweg
const { data: branding } = await useFetch('/api/branding')
const local = ref(false)
const directory = computed(() => Boolean(branding.value?.ldap) && !local.value)
// Erst nach der Hydrierung absenden, sonst schickt der Browser das Formular selbst ab
const ready = ref(false)
onMounted(() => ready.value = true)
const { $csrfFetch } = useNuxtApp()

async function login() {
  busy.value = true
  toast.clear()
  try {
    await $csrfFetch(directory.value ? '/api/auth/sign-in/ldap' : '/api/auth/sign-in/email', {
      method: 'POST',
      body: directory.value ? { username: email.value, password: password.value } : { email: email.value, password: password.value },
    })
    location.assign('/')
  }
  catch (e) {
    const status = (e as { statusCode?: number }).statusCode
    toast.show(status === 429
      ? 'Zu viele Versuche. Bitte warte einen Moment.'
      : status === 503
        ? 'Der Verzeichnisdienst ist nicht erreichbar.'
        : 'Anmeldename oder Passwort stimmt nicht.')
    busy.value = false
  }
}
</script>

<template>
  <main class="narrow">
    <h1>Anmelden</h1>
    <form method="post" class="card stack" @submit.prevent="login">
      <label v-if="directory">Windows-Anmeldename <input v-model="email" type="text" autocomplete="username" autocapitalize="off" required></label>
      <label v-else>E-Mail-Adresse <input v-model="email" type="email" autocomplete="username" required></label>
      <label>Passwort <input v-model="password" :type="show ? 'text' : 'password'" autocomplete="current-password" required></label>
      <label class="check"><input v-model="show" type="checkbox"> Passwort anzeigen</label>
      <button class="primary" :disabled="!ready || busy">Anmelden</button>
      <button v-if="branding?.ldap" type="button" class="link" @click="local = !local; email = ''">{{ local ? 'Mit Windows-Konto anmelden' : 'Mit lokalem Konto anmelden' }}</button>
    </form>
  </main>
</template>
