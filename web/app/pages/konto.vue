<script setup lang="ts">
const currentPassword = ref('')
const newPassword = ref('')
const message = ref('')
const { $csrfFetch } = useNuxtApp()

async function change() {
  try {
    await $csrfFetch('/api/auth/change-password', {
      method: 'POST',
      body: { currentPassword: currentPassword.value, newPassword: newPassword.value, revokeOtherSessions: true },
    })
    currentPassword.value = newPassword.value = ''
    message.value = 'Passwort geändert.'
  }
  catch {
    message.value = 'Das aktuelle Passwort stimmt nicht oder das neue ist zu kurz.'
  }
}
</script>

<template>
  <main class="narrow">
    <h1>Passwort ändern</h1>
    <form method="post" class="card stack" @submit.prevent="change">
      <label>Aktuelles Passwort <input v-model="currentPassword" type="password" autocomplete="current-password" required></label>
      <label>Neues Passwort (mindestens 12 Zeichen) <input v-model="newPassword" type="password" autocomplete="new-password" minlength="12" required></label>
      <p v-if="message" role="status">{{ message }}</p>
      <button class="primary">Speichern</button>
    </form>
  </main>
</template>
