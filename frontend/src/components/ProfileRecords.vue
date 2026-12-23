<template>
  <div class="totals">
    <button v-for="item in sections" :key="item.key" type="button" aria-haspopup="dialog" @click="open(item)">
      <strong>{{ item.rows.length }}</strong>
      <span>{{ item.title }}<AppIcon name="chevronRight" size="13" /></span>
    </button>
  </div>
  <dialog v-if="section" ref="dialog" class="records" aria-labelledby="records-title" @close="close" @cancel="escape">
    <header>
      <div class="heading">
        <span class="emblem"><AppIcon :name="section.icon" size="22" /></span>
        <h2 id="records-title">{{ section.title }}</h2>
        <span class="count">{{ section.rows.length }}</span>
        <button class="close" aria-label="关闭记录" @click="dialog.close()"><AppIcon name="x" size="21" /></button>
      </div>
      <div v-if="section.key === 'reviews' && !target" class="filters">
        <button v-for="(label, key) in filters" :key="key" :aria-pressed="filter === key" @click="setFilter(key)">
          {{ label }} {{ count(key) }}
        </button>
      </div>
    </header>

    <p v-if="notice" class="notice" role="status"><AppIcon name="check" size="16" />{{ notice }}</p>
    <div v-show="!target" ref="list" class="list">
      <article v-for="row in visibleRows" :key="row.key">
        <div class="meta">
          <span>{{ row.label }}</span>
          <time>{{ row.type === 'signup' ? '报名于 ' : '' }}{{ dateTime(row.record.timestamp) || row.record.checkinTime }}</time>
        </div>
        <h3>{{ row.title }}</h3>
        <template v-if="row.type === 'visit'">
          <p v-if="row.record.location"><AppIcon name="pin" size="14" /> {{ row.record.location }}</p>
          <p class="text">{{ row.record.note || '尚未填写参观笔记' }}</p>
        </template>
        <template v-else-if="row.type === 'signup'">
          <p v-if="row.activity"><AppIcon name="calendar" size="14" /> {{ dateTime(row.activity.startTime) }} 开始</p>
          <p v-if="row.activity"><AppIcon name="pin" size="14" /> {{ row.activity.venue }}</p>
          <div class="signup-attendance" :class="{ 'is-checked': row.record.checkedInAt }">
            <span class="signup-attendance-state">
              <AppIcon :name="row.record.checkedInAt ? 'check' : 'ticket'" size="14" />
              {{ row.record.checkedInAt ? '已签到' : '未签到' }}
            </span>
            <span v-if="row.record.checkedInAt" class="signup-attendance-meta">
              {{ dateTime(row.record.checkedInAt) }} · {{ checkInMethodLabel(row.record.checkInMethod) }}
            </span>
            <span v-else-if="row.status === 'ongoing'" class="signup-attendance-meta">活动进行中，凭签到码签到</span>
            <span v-else-if="row.status === 'upcoming'" class="signup-attendance-meta">活动开始后凭签到码签到</span>
            <span v-else class="signup-attendance-meta">活动已结束，未签到</span>
          </div>
          <p v-if="row.record.checkedInAt && row.record.checkedInBy" class="signup-by">
            签到操作人　{{ operatorLabel(row.record.checkedInBy) }}
          </p>
          <p v-if="row.record.checkedInAt" class="signup-lock">
            <AppIcon name="lock" size="13" /> 已签到，报名不可取消或删除。
          </p>
          <button
            v-if="row.ticket"
            type="button"
            class="ticket-button"
            data-testid="show-ticket"
            @click="openTicket(row)"
          >
            <AppIcon name="ticket" size="15" /> 出示签到码
          </button>
          <details>
            <summary>报名信息</summary>
            <p>姓名　{{ row.record.fullName || '未填写' }}</p>
            <p>手机　{{ mask(row.record.phone) }}</p>
            <p v-if="row.record.emergencyContact">紧急联系人　{{ row.record.emergencyContact }}</p>
            <p v-if="row.record.emergencyPhone">紧急联系电话　{{ mask(row.record.emergencyPhone) }}</p>
            <p v-if="row.record.notes">备注　{{ row.record.notes }}</p>
            <p v-if="row.record.checkedInAt">
              签到信息　{{ dateTime(row.record.checkedInAt) }} · {{ checkInMethodLabel(row.record.checkInMethod) }}
            </p>
          </details>
        </template>
        <template v-else>
          <StarRating :model-value="row.record.rating" readonly size="small" show-value />
          <p v-if="row.record.content" class="text">{{ row.record.content }}</p>
          <p v-if="row.lockNote" class="review-rule">{{ row.lockNote }}</p>
        </template>
        <div class="record-actions">
          <router-link v-if="row.type === 'visit'" :to="'/checkins/' + row.record.locationId">查看详情</router-link>
          <button v-if="row.edit" class="edit" @click="begin(row, 'edit', $event)">{{ row.edit }}</button>
          <button v-if="row.remove" class="remove" @click="begin(row, 'remove', $event)">{{ row.remove }}</button>
        </div>
      </article>
      <div v-if="!visibleRows.length" class="empty">
        <AppIcon :name="section.icon" size="36" />
        <h3>还没有{{ emptyLabel }}</h3>
        <router-link v-if="section.key !== 'reviews' || filter === 'all'" :to="section.path">
          {{ section.link }} <AppIcon name="arrowRight" size="16" />
        </router-link>
        <button v-else @click="setFilter('all')">查看全部评价</button>
      </div>
    </div>

    <form v-if="target" @submit.prevent="apply">
      <div class="editor">
        <h3>{{ action === 'edit' ? target.edit : target.remove }} · {{ target.title }}</h3>
        <p v-if="action === 'remove'">{{ target.warning }}</p>
        <template v-else-if="target.type === 'signup'">
          <EnrollmentDefaults :form="draft" @fill="Object.assign(draft, $event)" />
          <div class="pair">
            <label>真实姓名<input v-model.trim="draft.fullName" required minlength="2" autocomplete="off"></label>
            <label>手机号码<input v-model.trim="draft.phone" required type="tel" inputmode="numeric" maxlength="11" placeholder="11 位手机号码"></label>
            <label>紧急联系人<input v-model.trim="draft.emergencyContact" placeholder="选填"></label>
            <label>紧急联系电话<input v-model.trim="draft.emergencyPhone" type="tel" placeholder="选填"></label>
          </div>
          <label>参与备注<textarea v-model.trim="draft.notes" rows="3"></textarea></label>
          <p>仅在本地保存，请使用演示信息。</p>
        </template>
        <label v-else-if="target.type === 'visit'">参观笔记
          <textarea v-model="draft.note" rows="5" placeholder="记录这次参观的感受"></textarea>
        </label>
        <template v-else>
          <div class="rating">我的评分 <StarRating v-model="draft.rating" size="large" show-value /></div>
          <label>评价内容<textarea v-model.trim="draft.content" rows="5" placeholder="分享你的体验"></textarea></label>
          <p v-if="target.type === 'activity'" class="review-rule">活动结束且本人已报名并完成签到后，方可保存活动评价。</p>
        </template>
        <p v-if="error" role="alert">{{ error }}</p>
      </div>
      <footer>
        <button type="button" @click="back">{{ action === 'edit' ? '取消' : '返回' }}</button>
        <button class="confirm" type="submit">{{ action === 'edit' ? '保存修改' : '确认' + target.remove }}</button>
      </footer>
    </form>
  </dialog>
  <AttendanceTicket
    v-if="ticketActivityId != null"
    :activity-id="ticketActivityId"
    @close="ticketActivityId = null"
  />
</template>

<script setup>
import { computed, ref, shallowRef, nextTick, onBeforeUnmount } from 'vue'
import StarRating from './StarRating.vue'
import EnrollmentDefaults from './EnrollmentDefaults.vue'
import AttendanceTicket from './AttendanceTicket.vue'
import { useUserStore } from '../stores/userStore'
import { nicknameOf } from '../stores/profileStore'
import { useLocationStore } from '../stores/locationStore'
import { useCheckinStore } from '../stores/checkinStore'
import { useReviewStore } from '../stores/reviewStore'
import { useActivityStore, activityStatus, reviewStatusOf, STATUS_META } from '../stores/activityStore'

const { currentRoleKey, getRole, can } = useUserStore()
const { getLocationById } = useLocationStore()
const visits = useCheckinStore()
const places = useReviewStore()
const events = useActivityStore()
const mine = row => row.roleKey === currentRoleKey.value
const recent = (a, b) => (b.record.timestamp || 0) - (a.record.timestamp || 0)
const findEvent = id => events.activities.value.find(item => item.id === id)
const dateTime = ts => ts ? new Date(ts).toLocaleString('zh-CN', {
  year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit'
}) : ''
const mask = phone => phone ? phone.slice(0, 3) + ' **** ' + phone.slice(-4) : '未填写'

// 打开记录弹窗期间跨过活动开始/结束时间也要自动刷新状态和签到入口。
const now = ref(Date.now())
const refreshNow = () => { now.value = Date.now() }
const clockTimer = window.setInterval(refreshNow, 10000)
document.addEventListener('visibilitychange', refreshNow)
window.addEventListener('focus', refreshNow)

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

const ticketActivityId = ref(null)
function openTicket(row) {
  ticketActivityId.value = row.record.activityId
}

// 旧版本留下的活动评价仍要保留展示和删除，但只有当前仍满足“结束 + 本人报名 + 已签到”
// 的用户才能再次保存；其余用户不显示无效的“编辑评价”入口。
function canSaveActivityReview(activityId) {
  const activity = findEvent(Number(activityId))
  if (!activity || reviewStatusOf(activity) !== 'approved' ||
    activityStatus(activity) !== 'ended' || !can('review')) return false
  const enrollment = events.enrollments.value.find(item => item.activityId === Number(activityId))
  return !!enrollment?.checkedInAt
}

const checkins = computed(() => visits.checkins.value.map(record => ({
  type:'visit', key:record.id, record, label:'已打卡',
  title:record.locationName || getLocationById(record.locationId)?.name || '已移除的地点',
  edit:'编辑笔记', remove:'删除打卡', warning:'打卡记录和参观笔记将一起删除，无法恢复。'
})).sort(recent))

const signups = computed(() => {
  now.value // 读取时钟以建立响应式依赖
  return events.enrollments.value.filter(mine).map(record => {
    const activity = findEvent(record.activityId)
    const status = activity && activityStatus(activity)
    const active = !!activity && status !== 'ended'
    const checked = !!record.checkedInAt
    const linkedSimulated = events.myReviewOf(record.activityId, record.roleKey)?.enrollmentId === record.id
    return {
      type:'signup', key:record.id, record, activity, title:activity?.title || '已移除的活动',
      status, label:status ? STATUS_META[status].label : '已移除',
      ticket: !!activity,
      edit:active ? '修改报名信息' : '',
      remove:checked ? '' : active ? '取消报名' : '删除报名记录',
      warning:linkedSimulated
        ? '删除这条报名记录也会删除关联的模拟评价，无法恢复。'
        : checked ? '已签到，报名不可取消。'
        : active ? '取消后将释放你的名额，重新报名时可能已满员。' : '这条报名记录将被删除，已发表的评价会保留。'
    }
  }).sort(recent)
})

function reviewRows(records, type) {
  const place = type === 'place'
  return records.filter(mine).map(record => {
    const eligible = place || canSaveActivityReview(record.activityId)
    return {
      type, key:type + record.id, record, label:place ? '地点评价' : '活动评价',
      title:place ? getLocationById(record.locationId)?.name || '已移除的地点'
        : findEvent(record.activityId)?.title || '已移除的活动',
      edit:eligible ? '编辑评价' : '', remove:'删除评价',
      lockNote:place || eligible ? '' : '该评价为历史记录；当前未满足“已报名并完成签到”，仅可查看或删除。',
      warning:'评分和评价内容将从对应页面移除，无法恢复。'
    }
  })
}
const reviews = computed(() => {
  now.value // 读取时钟以建立响应式依赖
  return [
    ...reviewRows(places.reviews.value, 'place'), ...reviewRows(events.reviews.value, 'activity')
  ].sort(recent)
})

const sections = computed(() => [
  { key:'checkins', title:'地点打卡', icon:'pin', rows:checkins.value, path:'/map', link:'探索地图' },
  { key:'signups', title:'活动报名', icon:'calendar', rows:signups.value, path:'/activities', link:'浏览活动' },
  { key:'reviews', title:'我的评价', icon:'message', rows:reviews.value, path:'/map?view=route', link:'探索地点' }
])
const selected = ref(null)
const section = computed(() => sections.value.find(item => item.key === selected.value))
const filters = { all:'全部', place:'地点', activity:'活动' }
const filter = ref('all')
const count = key => key === 'all' ? reviews.value.length : reviews.value.filter(row => row.type === key).length
const visibleRows = computed(() => section.value.rows.filter(row => filter.value === 'all' || row.type === filter.value))
const emptyLabel = computed(() => selected.value === 'reviews'
  ? (filter.value === 'all' ? '' : filters[filter.value]) + '评价'
  : section.value.title + '记录')

const dialog = ref(null)
const list = ref(null)
const target = shallowRef(null)
const action = ref('')
const draft = ref({})
const error = ref('')
const notice = ref('')
let trigger
let timer
onBeforeUnmount(() => {
  clearTimeout(timer)
  clearInterval(clockTimer)
  document.removeEventListener('visibilitychange', refreshNow)
  window.removeEventListener('focus', refreshNow)
})
function clearAction() {
  target.value = null
  draft.value = {}
  error.value = ''
  notice.value = ''
}
function setFilter(key) {
  filter.value = key
  list.value.scrollTop = 0
}
async function open(item) {
  selected.value = item.key
  filter.value = 'all'
  await nextTick()
  dialog.value.showModal()
}
function close() {
  clearAction()
  selected.value = null
  trigger = null
  ticketActivityId.value = null
}
async function begin(row, mode, event) {
  trigger = event.currentTarget
  notice.value = ''
  target.value = row
  action.value = mode
  draft.value = { ...row.record }
  await nextTick()
  dialog.value.querySelector('form input, form textarea, footer button')?.focus()
}
function back() {
  clearAction()
  nextTick(() => (trigger?.isConnected ? trigger : dialog.value?.querySelector('.close'))?.focus({ preventScroll:true }))
}
function escape(event) {
  if (!target.value) return
  event.preventDefault()
  back()
}

function remove(row) {
  const { id, activityId } = row.record
  if (row.type === 'visit') return visits.removeCheckin(id)
  if (row.type === 'signup') {
    if (row.record.checkedInAt) {
      error.value = '已签到，报名不可取消。'
      return false
    }
    return events.cancelEnroll(activityId, currentRoleKey.value)
  }
  return (row.type === 'place' ? places : events).removeReview(id)
}
function save(row) {
  const data = draft.value
  if (row.type === 'visit') return visits.updateNote(row.record.id, data.note)
  if (row.type === 'signup') {
    if (!/^1\d{10}$/.test(data.phone) || data.fullName.trim().length < 2) {
      error.value = '请填写至少两个字的姓名和 11 位手机号码。'
      return false
    }
    return events.updateEnrollment(row.record.activityId, currentRoleKey.value, data)
  }
  const review = {
    roleKey:currentRoleKey.value, userName:nicknameOf(currentRoleKey.value),
    rating:data.rating, content:data.content
  }
  if (row.type === 'place') return places.addReview(row.record.locationId, review)
  // store 对“原样重复提交”返回 false 以免无意义写入；这里视为保存成功。
  const enrollment = events.enrollments.value.find(item => item.activityId === Number(row.record.activityId))
  const nextName = nicknameOf(currentRoleKey.value, enrollment?.userName || currentRoleKey.value)
  if (data.rating === row.record.rating &&
    (data.content || '').trim() === (row.record.content || '') &&
    nextName === (row.record.userName || '') && canSaveActivityReview(row.record.activityId)) return true
  return events.addReview(row.record.activityId, review)
}
function apply() {
  const row = target.value
  // 列表可能已被其他标签页更新，避免把旧草稿写回已变更的记录。
  if (!section.value.rows.some(item => item.record === row.record)) {
    error.value = '记录已变更，请返回列表重新选择。'
    return
  }
  error.value = ''
  const editing = action.value === 'edit'
  if (!(editing ? save(row) : remove(row))) {
    if (!error.value) {
      if (row.type === 'signup') {
        error.value = editing
          ? '报名信息保存失败，请检查填写内容与活动状态。'
          : '取消或删除报名失败，可能已完成签到或活动状态已变化，请刷新后重试。'
      } else if (row.type === 'activity') {
        error.value = editing
          ? '评价提交失败：只有已报名并完成签到的用户可在活动结束后评价，请刷新后重试。'
          : '删除评价失败，请刷新后重试。'
      } else if (row.type === 'place') {
        error.value = editing ? '评价提交失败，请稍后重试。' : '删除评价失败，请刷新后重试。'
      } else {
        error.value = '操作未完成，请检查记录状态和浏览器存储空间。'
      }
    }
    return
  }
  back()
  notice.value = editing ? '修改已保存' : row.remove === '取消报名' ? '已取消报名' : '记录已删除'
  clearTimeout(timer)
  timer = setTimeout(() => { notice.value = '' }, 2600)
}
</script>

<style scoped>
.totals {margin:20px 0 6px; display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); padding:5px; border-radius:14px; background:var(--soft)}
button {background:none; border:0; box-shadow:none; color:var(--muted); padding:0; font:inherit; cursor:pointer}
.totals button {position:relative; border-radius:10px; padding:11px 0; font-size:13px; transition:background .2s,color .2s}
.totals button+button::before {content:''; position:absolute; inset:18% auto 18% 0; border-left:1px solid var(--line)}
.totals button:hover,.totals button:focus-visible {background:var(--paper); color:var(--accent)}
.totals span,.heading,.record-actions,.filters,footer,.meta,.notice,.rating {display:flex; align-items:center; gap:8px}
.totals span {justify-content:center; gap:2px}
.totals strong {display:block; color:var(--accent); font:700 26px/1.2 var(--serif); margin-bottom:4px}
:global(body:has(dialog.records[open])) {overflow:hidden}
.records {
  --pad:24px; margin:auto; padding:0; border-radius:20px; border:1px solid var(--line);
  width:min(600px,94vw); max-width:none; max-height:88dvh; background:var(--paper); color:var(--ink);
  box-shadow:0 24px 88px #1a0d0a38; font-size:14px; overflow:hidden;
}
.records[open],form {display:flex; flex-direction:column; min-height:0}
.records::backdrop {background:#21171978; backdrop-filter:blur(4px)}
header {padding:18px var(--pad); border-bottom:1px solid var(--line)}
h2,h3,p {margin:0; overflow-wrap:anywhere}
h2 {font:800 23px/1.4 var(--serif)}
.emblem,.close {display:grid; place-items:center; width:36px; height:36px; background:var(--tint); border-radius:50%; color:var(--accent)}
.close {margin-left:auto; color:var(--muted); background:var(--soft)}
.count {color:var(--accent); font:700 19px var(--serif)}
.filters {margin-top:14px}
.filters button,.record-actions button,footer button {padding:9px 14px; border-radius:9px; font-weight:600}
.filters button[aria-pressed=true],.record-actions .edit,.notice {background:var(--tint); color:var(--accent)}
.notice {padding:10px var(--pad)}
.list,.editor {overflow:auto; overscroll-behavior:contain}
.list {padding:0 var(--pad)}
article {padding:20px 0}
article+article {border-top:1px dashed var(--line)}
.meta {justify-content:space-between; color:var(--muted); font-size:12px}
.meta span {border-radius:5px; padding:4px 8px; background:var(--soft); color:var(--accent); font-weight:600}
h3 {font:700 18px/1.5 var(--serif); margin:10px 0 6px}
p,details {color:var(--muted); line-height:1.7; margin-top:6px}
p svg {vertical-align:middle}
.text {white-space:pre-wrap; color:var(--ink)}
.signup-attendance {display:flex; flex-wrap:wrap; align-items:center; gap:6px 10px; margin-top:8px; padding:8px 10px; border:1px solid var(--line); border-radius:10px; background:var(--soft)}
.signup-attendance.is-checked {background:var(--tint)}
.signup-attendance-state {display:inline-flex; align-items:center; gap:4px; color:var(--accent); font-size:12px; font-weight:700}
.signup-attendance-meta {color:var(--muted); font-size:12px; line-height:1.5}
.signup-by {font-size:12px}
.signup-lock {display:flex; align-items:flex-start; gap:5px; color:var(--accent); font-size:12px; line-height:1.5}
.ticket-button {display:inline-flex; align-items:center; justify-content:center; gap:5px; min-height:36px; margin-top:8px; padding:0 12px; border-radius:9px; background:var(--jujube); color:var(--on-wine); font-size:12.5px; font-weight:700; cursor:pointer; box-shadow:none}
.ticket-button:hover {background:var(--jujube); color:var(--on-wine); filter:brightness(1.08)}
.review-rule {font-size:12px; color:var(--muted); line-height:1.55}
summary {cursor:pointer; color:var(--accent); padding:5px 0}
.record-actions,footer {justify-content:flex-end; flex-wrap:wrap; margin-top:12px}
.record-actions a {margin-right:auto; color:var(--accent)}
.record-actions .remove {border:1px solid var(--line)}
.record-actions button:hover,.filters button:hover,.close:hover {background:var(--soft); color:var(--accent)}
.empty {padding:40px 0; text-align:center; color:var(--muted)}
.empty h3 {color:var(--ink)}
.empty a,.empty button {display:inline-flex; gap:6px; align-items:center; padding:12px; color:var(--accent); font-weight:600}
.editor {padding:12px var(--pad) 24px}
.pair {display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); column-gap:14px}
label {display:block; margin-top:16px; font-weight:600}
input,textarea {display:block; width:100%; margin-top:6px; border:1px solid var(--line); padding:10px 12px; border-radius:9px; background:var(--canvas); color:var(--ink); font:400 16px/1.5 sans-serif; box-shadow:none}
textarea {resize:vertical}
.rating {margin-top:14px; gap:12px}
.rating :deep(.star) {padding:6px 3px}
[role=alert] {color:var(--accent)}
footer {padding:14px var(--pad); border-top:1px solid var(--line); margin:0}
footer button {min-height:42px; background:var(--soft); padding-inline:20px}
footer .confirm {background:var(--jujube); color:white}
@media(max-width:560px){
  .records {--pad:18px; width:100%; border-radius:20px 20px 0 0; margin:auto 0 0; padding-bottom:env(safe-area-inset-bottom,0px)}
  .pair {grid-template-columns:1fr}
  .filters button,footer button {flex:1; padding-inline:6px}
  .record-actions button {padding:10px}
  .rating {flex-wrap:wrap}
  .ticket-button {width:100%}
}
@media(prefers-reduced-motion:no-preference){
  .records[open] {animation:rise .28s var(--ease-out)}
  @keyframes rise {from{opacity:0; transform:translateY(24px)}}
}
</style>
