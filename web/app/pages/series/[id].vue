<script setup lang="ts">
const route = useRoute()
const { data: series, error, refresh } = await useFetch(`/api/series/${route.params.id}`)
if (error.value) throw createError({ statusCode: error.value.statusCode, statusMessage: 'Serie nicht gefunden', fatal: true })
const { $csrfFetch } = useNuxtApp()
const { data: types } = await useFetch('/api/types')

async function setType(event: Event) {
  message.value = ''
  const typeId = (event.target as HTMLSelectElement).value || null
  try {
    await $csrfFetch(`/api/series/${route.params.id}/type`, { method: 'POST', body: { typeId } })
  }
  catch (e) { fail(e) }
  await refresh()
}
const date = ref(new Date().toISOString().slice(0, 10))
const email = ref('')
const role = ref('invited')
const message = ref('')
const roles = { moderator: 'Moderation', invited: 'Eingeladen', informed: 'Informiert' }
const moderator = computed(() => series.value?.role === 'moderator')

const fail = (e: unknown) => message.value = (e as { statusMessage?: string }).statusMessage ?? 'Das hat nicht geklappt.'

async function createMinute() {
  message.value = ''
  try {
    const { id } = await $csrfFetch<{ id: string }>(`/api/series/${route.params.id}/minutes`, { method: 'POST', body: { date: date.value } })
    await navigateTo(`/minutes/${id}`)
  }
  catch (e) { fail(e) }
}

async function member(body: object) {
  message.value = ''
  try {
    await $csrfFetch(`/api/series/${route.params.id}/members`, { method: 'POST', body })
    email.value = ''
    await refresh()
  }
  catch (e) { fail(e) }
}
</script>

<template>
  <main v-if="series" class="columns">
    <section class="main">
      <p class="muted">{{ series.project }}</p>
      <h1>{{ series.name }}</h1>
      <p v-if="message" role="alert" class="error">{{ message }}</p>
      <form v-if="moderator && !series.minutes.some(m => m.draft)" class="card actions" @submit.prevent="createMinute">
        <label>Datum der Sitzung <input v-model="date" type="date" required></label>
        <button class="primary">Protokoll anlegen</button>
      </form>
      <NuxtLink v-for="m in series.minutes" :key="m.id" :to="`/minutes/${m.id}`" class="card row">
        <strong>Protokoll vom {{ longDate(m.date) }}</strong>
        <span class="chip" :class="{ accent: m.draft }">{{ m.draft ? 'Entwurf' : 'Abgeschlossen' }}</span>
      </NuxtLink>
    </section>
    <aside class="card">
      <template v-if="moderator && types?.length">
        <h2>Serientyp</h2>
        <select :value="series.typeId ?? ''" aria-label="Serientyp" @change="setType">
          <option value="">ohne (keine Laufwerkslinks)</option>
          <option v-for="t in types" :key="t.id" :value="t.id">{{ t.name }}</option>
        </select>
      </template>
      <h2>Mitglieder</h2>
      <p v-for="p in series.members" :key="p.id" class="row">
        <span>{{ p.name }}<br>
          <RoleSelect v-if="moderator" :name="p.name" :role="p.role" @change="value => member({ userId: p.id, role: value })" />
          <span v-else class="muted">{{ roles[p.role] }}</span>
        </span>
        <button v-if="moderator" type="button" class="link" :aria-label="`${p.name} entfernen`" @click="member({ userId: p.id, role: null })">Entfernen</button>
      </p>
      <form v-if="moderator" class="stack" @submit.prevent="member({ email, role })">
        <label>E-Mail-Adresse <input v-model="email" type="email" required></label>
        <label>Rolle
          <select v-model="role">
            <option v-for="(label, value) in roles" :key="value" :value="value">{{ label }}</option>
          </select>
        </label>
        <button>Hinzufügen</button>
      </form>
    </aside>
  </main>
</template>
