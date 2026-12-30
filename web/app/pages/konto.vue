<script setup lang="ts">
const currentPassword = ref('')
const newPassword = ref('')
const repeatPassword = ref('')
const show = ref(false)
const type = computed(() => show.value ? 'text' : 'password')
const message = ref('')
const { $csrfFetch } = useNuxtApp()

async function change() {
  message.value = ''
  if (newPassword.value !== repeatPassword.value) {
    message.value = 'Die beiden neuen Passwörter stimmen nicht überein.'
    return
  }
  try {
    await $csrfFetch('/api/auth/change-password', {
      method: 'POST',
      body: { currentPassword: currentPassword.value, newPassword: newPassword.value, revokeOtherSessions: true },
    })
    currentPassword.value = newPassword.value = repeatPassword.value = ''
    show.value = false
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
      <label>Aktuelles Passwort <input v-model="currentPassword" :type="type" autocomplete="current-password" required></label>
      <label>Neues Passwort (mindestens 12 Zeichen) <input v-model="newPassword" :type="type" autocomplete="new-password" minlength="12" required></label>
      <label>Neues Passwort wiederholen <input v-model="repeatPassword" :type="type" autocomplete="new-password" minlength="12" required></label>
      <label class="check"><input v-model="show" type="checkbox"> Passwörter anzeigen</label>
      <p v-if="message" role="status">{{ message }}</p>
      <button class="primary">Speichern</button>
    </form>
  </main>
</template>
