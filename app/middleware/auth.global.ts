export default defineNuxtRouteMiddleware(async (to) => {
  const { loggedIn, ready, fetch } = useUserSession()
  if (!ready.value) await fetch()
  if (!loggedIn.value && to.path !== '/login')
    return navigateTo(to.path === '/' ? '/login' : { path: '/login', query: { redirect: to.fullPath } })
  if (loggedIn.value && to.path === '/login') return navigateTo(safeRedirect(to.query.redirect))
})
