import { ref } from 'vue'

const mobile = window.matchMedia('(max-width: 767px)')
const isMobile = ref(mobile.matches)
const sync = event => { isMobile.value = event.matches }
mobile.addEventListener('change', sync)
if (import.meta.hot) import.meta.hot.dispose(() => mobile.removeEventListener('change', sync))

export const useViewport = () => ({ isMobile })
