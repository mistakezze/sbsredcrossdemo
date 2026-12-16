import { ref } from 'vue'

export function useTypewriter() {
  const text = ref('')
  const typing = ref(false)
  let timer
  function stop() {
    clearTimeout(timer)
    typing.value = false
  }
  function start(value, instant = window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    stop()
    const source = String(value ?? '')
    text.value = instant ? source : ''
    if (!source || instant) return
    const parts = typeof Intl.Segmenter === 'function'
      ? new Intl.Segmenter('zh').segment(source)
      : source
    const iterator = parts[Symbol.iterator]()
    typing.value = true
    function tick() {
      const part = iterator.next().value
      text.value += part.segment ?? part
      if (text.value.length === source.length) stop()
      else timer = setTimeout(tick, 45)
    }
    timer = setTimeout(tick, 200)
  }
  return { text, typing, start, stop }
}
