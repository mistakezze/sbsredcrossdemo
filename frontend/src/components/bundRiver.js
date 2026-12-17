import fragment from './bundRiver.frag?raw'

const crossing = 1080 + 440 // Keep the whole hull outside the frame before reentry.

const vertex = `#version 300 es
out vec2 point;
void main() {
  vec2 uv = vec2(gl_VertexID == 1 ? 2.0 : 0.0, gl_VertexID == 2 ? 2.0 : 0.0);
  point = uv * vec2(1080.0, 284.0);
  gl_Position = vec4(uv * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
}`

function createWater(gl, images) {
  const program = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('Bund animation:', gl.getProgramInfoLog(program))
    gl.deleteProgram(program)
    return null
  }
  gl.useProgram(program)
  const uniform = name => gl.getUniformLocation(program, name)
  gl.uniform1f(uniform('crossing'), crossing)
  const textures = []
  function bind(name) {
    const index = textures.length
    const texture = gl.createTexture()
    textures.push(texture)
    gl.activeTexture(gl.TEXTURE0 + index)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.uniform1i(uniform(name), index)
  }

  // One small, repeating noise field drives the three scales of water motion.
  bind('noiseMap')
  const noise = Uint8Array.from({ length: 128 * 128 * 4 }, () => Math.random() * 256)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 128, 128, 0, gl.RGBA, gl.UNSIGNED_BYTE, noise)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  for (const [name, image] of Object.entries(images)) {
    bind(name)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
    gl.generateMipmap(gl.TEXTURE_2D)
  }

  const [time, dusk, lights, boat, lod, launchX, drops] =
    ['time', 'dusk', 'lights', 'boat', 'lod', 'launchX', 'drops[0]'].map(uniform)
  const points = new Float32Array(12)
  let next = 0
  return {
    splash(x, y, t, strength) {
      points.set([x, y, t, strength], next)
      next = (next + 4) % points.length
    },
    draw(t, sky, cabin, x, y, pitch, farX) {
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
      gl.uniform1f(lod, Math.max(0, Math.log2(images.day.naturalWidth / gl.drawingBufferWidth)))
      gl.uniform1f(time, t)
      gl.uniform1f(dusk, sky)
      gl.uniform1f(lights, cabin)
      gl.uniform3f(boat, x, y, pitch)
      gl.uniform1f(launchX, farX)
      gl.uniform4fv(drops, points)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    dispose() {
      textures.forEach(texture => gl.deleteTexture(texture))
      gl.deleteProgram(program)
    }
  }
}

// Keep the crossing and moving reflections on devices without WebGL.
function createWater2D(canvas, { day, night, ferryDay, ferryNight, launch }) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  return {
    draw(t, sky, cabin, x, y, pitch, farX) {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const scale = canvas.height / 284
      const ratio = day.naturalWidth / 1080
      function layer(image, alpha) {
        if (!alpha) return
        ctx.globalAlpha = alpha
        for (let i = Math.ceil(75 * scale); i < canvas.height; i++) {
          const d = i / scale - 75
          const z = Math.log1p(d / 70) * 50
          const dx = (1 + d / 38) * (Math.sin(z - t * 1.6) + 0.5 * Math.cos(z * 2.3 + t))
          ctx.drawImage(image, (10 + dx) * ratio, (346 + i / scale) * ratio,
            1060 * ratio, ratio / scale, 0, i, canvas.width, 1)
        }
      }
      if (sky < 1) layer(day, 1)
      layer(night, sky)
      ctx.setTransform(canvas.width / 1080, 0, 0, scale, 0, 0)
      ctx.globalAlpha = 1
      ctx.drawImage(launch, farX, 36 + Math.sin(1.9 * t), 240, 96)
      for (const left of [x, x - crossing]) {
        ctx.save()
        ctx.translate(left + 420, y + 183)
        ctx.rotate(pitch)
        if (cabin < 1) {
          ctx.globalAlpha = 1
          ctx.drawImage(ferryDay, -420, -183, 720, 284)
        }
        ctx.globalAlpha = cabin
        ctx.drawImage(ferryNight, -420, -183, 720, 284)
        ctx.restore()
      }
    }
  }
}

export function animateRiver(canvas, images) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const sky = getComputedStyle(images.night)
  const cabin = getComputedStyle(images.ferryNight)
  let renderer, frame, last, width
  let seconds = 0
  let visible = false
  let lastSplash = -1

  function disturb(event) {
    const tap = event.type === 'pointerdown'
    if (!renderer?.splash || (!tap && (event.pointerType !== 'mouse' || seconds - lastSplash < .38))) return
    const rect = canvas.getBoundingClientRect()
    const y = (event.clientY - rect.top) * 284 / rect.height
    if (y < 80) return
    renderer.splash((event.clientX - rect.left) * 1080 / rect.width, y, seconds, tap ? 1 : .42)
    lastSplash = seconds
  }

  function paint(now) {
    if (last !== undefined) seconds += Math.min(now - last, 100) / 1000
    last = now
    const height = Math.round(width * 284 / 1080)
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    // The cover's 1.2-second color transition never changes the boat's speed.
    const x = (135 + 29 * seconds) % crossing
    const farX = 1210 - (29 * seconds) % crossing
    const heave = 1.35 * Math.sin(1.48 * seconds) + 0.48 * Math.sin(2.51 * seconds)
    const pitch = 0.004 * Math.sin(1.48 * seconds + 1.1) + 0.001 * Math.sin(2.51 * seconds)
    renderer.draw(seconds, +sky.opacity, +cabin.opacity, x, heave, pitch, farX)
    if (!canvas.classList.contains('playing')) canvas.classList.add('playing')
    frame = requestAnimationFrame(paint)
  }

  function sync() {
    cancelAnimationFrame(frame)
    last = undefined
    canvas.parentElement.classList.toggle('running', visible && !document.hidden && !reduced.matches)
    if (reduced.matches || !renderer) canvas.classList.remove('playing')
    if (!visible || document.hidden || reduced.matches || !width) return
    if (!renderer) {
      const gl = canvas.getContext('webgl2', { antialias: false, depth: false })
      renderer = gl ? createWater(gl, images) : createWater2D(canvas, images)
    }
    if (renderer) frame = requestAnimationFrame(paint)
  }

  const bounds = new ResizeObserver(([entry]) => {
    width = Math.min(1440, Math.round(entry.contentRect.width * Math.min(devicePixelRatio, 2)))
    sync()
  })
  const view = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    sync()
  })
  function lost(event) {
    event.preventDefault()
    cancelAnimationFrame(frame)
    renderer = null
    canvas.classList.remove('playing')
  }
  bounds.observe(canvas)
  view.observe(canvas.parentElement)
  canvas.addEventListener('pointerdown', disturb, { passive: true })
  canvas.addEventListener('pointermove', disturb, { passive: true })
  canvas.addEventListener('webglcontextlost', lost)
  canvas.addEventListener('webglcontextrestored', sync)
  reduced.addEventListener('change', sync)
  document.addEventListener('visibilitychange', sync)
  return () => {
    cancelAnimationFrame(frame)
    bounds.disconnect()
    view.disconnect()
    canvas.removeEventListener('pointerdown', disturb)
    canvas.removeEventListener('pointermove', disturb)
    canvas.removeEventListener('webglcontextlost', lost)
    canvas.removeEventListener('webglcontextrestored', sync)
    reduced.removeEventListener('change', sync)
    document.removeEventListener('visibilitychange', sync)
    renderer?.dispose?.()
  }
}
