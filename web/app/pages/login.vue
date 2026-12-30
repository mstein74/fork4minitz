<script setup lang="ts">
const email = ref('')
const password = ref('')
const show = ref(false)
const error = ref('')
const busy = ref(false)
// Erst nach der Hydrierung absenden, sonst schickt der Browser das Formular selbst ab
const ready = ref(false)
onMounted(() => ready.value = true)
const { $csrfFetch } = useNuxtApp()

async function login() {
  busy.value = true
  error.value = ''
  try {
    await $csrfFetch('/api/auth/sign-in/email', { method: 'POST', body: { email: email.value, password: password.value } })
    location.assign('/')
  }
  catch (e) {
    error.value = (e as { statusCode?: number }).statusCode === 429
      ? 'Zu viele Versuche. Bitte warte einen Moment.'
      : 'E-Mail-Adresse oder Passwort stimmt nicht.'
    busy.value = false
  }
}
</script>

<template>
  <main class="narrow">
    <h1>Anmelden</h1>
    <form method="post" class="card stack" @submit.prevent="login">
      <label>E-Mail-Adresse <input v-model="email" type="email" autocomplete="username" required></label>
      <label>Passwort <input v-model="password" :type="show ? 'text' : 'password'" autocomplete="current-password" required></label>
      <label class="check"><input v-model="show" type="checkbox"> Passwort anzeigen</label>
      <p v-if="error" role="alert" class="error">{{ error }}</p>
      <button class="primary" :disabled="!ready || busy">Anmelden</button>
    </form>
  </main>
</template>
