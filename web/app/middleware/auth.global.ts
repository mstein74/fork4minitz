export default defineNuxtRouteMiddleware(async (to) => {
  const me = useState<{ id: string, name: string, email: string, admin?: boolean } | null>('me', () => null)
  if (!me.value) {
    try {
      me.value = await useRequestFetch()('/api/me')
    }
    catch {
      me.value = null
    }
  }
  if (!me.value && to.path !== '/login') return navigateTo('/login')
  if (me.value && to.path === '/login') return navigateTo('/')
})
