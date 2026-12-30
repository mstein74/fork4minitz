<script setup lang="ts">
const route = useRoute()
const { data: series, error, refresh } = await useFetch(`/api/series/${route.params.id}`)
if (error.value) throw createError({ statusCode: error.value.statusCode, statusMessage: 'Serie nicht gefunden', fatal: true })
const { $csrfFetch } = useNuxtApp()
const { data: types } = await useFetch('/api/types')
const { data: branding } = await useFetch('/api/branding')

async function setType(event: Event) {
  toast.clear()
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
const toast = useToast()
const roles = { moderator: 'Moderation', invited: 'Eingeladen', informed: 'Informiert' }
const moderator = computed(() => series.value?.role === 'moderator')

const fail = (e: unknown) => toast.show((e as { statusMessage?: string }).statusMessage ?? 'Das hat nicht geklappt.')

async function createMinute() {
  toast.clear()
  try {
    const { id } = await $csrfFetch<{ id: string }>(`/api/series/${route.params.id}/minutes`, { method: 'POST', body: { date: date.value } })
    await navigateTo(`/minutes/${id}`)
  }
  catch (e) { fail(e) }
}

const groupName = ref('')
const groupRole = ref('invited')

async function group(name: string, value: string | null) {
  toast.clear()
  try {
    await $csrfFetch(`/api/series/${route.params.id}/groups`, { method: 'POST', body: { name, role: value } })
    groupName.value = ''
  }
  catch (e) { fail(e) }
  await refresh()
}

async function member(body: object) {
  toast.clear()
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
      <form v-if="moderator && !series.minutes.some(m => m.draft)" class="card actions" @submit.prevent="createMinute">
        <label>Datum der Sitzung <input v-model="date" type="date" required></label>
        <IconButton icon="fileAdd" label="Protokoll anlegen" type="submit" class="primary boxed" />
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
          <RoleSelect v-if="moderator && p.direct" :name="p.name" :role="p.role" @change="value => member({ userId: p.id, role: value })" />
          <span v-else class="muted">{{ roles[p.role] }}<template v-if="!p.direct"> (über Gruppe)</template></span>
        </span>
        <IconButton v-if="moderator && p.direct" icon="personRemove" :label="`${p.name} entfernen`" tip="Aus der Serie entfernen" @click="member({ userId: p.id, role: null })" />
      </p>
      <form v-if="moderator" class="stack" @submit.prevent="member({ email, role })">
        <label>E-Mail-Adresse <input v-model="email" type="email" required></label>
        <label>Rolle
          <select v-model="role">
            <option v-for="(label, value) in roles" :key="value" :value="value">{{ label }}</option>
          </select>
        </label>
        <IconButton icon="personAdd" label="Hinzufügen" tip="Mitglied hinzufügen" type="submit" class="boxed" />
      </form>
      <template v-if="branding?.ldap || series.groups.length">
        <h2>AD-Gruppen</h2>
        <p v-for="g in series.groups" :key="g.name" class="row">
          <span>{{ g.name }}<br><span class="muted">{{ roles[g.role] }}</span></span>
          <IconButton v-if="moderator" icon="trash" :label="`Gruppe ${g.name} entfernen`" tip="Gruppe entfernen" @click="group(g.name, null)" />
        </p>
        <form v-if="moderator" class="stack" @submit.prevent="group(groupName, groupRole)">
          <label>Gruppenname <input v-model="groupName" required maxlength="256"></label>
          <label>Rolle der Gruppe
            <select v-model="groupRole">
              <option v-for="(label, value) in roles" :key="value" :value="value">{{ label }}</option>
            </select>
          </label>
          <IconButton icon="plus" label="Gruppe hinzufügen" type="submit" class="boxed" />
        </form>
        <p class="muted">Gruppenmitglieder erscheinen nach ihrer ersten Anmeldung.</p>
      </template>
    </aside>
  </main>
</template>
