<template>
  <section class="att-scanner" aria-label="扫码签到">
    <div class="scanner-head">
      <div class="scanner-copy">
        <strong>扫描报名人出示的签到码</strong>
        <p>摄像头实时识别，或选择二维码图片；识别只在本机完成。</p>
      </div>
      <button type="button" class="scanner-close" aria-label="收起扫码签到" @click="closeScanner">
        <AppIcon name="x" size="18" />
      </button>
    </div>

    <div class="scanner-stage" :class="{ 'is-live': cameraState === 'on' }">
      <video
        ref="video"
        class="scanner-video"
        :class="{ 'is-visible': cameraState === 'on' }"
        playsinline
        muted
        aria-label="摄像头扫码预览"
      ></video>
      <canvas ref="canvas" class="scanner-canvas" aria-hidden="true"></canvas>
      <div v-if="cameraState !== 'on'" class="scanner-placeholder">
        <AppIcon name="camera" size="24" />
        <p v-if="cameraState === 'starting'">正在准备摄像头…</p>
        <p v-else-if="cameraState === 'unavailable'">{{ cameraError }}</p>
        <p v-else>摄像头已暂停，可点击下方按钮重新开启。</p>
      </div>
      <span v-if="cameraState === 'on'" class="scanner-guide" aria-hidden="true"></span>
    </div>

    <p v-if="imageError" class="scanner-message is-error" role="alert">{{ imageError }}</p>
    <p
      v-else-if="feedback"
      class="scanner-message"
      :class="feedbackType === 'ok' ? 'is-ok' : 'is-error'"
      :role="feedbackType === 'ok' ? 'status' : 'alert'"
    >{{ feedback }}</p>

    <div class="scanner-actions">
      <button v-if="cameraState === 'on'" type="button" class="scanner-button" @click="pauseCamera">
        <AppIcon name="camera" size="15" /> 暂停摄像头
      </button>
      <button v-else-if="cameraState !== 'starting'" type="button" class="scanner-button" @click="startCamera">
        <AppIcon name="camera" size="15" /> 开启摄像头
      </button>
      <label class="scanner-button is-primary">
        <AppIcon name="camera" size="15" /> 选择二维码图片
        <input
          data-testid="scan-image"
          class="scanner-file"
          type="file"
          accept="image/*"
          aria-label="选择二维码图片"
          @change="onPickImage"
        >
      </label>
    </div>
    <p class="scanner-note">没有摄像头时，可直接选择二维码图片。图片仅在本机解码，不会上传到外部服务。</p>
  </section>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import jsQR from 'jsqr'
import AppIcon from './AppIcon.vue'

defineProps({
  feedback: { type: String, default: '' },
  feedbackType: { type: String, default: 'error' }
})
const emit = defineEmits(['detected', 'close'])

const video = ref(null)
const canvas = ref(null)
const cameraState = ref('off')
const cameraError = ref('')
const imageError = ref('')

let stream = null
let timer = 0
let requestId = 0
let disposed = false
let lastText = ''
let lastAt = 0
let busyImage = false

function clearTimer() {
  if (timer) {
    window.clearTimeout(timer)
    timer = 0
  }
}

function stopTracks(media) {
  if (!media) return
  for (const track of media.getTracks()) {
    try { track.stop() } catch { /* 摄像头可能已被浏览器释放 */ }
  }
}

function releaseStream() {
  stopTracks(stream)
  stream = null
  const el = video.value
  if (el) {
    try { el.pause() } catch { /* 忽略未播放时的暂停异常 */ }
    el.srcObject = null
  }
}

function stopCamera(next = 'off') {
  requestId += 1
  clearTimer()
  releaseStream()
  if (!disposed) cameraState.value = next
}

function failCamera(message) {
  releaseStream()
  if (disposed) return
  cameraError.value = message
  cameraState.value = 'unavailable'
}

function cameraErrorText(error) {
  const name = error?.name || ''
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') {
    return '未检测到可用摄像头，请改用「选择二维码图片」。'
  }
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return '摄像头未授权或当前页面不允许使用摄像头，请在浏览器中允许，或选择二维码图片。'
  }
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') {
    return '摄像头正被其他应用占用，请关闭后重试，或选择二维码图片。'
  }
  return '暂时无法使用摄像头，请选择二维码图片继续。'
}

async function startCamera() {
  stopCamera('starting')
  cameraError.value = ''
  imageError.value = ''
  const request = requestId
  const mediaDevices = typeof navigator !== 'undefined' ? navigator.mediaDevices : null
  if (!mediaDevices || typeof mediaDevices.getUserMedia !== 'function') {
    failCamera('当前浏览器或访问方式不支持摄像头（需在 HTTPS 或 localhost 下使用），请改用「选择二维码图片」。')
    return
  }
  let media
  try {
    media = await mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' } }
    })
  } catch (error) {
    if (disposed || request !== requestId) return
    failCamera(cameraErrorText(error))
    return
  }
  if (disposed || request !== requestId) {
    stopTracks(media)
    return
  }
  stream = media
  const el = video.value
  if (!el) {
    stopCamera('off')
    return
  }
  el.srcObject = media
  try { await el.play() } catch { /* 自动播放失败时仍可继续尝试解码 */ }
  if (disposed || request !== requestId) {
    stopTracks(media)
    if (stream === media) stream = null
    return
  }
  cameraState.value = 'on'
  timer = window.setTimeout(() => scanFrame(request), 200)
}

function pauseCamera() {
  stopCamera('off')
  cameraError.value = ''
}

function decodeToCanvas(source, width, height) {
  const el = canvas.value
  const w = Math.max(1, Math.round(width))
  const h = Math.max(1, Math.round(height))
  if (!el || !source) return ''
  el.width = w
  el.height = h
  const context = el.getContext('2d', { willReadFrequently: true })
  if (!context) return ''
  context.clearRect(0, 0, w, h)
  context.drawImage(source, 0, 0, w, h)
  const pixels = context.getImageData(0, 0, w, h)
  const result = jsQR(pixels.data, w, h, { inversionAttempts: 'attemptBoth' })
  return result?.data?.trim() || ''
}

function decode(source, width, height, maxEdge) {
  if (!width || !height) return ''
  const scale = Math.min(1, maxEdge / Math.max(width, height))
  return decodeToCanvas(source, width * scale, height * scale)
}

function submit(text, force = false) {
  const value = String(text || '').trim()
  if (!value) return false
  const now = Date.now()
  // 摄像头每 200ms 一帧，同一码在 3 秒内只提交一次，避免重复提示/重复签到；
  // 明确重新选择图片时才强制再提交（结果仍由 store 校验是否重复）。
  if (!force && value === lastText && now - lastAt < 3000) return false
  lastText = value
  lastAt = now
  imageError.value = ''
  emit('detected', value)
  return true
}

function scanFrame(request) {
  if (disposed || request !== requestId || cameraState.value !== 'on') return
  const el = video.value
  if (el && el.readyState >= 2 && el.videoWidth && el.videoHeight) {
    try {
      const text = decode(el, el.videoWidth, el.videoHeight, 800)
      if (text) submit(text)
    } catch {
      // 单帧解码失败不中断连续扫描。
    }
  }
  if (disposed || request !== requestId) return
  timer = window.setTimeout(() => scanFrame(request), 200)
}

async function loadImageSource(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file)
      if (bitmap.width && bitmap.height) {
        return {
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          release: () => { try { bitmap.close() } catch { /* 已释放 */ } }
        }
      }
      try { bitmap.close() } catch { /* 已释放 */ }
    } catch {
      // Safari 等浏览器可能不支持部分图片格式，回退到 <img> 解码。
    }
  }
  return await new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => resolve({
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      release: () => URL.revokeObjectURL(url)
    })
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('图片无法解码'))
    }
    img.src = url
  })
}

async function onPickImage(event) {
  const input = event.target
  const file = input.files && input.files[0]
  input.value = ''
  if (!file || busyImage) return
  imageError.value = ''
  if (file.type && !file.type.startsWith('image/')) {
    imageError.value = '请选择 PNG、JPG 等二维码图片文件。'
    return
  }
  busyImage = true
  let loaded = null
  try {
    loaded = await loadImageSource(file)
    if (disposed) return
    let text = ''
    try {
      text = decode(loaded.source, loaded.width, loaded.height, 1600)
    } catch {
      // 交给下方统一的“未识别到二维码”提示。
    }
    if (!text && Math.max(loaded.width, loaded.height) < 700) {
      try { text = decodeToCanvas(loaded.source, loaded.width * 2, loaded.height * 2) } catch { /* 保持空结果 */ }
    }
    if (!text) {
      imageError.value = '没有识别到二维码，请选择清晰、完整且对比度足够的二维码图片。'
      return
    }
    submit(text, true)
  } catch (error) {
    console.warn('无法读取二维码图片', error)
    if (!disposed) imageError.value = '无法读取这张图片，请换一张 PNG、JPG 或 WebP 格式的二维码图片。'
  } finally {
    busyImage = false
    if (loaded?.release) loaded.release()
  }
}

function closeScanner() {
  stopCamera('off')
  emit('close')
}

function onVisibilityChange() {
  // 页面切到后台（移动端切应用/锁屏）时主动释放摄像头；
  // 还在等待授权/启动阶段就切走时，也要作废这次请求，避免之后在后台开启摄像头。
  if (document.hidden && (cameraState.value === 'on' || cameraState.value === 'starting')) {
    stopCamera('off')
  }
}

function onPageHide() {
  if (cameraState.value === 'on' || cameraState.value === 'starting') stopCamera('off')
}

onMounted(() => {
  document.addEventListener('visibilitychange', onVisibilityChange)
  window.addEventListener('pagehide', onPageHide)
  startCamera()
})

onBeforeUnmount(() => {
  disposed = true
  requestId += 1
  clearTimer()
  releaseStream()
  document.removeEventListener('visibilitychange', onVisibilityChange)
  window.removeEventListener('pagehide', onPageHide)
})
</script>

<style scoped>
.att-scanner {
  flex: none;
  margin: 0 var(--pad) 12px;
  padding: 13px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--soft);
}

.scanner-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.scanner-copy { min-width: 0; }
.scanner-copy strong { display: block; color: var(--ink); font-size: 14px; line-height: 1.5; }
.scanner-copy p { margin: 3px 0 0; font-size: 11.5px; line-height: 1.55; }

.scanner-close {
  display: grid;
  place-items: center;
  flex: none;
  width: 30px;
  height: 30px;
  padding: 0;
  border-radius: 50%;
  background: var(--paper);
  color: var(--muted);
  cursor: pointer;
}

.scanner-close:hover { color: var(--accent); }

.scanner-stage {
  position: relative;
  display: grid;
  place-items: center;
  width: 100%;
  max-height: 240px;
  aspect-ratio: 16 / 10;
  margin-top: 10px;
  border-radius: 12px;
  background: #1c1517;
  overflow: hidden;
}

.scanner-video {
  display: none;
  width: 100%;
  height: 100%;
  object-fit: cover;
  background: #000;
  transform: none;
}

.scanner-video.is-visible { display: block; }
.scanner-canvas { display: none; }

.scanner-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 16px;
  color: #eedfd1;
  text-align: center;
  font-size: 12px;
  line-height: 1.55;
}
.scanner-placeholder p { margin: 0; color: inherit; font-size: 12px; }
.scanner-placeholder :deep(.app-icon) { color: #e6c1a8; }

.scanner-guide {
  position: absolute;
  width: 46%;
  aspect-ratio: 1 / 1;
  border: 2px solid rgba(255, 255, 255, .86);
  border-radius: 12px;
  box-shadow: 0 0 0 999px rgba(10, 6, 8, .26);
  pointer-events: none;
}

.scanner-message {
  margin: 9px 0 0;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: 9px;
  background: var(--paper);
  color: var(--accent);
  font-size: 12px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.scanner-message.is-ok { background: var(--tint); color: var(--ink); }

.scanner-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.scanner-button {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex: 1 1 auto;
  min-height: 40px;
  padding: 0 13px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--paper);
  color: var(--ink);
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  text-align: center;
  white-space: nowrap;
}

.scanner-button.is-primary {
  border-color: transparent;
  background: var(--jujube);
  color: var(--on-wine);
}

.scanner-button:focus-within { outline: 3px solid rgba(239, 86, 84, .27); outline-offset: 2px; }

.scanner-file {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 0;
  border: 0;
  opacity: 0;
  cursor: pointer;
  font-size: 0;
}

.scanner-note { margin: 8px 0 0; font-size: 11px; line-height: 1.55; color: var(--muted); }

@media (max-width: 580px) {
  .scanner-stage { aspect-ratio: 4 / 3; max-height: 220px; }
  .scanner-copy strong { font-size: 13px; }
  .scanner-button { padding: 0 10px; font-size: 12px; }
}
</style>
