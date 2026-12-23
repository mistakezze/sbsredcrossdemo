<template>
  <dialog
    ref="panel"
    class="attendance-ticket"
    aria-labelledby="attendance-ticket-title"
    @close="emit('close')"
    @click.self="closePanel"
  >
    <header class="ticket-header">
      <div class="ticket-topline">
        <span class="ticket-eyebrow"><AppIcon name="ticket" size="15" /> 活动签到凭证</span>
        <button type="button" class="ticket-close" aria-label="关闭签到凭证" @click="closePanel">
          <AppIcon name="x" size="20" />
        </button>
      </div>
      <h2 id="attendance-ticket-title">{{ activity?.title || '活动签到' }}</h2>
      <p v-if="activity" class="ticket-meta">
        <AppIcon name="clock" size="13" />
        <span>{{ formatActivityTime(activity.startTime) }} — {{ formatActivityTime(activity.endTime) }}</span>
      </p>
      <p v-if="activity" class="ticket-meta">
        <AppIcon name="pin" size="13" />
        <span>{{ activity.venue }}</span>
      </p>
    </header>

    <div class="ticket-body">
      <p v-if="stateMessage" class="ticket-state" :class="{ 'is-done': checked }">{{ stateMessage }}</p>

      <div v-if="qrSrc" class="ticket-code">
        <img
          data-testid="ticket-qr"
          :src="qrSrc"
          alt="本场活动签到二维码"
          width="480"
          height="480"
          decoding="async"
        />
      </div>
      <div v-else-if="qrError" class="ticket-empty" role="alert">{{ qrError }}</div>
      <div v-else-if="qrText" class="ticket-empty">正在生成签到码…</div>
      <div v-else-if="canShowQr" class="ticket-empty">暂未获取到签到凭证，请稍后重新打开。</div>

      <p v-if="qrSrc" class="ticket-hint">
        请向现场管理员或本场活动发布者出示此码。二维码仅包含本场随机凭证，不含姓名、手机号等个人信息，请勿转发。
      </p>

      <dl v-if="enrollment" class="ticket-status">
        <div><dt>报名状态</dt><dd>已报名</dd></div>
        <div><dt>签到状态</dt><dd :class="{ 'is-done': checked }">{{ checked ? '已签到' : '未签到' }}</dd></div>
        <div v-if="checked"><dt>签到时间</dt><dd>{{ dateTime(enrollment.checkedInAt) }}</dd></div>
        <div v-if="checked"><dt>签到方式</dt><dd>{{ checkInMethodLabel(enrollment.checkInMethod) }}</dd></div>
      </dl>
    </div>
  </dialog>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import {
  useActivityStore,
  activityStatus,
  reviewStatusOf,
  formatActivityTime
} from '../stores/activityStore'

const props = defineProps({ activityId: { type: Number, required: true } })
const emit = defineEmits(['close'])

const store = useActivityStore()
const panel = ref(null)
const qrSrc = ref('')
const qrError = ref('')
const qrLoading = ref(false)
const now = ref(Date.now())
let renderSeq = 0
let clockTimer = 0

const activity = computed(() => store.activities.value.find(item => item.id === props.activityId) || null)
const enrollment = computed(() =>
  store.enrollments.value.find(item => item.activityId === props.activityId) || null
)
const checked = computed(() => !!enrollment.value?.checkedInAt)

// 凭证由 store 统一生成；这里只负责把凭证原样编码为二维码，绝不读取或拼接姓名、手机号。
const qrText = computed(() => {
  try {
    return typeof store.attendanceQr === 'function' ? store.attendanceQr(props.activityId) || '' : ''
  } catch (error) {
    console.error('读取签到凭证失败', error)
    return ''
  }
})

const status = computed(() => {
  now.value // 读取时钟，跨过活动开始/结束时间时自动更新
  return activity.value ? activityStatus(activity.value) : 'ended'
})

const canShowQr = computed(() =>
  !!activity.value && !!enrollment.value && reviewStatusOf(activity.value) === 'approved'
)

const stateMessage = computed(() => {
  const act = activity.value
  if (!act) return '活动不存在或已被移除。'
  if (reviewStatusOf(act) !== 'approved') return '只有审核通过的活动才支持签到。'
  if (!enrollment.value) return '仅已报名用户可以出示签到码，请先完成报名。'
  if (status.value === 'upcoming') return '活动尚未开始，可提前展示此码；活动开始后凭此码签到。'
  if (status.value === 'ongoing') {
    return checked.value ? '你已完成签到，无需再次出示此码。' : '活动进行中，请向工作人员出示此码完成签到。'
  }
  return checked.value ? '活动已结束，你已完成签到。' : '活动已结束，已无法签到。'
})

function dateTime(ts) {
  if (!ts) return '—'
  return new Date(ts).toLocaleString('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
  })
}

function checkInMethodLabel(method) {
  if (method === 'qr') return '扫码签到'
  if (method === 'manual') return '手动签到'
  if (method === 'simulated') return '模拟签到'
  return '已签到'
}

async function renderQr(text) {
  const seq = ++renderSeq
  qrError.value = ''
  if (!text) {
    qrSrc.value = ''
    qrLoading.value = false
    return
  }
  qrLoading.value = true
  try {
    const mod = await import('qrcode')
    const QRCode = mod.default || mod
    const url = await QRCode.toDataURL(text, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 480,
      color: { dark: '#261a1cff', light: '#ffffffff' }
    })
    if (seq !== renderSeq) return
    qrSrc.value = url
  } catch (error) {
    console.error('生成签到二维码失败', error)
    if (seq !== renderSeq) return
    qrSrc.value = ''
    qrError.value = '签到码生成失败，请关闭后重新打开。'
  } finally {
    if (seq === renderSeq) qrLoading.value = false
  }
}

watch(qrText, text => { renderQr(text) }, { immediate: true })

onMounted(() => {
  if (panel.value && !panel.value.open) panel.value.showModal()
  clockTimer = window.setInterval(() => { now.value = Date.now() }, 10000)
})

function closePanel() {
  if (panel.value?.open) panel.value.close()
  else emit('close')
}

onBeforeUnmount(() => {
  renderSeq += 1
  window.clearInterval(clockTimer)
})
</script>

<style scoped>
:global(body:has(dialog.attendance-ticket[open])) { overflow: hidden; }

.attendance-ticket {
  width: min(440px, 92vw);
  max-width: none;
  max-height: 90dvh;
  margin: auto;
  padding: 0;
  border: 1px solid var(--line);
  border-radius: 22px;
  background: var(--paper);
  color: var(--ink);
  box-shadow: 0 24px 80px #1a0d0a45;
  overflow: hidden;
  text-align: left;
  font-size: 14px;
}

.attendance-ticket[open] { display: flex; flex-direction: column; }
.attendance-ticket::backdrop { background: #21171978; backdrop-filter: blur(4px); }

.ticket-header {
  flex: none;
  padding: 18px 22px 15px;
  border-bottom: 1px solid var(--line);
  background: linear-gradient(135deg, var(--tint), var(--paper));
}

.ticket-topline {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.ticket-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--accent);
  font-size: 12px;
  font-weight: 750;
  letter-spacing: .08em;
}

.ticket-close {
  display: grid;
  place-items: center;
  flex: none;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--soft);
  color: var(--muted);
  cursor: pointer;
  box-shadow: none;
}

.ticket-close:hover { color: var(--accent); }

.ticket-header h2 {
  margin: 8px 0 6px;
  color: var(--ink);
  font: 800 21px/1.4 var(--serif);
  overflow-wrap: anywhere;
}

.ticket-meta {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 3px 0 0;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.ticket-meta :deep(.app-icon) { margin-top: 2px; flex: none; color: var(--accent); }

.ticket-body {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  min-height: 0;
  padding: 16px 22px 22px;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.ticket-state {
  width: 100%;
  margin: 0;
  padding: 10px 12px;
  border-radius: 11px;
  background: var(--soft);
  color: var(--ink);
  font-size: 12.5px;
  line-height: 1.6;
  text-align: center;
  overflow-wrap: anywhere;
}

.ticket-state.is-done { background: var(--tint); color: var(--accent); font-weight: 650; }

/* 二维码必须保持高对比度，因此即使在深色主题下也使用白底深码。 */
.ticket-code {
  flex: none;
  width: min(300px, 68vw);
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: 18px;
  background: #ffffff;
  box-shadow: 0 8px 24px rgba(50, 28, 31, .08);
}

.ticket-code img {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 1 / 1;
  border-radius: 4px;
  image-rendering: pixelated;
}

.ticket-hint {
  width: 100%;
  margin: 0;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.65;
  text-align: center;
  overflow-wrap: anywhere;
}

.ticket-empty {
  width: 100%;
  padding: 26px 12px;
  border: 1px dashed var(--line);
  border-radius: 13px;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.6;
  text-align: center;
}

.ticket-status {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px 12px;
  width: 100%;
  margin: 2px 0 0;
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--soft);
}

.ticket-status div { min-width: 0; }
.ticket-status dt { margin: 0 0 3px; color: var(--muted); font-size: 11px; }
.ticket-status dd {
  margin: 0;
  color: var(--ink);
  font-size: 13px;
  font-weight: 650;
  line-height: 1.5;
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}
.ticket-status dd.is-done { color: var(--accent); }

@media (max-width: 560px) {
  .attendance-ticket {
    width: 100%;
    max-height: 92dvh;
    margin: auto 0 0;
    padding-bottom: env(safe-area-inset-bottom, 0px);
    border-radius: 20px 20px 0 0;
  }
  .ticket-header { padding: 14px 16px 12px; }
  .ticket-body { padding: 14px 16px 18px; }
  .ticket-status { grid-template-columns: 1fr; }
  .ticket-code { width: min(260px, 72vw); }
}

@media (prefers-reduced-motion: no-preference) {
  .attendance-ticket[open] { animation: ticket-rise .22s var(--ease-out); }
  @keyframes ticket-rise { from { opacity: 0; transform: translateY(14px); } }
}
</style>
