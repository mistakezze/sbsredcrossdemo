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

  const [time, dusk, lights, boat, lod] = ['time', 'dusk', 'lights', 'boat', 'lod'].map(uniform)
  return {
    draw(t, sky, cabin, x, y, pitch) {
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
      gl.uniform1f(lod, Math.max(0, Math.log2(images.day.naturalWidth / gl.drawingBufferWidth)))
      gl.uniform1f(time, t)
      gl.uniform1f(dusk, sky)
      gl.uniform1f(lights, cabin)
      gl.uniform3f(boat, x, y, pitch)

      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    dispose() {
      textures.forEach(texture => gl.deleteTexture(texture))
      gl.deleteProgram(program)
    }
  }
}

// Keep the crossing and moving reflections on devices without WebGL.
function createWater2D(canvas, { day, night, ferryDay, ferryNight }) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  // Feather out the baked trail once, preserving the pennant above it.
  function hull(image) {
    const layer = document.createElement('canvas')
    layer.width = image.naturalWidth
    layer.height = image.naturalHeight
    const paint = layer.getContext('2d')
    paint.drawImage(image, 0, 0)
    paint.scale(layer.width / 720, layer.height / 284)
    const fade = paint.createLinearGradient(208, 0, 241, 0)
    fade.addColorStop(0, 'transparent')
    fade.addColorStop(1, 'white')
    paint.rect(0, 142, 720, 142)
    paint.clip()
    paint.globalCompositeOperation = 'destination-in'
    paint.fillStyle = fade
    paint.fillRect(0, 0, 720, 284)
    return layer
  }
  ferryDay = hull(ferryDay)
  ferryNight = hull(ferryNight)
  // Sample horizontal strips above each waterline, never the painted reflection.
  function vessel(image, width, height, line, size, t, alpha) {
    if (!alpha) return
    const ratio = (image.naturalHeight || image.height) / height
    const pixels = image.naturalWidth || image.width
    for (let row = 0; row < 98; row += 2) {
      const wave = Math.sin(row * .39 - t * 2.3) + .6 * Math.sin(row * .91 + t * 3.1)
      const spread = size * Math.min(1, row / 18) * (3 + row * .065)
      const src = line - Math.max(2, row * size * 1.19 + spread * wave)
      ctx.globalAlpha = alpha * (.46 + .09 * wave) * (1 - row / 98)
      ctx.drawImage(image, 0, src * ratio, pixels, 2 * ratio,
        wave * spread, line + row * size, width, 2 * size + .5)
    }
    ctx.globalAlpha = alpha
    ctx.drawImage(image, 0, 0, pixels, line * ratio, 0, 0, width, line)
  }
  // Short broken crests for the fallback canvas, sampled in river coordinates.
  function wake(stern, waterline, direction, size, t, sky) {
    ctx.strokeStyle = sky > .5 ? '#afd7f6' : '#fffbea'
    for (let i = 0; i < 60; i++) {
      const d = i * 8
      const x = stern + direction * d * size
      if (x < -20 || x > 1100) continue
      const drift = 2 * Math.sin(.08 * x + t) + Math.cos(.14 * x - 2 * t)
      for (const side of [-.073, 0, .106]) {
        const y = waterline + (d * side + drift) * size
        ctx.globalAlpha = (.54 + .38 * Math.sin(.28 * x + 14 * side - 2 * t))
          * (side ? .38 * (1 - d / 480) : .78 * Math.exp(-.012 * d))
        ctx.lineWidth = (side ? 2 : 7) * size
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x + direction * 8 * size, y + size * (side * 8 + Math.sin(x)))
        ctx.stroke()
      }
    }
  }
  return {
    draw(t, sky, cabin, x, y, pitch) {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const scale = canvas.height / 284
      const ratio = day.naturalWidth / 1080
      function layer(image, alpha) {
        if (!alpha) return
        for (let i = Math.ceil(75 * scale); i < canvas.height; i++) {
          const d = i / scale - 75
          const z = Math.log1p(d / 70) * 50
          const dx = (1 + d / 38) * (Math.sin(z - t * 1.6) + 0.5 * Math.cos(z * 2.3 + t))
          ctx.globalAlpha = alpha
          ctx.drawImage(image, (10 + dx) * ratio, (346 + i / scale) * ratio,
            1060 * ratio, ratio / scale, 0, i, canvas.width, 1)
          const bend = Math.sin(.055 * d - t * 1.32) + .56 * Math.sin(.74 * z - t * 2.2)
          const windowY = 421 - d * (1.82 + .24 * Math.sin(z * 1.53 + t * 2))
          ctx.globalAlpha = alpha * Math.min(d / 7, 1) * (1 - d / 210) * (.38 + .12 * bend)
          ctx.drawImage(image, (20 + 11 * bend) * ratio, Math.max(0, windowY) * ratio,
            1040 * ratio, 2 * ratio, 0, i, canvas.width, 1)
        }
      }
      if (sky < 1) layer(day, 1)
      layer(night, sky)
      ctx.setTransform(canvas.width / 1080, 0, 0, scale, 0, 0)
      wake(x + 244, 182, -1, 1, t, sky)
      for (const left of [x, x - crossing]) {
        if (left > 930 || left < -710) continue
        ctx.save()
        ctx.translate(left + 420, y + 183)
        ctx.rotate(pitch)
        ctx.translate(-420, -183)
        if (cabin < 1) vessel(ferryDay, 720, 284, 186, 1, t, 1)
        vessel(ferryNight, 720, 284, 186, 1, t, cabin)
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
    const heave = 1.35 * Math.sin(1.48 * seconds) + 0.48 * Math.sin(2.51 * seconds)
    const pitch = 0.004 * Math.sin(1.48 * seconds + 1.1) + 0.001 * Math.sin(2.51 * seconds)
    renderer.draw(seconds, +sky.opacity, +cabin.opacity, x, heave, pitch)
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

  canvas.addEventListener('webglcontextlost', lost)
  canvas.addEventListener('webglcontextrestored', sync)
  reduced.addEventListener('change', sync)
  document.addEventListener('visibilitychange', sync)
  return () => {
    cancelAnimationFrame(frame)
    bounds.disconnect()
    view.disconnect()

    canvas.removeEventListener('webglcontextlost', lost)
    canvas.removeEventListener('webglcontextrestored', sync)
    reduced.removeEventListener('change', sync)
    document.removeEventListener('visibilitychange', sync)
    renderer?.dispose?.()
  }
}
