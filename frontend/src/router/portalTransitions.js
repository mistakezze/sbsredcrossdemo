import { nextTick } from 'vue'
import '../styles/portalTransitions.css'

// Only pair a shortcut with its exact destination (not a place detail or a route tab).
const portals = {
  '/map': 'map',
  '/map?view=ai': 'sparkles',
  '/activities': 'calendar',
  '/checkins': 'clipboard'
}

export function installPortalTransitions(router) {
  if (!document.startViewTransition) return
  const root = document.documentElement
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let active

  function clear(trip) {
    if (active !== trip) return
    delete root.dataset.trip
    delete root.dataset.portal
    active = undefined
  }

  router.beforeEach(() => {
    if (!active) return
    active.transition.skipTransition()
    active.done()
    clear(active)
  })

  // Lazy route modules are ready at beforeResolve. Capture the old DOM here,
  // then release the router and wait for Vue and scrollBehavior before capture two.
  router.beforeResolve((to, from) => {
    if (reduced.matches || document.hidden) return
    const back = to.name === 'Home'
    if (!back && from.name !== 'Home') return
    const portal = portals[back ? from.fullPath : to.fullPath]
    if (!portal) return

    const source = document.querySelector(back ? '.trip-banner' : `[data-portal="${portal}"]`)
    if (!source) return
    const rect = source.getBoundingClientRect()
    if (rect.bottom < 60 || rect.top > innerHeight) return

    root.dataset.trip = back ? 'back' : 'open'
    root.dataset.portal = portal
    const trip = { to }
    const committed = new Promise(resolve => { trip.done = resolve })
    active = trip
    return new Promise(proceed => {
      trip.transition = document.startViewTransition(async () => {
        proceed()
        await committed
        await nextTick()
      })
      trip.transition.ready.catch(() => {}) // A second navigation may skip this capture.
      trip.transition.finished.then(() => clear(trip), () => clear(trip))
    })
  })

  function finish(to, failed) {
    if (active?.to !== to) return
    if (failed) active.transition.skipTransition()
    active.done()
  }
  router.afterEach((to, from, failure) => finish(to, failure))
  router.onError((error, to) => finish(to, true))
}
