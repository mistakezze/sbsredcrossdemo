<template>
  <component
    :is="embedded ? 'section' : 'dialog'"
    ref="panel"
    class="roster"
    :class="{ 'is-scanning': scannerOpen, embedded }"
    aria-labelledby="roster-title"
    @close="emit('close')"
  >
    <template v-if="allowed">
      <header>
        <div v-if="!embedded" class="heading">
          <AppIcon name="users" size="22" />
          <h2 id="roster-title">报名名单</h2>
          <button class="close" aria-label="关闭报名名单" @click="panel.close()"><AppIcon name="x" size="20" /></button>
        </div>
        <template v-if="embedded">
          <span class="live-label">进行中</span>
          <h2 id="roster-title">{{ activity.title }}</h2>
        </template>
        <h3 v-else>{{ activity.title }}</h3>
        <p>{{ schedule }} · {{ activity.venue }}</p>
      </header>

      <section class="summary">
        <div v-if="!embedded">
          <strong>{{ people.length }}</strong> 条报名记录
          <span>名额已用 {{ enrolledCount(activityId) }} / {{ activity.capacity }}</span>
        </div>
        <div class="attendance-bar">
          <div class="attendance-total">
            <span class="attendance-label">已签到</span>
            <strong data-testid="attendance-count">{{ checkedInCount }}</strong>
            <span class="attendance-of">/ {{ people.length }} 人</span>
            <span v-if="embedded" class="remaining">待签到 {{ people.length - checkedInCount }} 人</span>
          </div>
          <button
            v-if="canCheckIn"
            type="button"
            class="scan-entry"
            data-testid="scan-ticket"
            :aria-expanded="scannerOpen"
            aria-controls="attendance-scanner"
            @click="toggleScanner"
          >
            <AppIcon name="scan" size="18" /> {{ scannerOpen ? '收起扫码' : '扫码签到' }}
          </button>
        </div>
        <progress v-if="embedded && people.length" :value="checkedInCount" :max="people.length" aria-label="签到进度" />
        <input v-if="people.length" v-model.trim="query" type="search" aria-label="搜索报名人员"
          placeholder="搜索姓名、昵称或手机号" autocomplete="off">
        <p v-if="!embedded && attendanceRule" class="attendance-rule">{{ attendanceRule }}</p>
      </section>

      <AttendanceScanner
        v-if="scannerOpen"
        id="attendance-scanner"
        :feedback="scanFeedback"
        :feedback-type="scanFeedbackType"
        @detected="handleScan"
        @close="closeScanner"
      />

      <p v-if="notice" class="notice is-ok" role="status">
        <AppIcon name="check" size="15" /> {{ notice }}
      </p>
      <p v-else-if="error" class="notice is-error" role="alert">
        <AppIcon name="alert" size="15" /> {{ error }}
      </p>

      <div class="people">
        <details v-for="person in results" :key="person.id">
          <summary>
            <UserAvatar class="roster-avatar" :account-key="person.roleKey" :size="38" />
            <div class="person">
              <b>{{ person.fullName || person.nickname }}</b>
              <small>{{ person.fullName ? '昵称 · ' + person.nickname : '未填写报名姓名' }}{{ person.simulated ? ' · 模拟报名' : '' }}</small>
            </div>
            <div class="when">
              <span>{{ masked(person.phone) }}</span>
              <small>{{ person.registeredAt }}</small>
              <small v-if="person.checkedInAt" class="checked-line">签到 {{ person.checkedInAtText }}</small>
            </div>
            <button
              v-if="canCheckIn && !person.checkedInAt"
              type="button"
              class="manual-check"
              data-testid="manual-checkin"
              :aria-label="'为 ' + (person.fullName || person.nickname) + ' 手动签到'"
              @click.stop.prevent="manualCheckIn(person)"
            >
              手动签到
            </button>
            <span v-else-if="person.checkedInAt" class="checked-actions">
              <span class="checked-chip"><AppIcon name="check" size="12" /> 已签到</span>
              <button v-if="canCheckIn" type="button" class="undo-check" data-testid="undo-checkin"
                :aria-label="'撤销' + (person.fullName || person.nickname) + '的签到'"
                @click.stop.prevent="requestUndo(person)">撤销签到</button>
            </span>
            <AppIcon class="roster-chevron" name="chevronDown" size="17" />
          </summary>
          <dl>
            <div><dt>报名姓名</dt><dd>{{ person.fullName || '未填写' }}</dd></div>
            <div><dt>手机号码</dt><dd>{{ person.phone || '未填写' }}</dd></div>
            <div><dt>紧急联系人</dt><dd>{{ person.emergencyContact || '未填写' }}</dd></div>
            <div><dt>紧急联系电话</dt><dd>{{ person.emergencyPhone || '未填写' }}</dd></div>
            <div><dt>报名时间</dt><dd>{{ person.registeredAt || '未记录' }}</dd></div>
            <div><dt>同意须知时间</dt><dd>{{ person.agreedAt || '未记录' }}</dd></div>
            <div><dt>签到状态</dt><dd>{{ person.checkedInAt ? '已签到' : '未签到' }}</dd></div>
            <div><dt>签到时间</dt><dd>{{ person.checkedInAt ? person.checkedInAtText : '—' }}</dd></div>
            <div><dt>签到方式</dt><dd>{{ person.checkedInAt ? person.checkInMethodText : '—' }}</dd></div>
            <div><dt>签到操作人</dt><dd>{{ person.checkedInAt ? (person.checkedInByText || '未记录') : '—' }}</dd></div>
            <div class="notes"><dt>参与备注</dt><dd>{{ person.notes || '无' }}</dd></div>
          </dl>
        </details>
        <div v-if="!results.length" class="empty">
          <AppIcon name="clipboard" size="34" />
          <h3>{{ people.length ? '没有找到匹配的报名人员' : '暂无报名记录' }}</h3>
          <button v-if="people.length" @click="query = ''">清空搜索</button>
          <p v-else>提交报名后，人员信息会显示在这里。</p>
        </div>
      </div>

      <footer>
        <p>{{ query ? '仅导出搜索结果。' : '' }}导出含完整联系方式与签到记录，请妥善保管。</p>
        <button class="export" :disabled="busy || !results.length" @click="download">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>
          </svg>
          {{ busy ? '正在导出…' : '导出 Excel（' + results.length + '）' }}
        </button>
      </footer>
      <dialog v-if="undoTarget" ref="undoDialog" class="undo-dialog" aria-labelledby="undo-title"
        aria-describedby="undo-description" @close.stop="undoTarget = null">
        <h2 id="undo-title">撤销签到？</h2>
        <p>{{ activity.title }}</p>
        <div class="undo-person">
          <strong>{{ undoTarget.fullName || undoTarget.nickname }}</strong>
          <span>{{ masked(undoTarget.phone) }}</span>
          <small>{{ undoTarget.checkInMethodText }} · {{ undoTarget.checkedInAtText }}</small>
        </div>
        <p id="undo-description">报名资料会保留。请在活动结束前重新签到，否则该用户将无法评价本场活动。</p>
        <div class="undo-buttons">
          <button type="button" autofocus @click="undoDialog.close()">取消</button>
          <button type="button" class="undo-confirm" @click="confirmUndo">确认撤销</button>
        </div>
      </dialog>
    </template>
  </component>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useActivityStore, activityStatus, reviewStatusOf } from '../stores/activityStore'
import { nicknameOf } from '../stores/profileStore'
import { useUserStore } from '../stores/userStore'
import UserAvatar from './UserAvatar.vue'
import AttendanceScanner from './AttendanceScanner.vue'

const props = defineProps({ activityId:{ type:Number, required:true }, embedded:Boolean })
const emit = defineEmits(['close'])
const store = useActivityStore()
const { activities, canViewRoster, enrollmentsOf, enrolledCount } = store
const { getRole } = useUserStore()
const panel = ref(null)
const undoDialog = ref(null)
const undoTarget = ref(null)
const query = ref('')
const busy = ref(false)
const error = ref('')
const notice = ref('')
const scannerOpen = ref(false)
const scanFeedback = ref('')
const scanFeedbackType = ref('error')
let noticeTimer = 0

const now = ref(Date.now())
const refreshNow = () => { now.value = Date.now() }
const clockTimer = window.setInterval(refreshNow, 10000)
document.addEventListener('visibilitychange', refreshNow)
window.addEventListener('focus', refreshNow)

const statusOf = (value) => {
  now.value // 读取时钟以建立响应式依赖
  return activityStatus(value)
}

const activity = computed(() => activities.value.find(a => a.id === props.activityId))
const allowed = computed(() => canViewRoster(props.activityId))
const canCheckIn = computed(() =>
  allowed.value &&
  !!activity.value &&
  reviewStatusOf(activity.value) === 'approved' &&
  statusOf(activity.value) === 'ongoing'
)

const attendanceRule = computed(() => {
  if (!activity.value) return ''
  if (reviewStatusOf(activity.value) !== 'approved') return '活动尚未审核通过，暂不能签到。'
  const status = statusOf(activity.value)
  if (status === 'upcoming') return '活动尚未开始，开始后可由管理员或本场发布者扫码或手动签到。'
  if (status === 'ended') return '活动已结束，不再接受签到。'
  return '活动进行中，管理员或本场发布者可办理签到，也可撤销误签。'
})

onMounted(() => {
  if (props.embedded) return
  if (allowed.value) panel.value.showModal()
  else emit('close')
})
watch(allowed, valid => { if (!valid && !props.embedded) panel.value?.close() })
watch(canCheckIn, valid => {
  if (!valid) {
    closeScanner()
    undoDialog.value?.close()
  }
})

onBeforeUnmount(() => {
  window.clearInterval(clockTimer)
  window.clearTimeout(noticeTimer)
  document.removeEventListener('visibilitychange', refreshNow)
  window.removeEventListener('focus', refreshNow)
})

function dateTime(ts) {
  if (!ts) return ''
  return new Date(ts).toLocaleString('zh-CN', {
    year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit'
  })
}

function checkInMethodLabel(method) {
  if (method === 'qr') return '扫码签到'
  if (method === 'manual') return '手动签到'
  if (method === 'simulated') return '模拟签到'
  return '已签到'
}

function operatorLabel(value) {
  if (!value) return ''
  const text = String(value)
  if (text === 'simulated' || text === 'system') return '系统模拟'
  return getRole(text)?.name || text
}

const schedule = computed(() => dateTime(activity.value.startTime) + ' 至 ' + dateTime(activity.value.endTime))
const masked = phone => phone ? phone.slice(0, 3) + ' **** ' + phone.slice(-4) : '未填写手机号'
const people = computed(() => enrollmentsOf(props.activityId)
  .sort((a, b) => a.timestamp - b.timestamp)
  .map(row => ({
    ...row,
    nickname:nicknameOf(row.roleKey, '未知账号'),
    registeredAt:dateTime(row.timestamp),
    agreedAt:dateTime(row.consentedAt),
    checkedInAtText:dateTime(row.checkedInAt),
    checkInMethodText:checkInMethodLabel(row.checkInMethod),
    checkedInByText:operatorLabel(row.checkedInBy)
  })))
const checkedInCount = computed(() => people.value.filter(person => person.checkedInAt).length)
const results = computed(() => {
  const term = query.value.toLowerCase().replace(/\s/g, '')
  return people.value.filter(row => [row.fullName, row.nickname, row.phone]
    .some(value => value?.toLowerCase().replace(/\s/g, '').includes(term)))
})

function setNotice(message) {
  notice.value = message
  error.value = ''
  window.clearTimeout(noticeTimer)
  noticeTimer = window.setTimeout(() => { notice.value = '' }, 3600)
}
function setError(message) {
  error.value = message
  notice.value = ''
}

function toggleScanner() {
  if (!canCheckIn.value) return
  if (scannerOpen.value) {
    closeScanner()
    return
  }
  error.value = ''
  scanFeedback.value = ''
  scanFeedbackType.value = 'error'
  scannerOpen.value = true
  nextTick(() => {
    document.getElementById('attendance-scanner')?.scrollIntoView({ block: 'nearest' })
  })
}

function closeScanner() {
  scannerOpen.value = false
  scanFeedback.value = ''
  scanFeedbackType.value = 'error'
}

function handleScan(rawText) {
  if (!canCheckIn.value) {
    scanFeedback.value = attendanceRule.value || '当前不可签到。'
    scanFeedbackType.value = 'error'
    return
  }
  let result = null
  try {
    result = typeof store.checkInQr === 'function'
      ? store.checkInQr(props.activityId, rawText)
      : null
  } catch (err) {
    console.error('扫码签到失败', err)
  }
  if (result?.ok && props.embedded) {
    scanFeedback.value = '签到成功，可以继续扫描下一位。'
    scanFeedbackType.value = 'ok'
  } else if (result?.ok) {
    closeScanner()
    setNotice(result.message || '扫码签到成功')
  } else {
    scanFeedback.value = result?.message || '扫码签到未能完成，请确认二维码属于本场活动、报名人已报名且活动正在进行。'
    scanFeedbackType.value = 'error'
  }
}

function manualCheckIn(person) {
  if (!canCheckIn.value) return
  let result = null
  try {
    result = typeof store.checkInManual === 'function'
      ? store.checkInManual(props.activityId, person.id)
      : null
  } catch (err) {
    console.error('手动签到失败', err)
  }
  if (result?.ok) {
    setNotice(result.message || `已为 ${person.fullName || person.nickname} 完成签到`)
  } else {
    setError(result?.message || '手动签到未能完成，请刷新名单后重试。')
  }
}

async function requestUndo(person) {
  if (!canCheckIn.value || !person.checkedInAt) return
  // 停止连续扫码，避免撤销后镜头内的同一码被立即重新识别。
  closeScanner()
  undoTarget.value = person
  await nextTick()
  undoDialog.value?.showModal()
}

function confirmUndo() {
  const person = undoTarget.value
  const result = store.undoCheckIn(props.activityId, person.id, person.checkedInAt)
  undoDialog.value.close()
  if (result.ok) setNotice(`已撤销${person.fullName || person.nickname}的签到，报名已保留。`)
  else setError(result.message)
}

const panelVisible = () => panel.value && (props.embedded || panel.value.open)

async function download() {
  if (!allowed.value || busy.value || !results.value.length) return
  busy.value = true
  error.value = ''
  try {
    const { rosterWorkbook } = await import('../utils/rosterWorkbook')
    if (!allowed.value || !results.value.length || !panelVisible()) return
    const rows = results.value
    const title = activity.value.title.replace(/[\\/:*?"<>|]/g, '_').slice(0, 65)
    const blob = await rosterWorkbook(activity.value, rows, schedule.value)
    if (!allowed.value || !panelVisible()) return
    if (rows !== results.value) {
      setError('名单已更新，请重新导出。')
      return
    }
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = title + '_报名名单' + (query.value ? '_筛选结果' : '') + '.xlsx'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  } catch {
    setError('无法生成表格，请刷新后重试。')
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
:global(body:has(.roster[open])) {overflow:hidden}
.roster {
  --pad:26px; width:min(700px,94vw); max-width:none; max-height:88dvh; margin:auto; padding:0;
  background:var(--paper); color:var(--ink); border:1px solid var(--line); border-radius:20px;
  box-shadow:0 24px 90px #170e1040; overflow:hidden; font-size:14px; text-align:left;
}
.roster[open] {display:flex; flex-direction:column}
.roster.is-scanning[open] {display:block; overflow-y:auto; overscroll-behavior:contain}
.roster::backdrop {background:#23171777; backdrop-filter:blur(4px)}
header,.summary,footer {padding:18px var(--pad)}
header {background:linear-gradient(120deg,var(--soft),var(--paper)); border-bottom:1px solid var(--line); flex:none}
.summary {flex:none}
footer {flex:none}
.heading,summary,footer,.export {display:flex; align-items:center; gap:10px}
.heading {color:var(--accent)}
h2,h3,p,dd,dl {margin:0; overflow-wrap:anywhere}
h2 {font:800 24px/1.4 var(--serif); color:var(--ink)}
h3 {font:700 18px/1.5 var(--serif); margin-top:9px}
p,small {display:block; color:var(--muted); font-size:13px; line-height:1.6}
p {margin-top:4px}
button {background:transparent; color:var(--accent); border:0; padding:0; cursor:pointer; box-shadow:none; font-size:14px}
.close {display:grid; place-items:center; margin-left:auto; width:36px; height:36px; border-radius:50%; background:var(--soft)}
.summary {padding-block:13px}
.summary strong {font:700 21px/1.3 var(--serif); color:var(--accent)}
.summary span {margin-left:12px; color:var(--muted); font-size:13px}
input {width:100%; height:42px; border:1px solid var(--line); border-radius:9px; background:var(--canvas); color:var(--ink); padding:0 12px; font-size:16px; margin-top:12px}
.attendance-bar {display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px 12px; margin-top:12px; padding:9px 12px; border:1px solid var(--line); border-radius:11px; background:var(--soft)}
.attendance-total {display:flex; align-items:baseline; flex-wrap:wrap; gap:5px; white-space:nowrap}
.summary .attendance-label,.summary .attendance-of {margin-left:0; font-size:12px}
.summary .attendance-total strong {font:700 22px/1.25 var(--serif); color:var(--accent); font-variant-numeric:tabular-nums}
.scan-entry {display:inline-flex; align-items:center; justify-content:center; gap:6px; flex:none; min-height:38px; padding:0 14px; border-radius:10px; background:var(--jujube); color:var(--on-wine); font-size:13px; font-weight:700}
.scan-entry:hover {filter:brightness(1.08)}
.scan-entry[aria-expanded=true] {background:var(--soft); color:var(--accent)}
.attendance-rule {margin:7px 0 0; color:var(--muted); font-size:12px; line-height:1.55}
.notice {display:flex; align-items:flex-start; gap:6px; flex:none; margin:0 var(--pad) 10px; padding:9px 11px; border:1px solid var(--line); border-radius:10px; font-size:12.5px; line-height:1.55; overflow-wrap:anywhere}
.notice.is-ok {background:var(--tint); color:var(--accent)}
.notice.is-error {background:var(--soft); color:var(--accent)}
.people {flex:1 1 auto; overflow:auto; overscroll-behavior:contain; padding:0 var(--pad); min-height:96px}
.roster.is-scanning .people {flex:0 0 auto; overflow:visible}
details {border-top:1px solid var(--line)}
summary {cursor:pointer; list-style:none; padding:15px 0}
summary::-webkit-details-marker {display:none}
summary:hover b,.empty svg {color:var(--accent)}
summary>svg {flex:none; color:var(--muted)}
details[open] summary>svg {transform:rotate(180deg)}
.person {min-width:0; overflow-wrap:anywhere}
.person b {font-size:16px}
.when {margin-left:auto; flex:none; text-align:right; font-variant-numeric:tabular-nums}
.when .checked-line {color:var(--accent); font-weight:600}
.manual-check {flex:none; min-height:30px; padding:4px 8px; border-radius:7px; background:var(--tint); color:var(--accent); font-size:11.5px; font-weight:700; line-height:1.4; white-space:nowrap}
.manual-check:hover {box-shadow:inset 0 0 0 1px var(--accent)}
.checked-actions {display:flex; flex:none; align-items:center; gap:8px}
.undo-check {min-height:36px; padding:0 5px; color:var(--muted); font-size:13px; white-space:nowrap}
.undo-check:hover,.undo-check:focus-visible {color:var(--accent); text-decoration:underline}
.undo-dialog {width:min(380px,92vw); margin:auto; padding:22px; background:var(--paper); color:var(--ink); border:1px solid var(--line); border-radius:18px; box-shadow:0 18px 72px #180b1130}
.undo-dialog::backdrop {background:#21131877; backdrop-filter:blur(3px)}
.undo-dialog h2 {font-size:21px}
.undo-person {display:flex; align-items:baseline; flex-wrap:wrap; gap:4px 10px; margin:16px 0 10px; padding:12px; background:var(--soft); border-radius:10px; overflow-wrap:anywhere}
.undo-person span {font-size:13px; color:var(--muted)}
.undo-person small {width:100%}
.undo-buttons {display:flex; gap:10px; margin-top:20px}
.undo-buttons button {flex:1; min-height:42px; background:var(--soft); color:var(--ink); border-radius:9px; font-weight:600}
.undo-buttons .undo-confirm {background:var(--jujube); color:var(--on-wine)}
.checked-chip {display:inline-flex; align-items:center; gap:3px; flex:none; padding:3px 7px; border-radius:999px; background:var(--tint); color:var(--accent); font-size:11px; font-weight:700; white-space:nowrap}
dl {display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px; background:var(--soft); padding:18px; margin-bottom:16px; border-radius:12px}
dt {color:var(--muted); font-size:12px; margin-bottom:4px}
dd {line-height:1.5; white-space:pre-wrap}
.notes {grid-column:1/-1}
.empty {text-align:center; padding:22px 0 30px}
.empty button {padding:8px}
footer {border-top:1px solid var(--line); justify-content:space-between; padding-block:14px}
footer p {margin:0; font-size:12px}
[role=alert] {color:var(--accent)}
.export {flex:none; background:var(--jujube); color:white; font-weight:700; padding:12px 15px; border-radius:10px; justify-content:center}
.export:disabled {opacity:.5; cursor:default}
.roster.embedded {
  width:100%; max-height:none; margin:0; border-radius:16px; padding:0;
  box-shadow:0 6px 24px #41291c08;
}
.embedded header {background:var(--paper); border:0; padding-bottom:0}
.live-label {display:inline-flex; align-items:center; gap:7px; font-size:13px; color:var(--muted); margin-bottom:6px}
.live-label::before {content:""; background:#359569; width:8px; height:8px; border-radius:50%}
.embedded .attendance-bar {background:none; border:0; padding:0; margin:0}
.embedded .attendance-total {gap:7px}
.embedded .remaining {margin:0 0 0 6px; padding-left:12px; border-left:1px solid var(--line)}
.embedded progress {display:block; width:100%; height:5px; margin:12px 0 4px; border:0;
  appearance:none; background:var(--line); border-radius:6px; overflow:hidden}
.embedded progress::-webkit-progress-bar {background:var(--line)}
.embedded progress::-webkit-progress-value {background:var(--accent)}
.embedded progress::-moz-progress-bar {background:var(--accent)}
.embedded .people {overflow:visible}
.embedded .scan-entry {min-height:42px; font-size:15px; padding-inline:20px}
.embedded .manual-check {min-height:38px; padding-inline:14px; font-size:14px}
.embedded .checked-chip {font-size:13px; padding:6px 10px}
.embedded .notice {scroll-margin-top:90px}
@media(max-width:580px){
  .roster {--pad:16px; width:100%; max-height:92dvh; border-radius:18px 18px 0 0; margin:auto 0 0; padding-bottom:env(safe-area-inset-bottom,0px)}
  header {padding-block:12px}
  h2 {font-size:21px}
  h3 {font-size:16px}
  .when small {font-size:11px}
  summary {
    display:grid; grid-template-columns:38px minmax(0,1fr) auto;
    grid-template-areas:"avatar person chevron" "avatar when when" "avatar action action";
    align-items:center; gap:4px 8px;
  }
  .roster-avatar {grid-area:avatar; align-self:start}
  .person {grid-area:person}
  .when {grid-area:when; display:flex; flex-wrap:wrap; align-items:baseline; gap:2px 8px; margin-left:0; text-align:left}
  .manual-check,.checked-actions {grid-area:action; justify-self:start}
  .embedded .checked-actions {flex-direction:column; gap:0}
  .roster-chevron {grid-area:chevron}
  dl {padding:12px; gap:12px; font-size:13px}
  footer {flex-direction:column; align-items:stretch}
  .attendance-bar {padding:8px 10px}
  .embedded .scan-entry {flex:1 0 100%}
  .embedded .attendance-total {width:100%}
  .embedded .remaining {margin-left:auto; border:0; padding:0}
  .embedded summary {grid-template-columns:32px minmax(0,1fr) auto; grid-template-areas:"avatar person action" "avatar when action"}
  .embedded .roster-chevron,.embedded .when small:not(.checked-line) {display:none}
  .embedded .manual-check {font-size:13px; padding-inline:10px}
  .embedded .when {font-size:12px}
}
@media(max-height:560px){
  .roster[open] {display:block; overflow:auto}
  .people {overflow:visible}
}
@media(prefers-reduced-motion:no-preference){
  .roster[open] {animation:roster-in .24s var(--ease-out)}
  @keyframes roster-in {from{opacity:0;transform:translateY(16px)}}
}
</style>
