<template>
  <dialog ref="panel" class="roster" aria-labelledby="roster-title" @close="emit('close')">
    <template v-if="allowed">
      <header>
        <div class="heading">
          <AppIcon name="users" size="22" />
          <h2 id="roster-title">报名名单</h2>
          <button class="close" aria-label="关闭报名名单" @click="panel.close()"><AppIcon name="x" size="20" /></button>
        </div>
        <h3>{{ activity.title }}</h3>
        <p>{{ schedule }} · {{ activity.venue }}</p>
      </header>

      <section class="summary">
        <div>
          <strong>{{ people.length }}</strong> 条报名记录
          <span>名额已用 {{ enrolledCount(activityId) }} / {{ activity.capacity }}</span>
        </div>
        <input v-if="people.length" v-model.trim="query" type="search" aria-label="搜索报名人员"
          placeholder="搜索姓名、昵称或手机号" autocomplete="off">
      </section>

      <div class="people">
        <details v-for="person in results" :key="person.id">
          <summary>
            <UserAvatar :account-key="person.roleKey" :size="38" />
            <div class="person">
              <b>{{ person.fullName || person.nickname }}</b>
              <small>{{ person.fullName ? '昵称 · ' + person.nickname : '未填写报名姓名' }}{{ person.simulated ? ' · 模拟报名' : '' }}</small>
            </div>
            <div class="when">
              <span>{{ masked(person.phone) }}</span>
              <small>{{ person.registeredAt }}</small>
            </div>
            <AppIcon name="chevronDown" size="17" />
          </summary>
          <dl>
            <div><dt>报名姓名</dt><dd>{{ person.fullName || '未填写' }}</dd></div>
            <div><dt>手机号码</dt><dd>{{ person.phone || '未填写' }}</dd></div>
            <div><dt>紧急联系人</dt><dd>{{ person.emergencyContact || '未填写' }}</dd></div>
            <div><dt>紧急联系电话</dt><dd>{{ person.emergencyPhone || '未填写' }}</dd></div>
            <div><dt>报名时间</dt><dd>{{ person.registeredAt || '未记录' }}</dd></div>
            <div><dt>同意须知时间</dt><dd>{{ person.agreedAt || '未记录' }}</dd></div>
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
        <p v-if="error" role="alert">{{ error }}</p>
        <p v-else>{{ query ? '仅导出搜索结果。' : '' }}导出含完整联系方式，请妥善保管。</p>
        <button class="export" :disabled="busy || !results.length" @click="download">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>
          </svg>
          {{ busy ? '正在导出…' : '导出 Excel（' + results.length + '）' }}
        </button>
      </footer>
    </template>
  </dialog>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useActivityStore } from '../stores/activityStore'
import { nicknameOf } from '../stores/profileStore'
import UserAvatar from './UserAvatar.vue'

const props = defineProps({ activityId:{ type:Number, required:true } })
const emit = defineEmits(['close'])
const { activities, canViewRoster, enrollmentsOf, enrolledCount } = useActivityStore()
const panel = ref(null)
const query = ref('')
const busy = ref(false)
const error = ref('')
const activity = computed(() => activities.value.find(a => a.id === props.activityId))
const allowed = computed(() => canViewRoster(props.activityId))

onMounted(() => {
  if (allowed.value) panel.value.showModal()
  else emit('close')
})
watch(allowed, valid => { if (!valid) panel.value.close() })

function dateTime(ts) {
  if (!ts) return ''
  return new Date(ts).toLocaleString('zh-CN', {
    year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit'
  })
}
const schedule = computed(() => dateTime(activity.value.startTime) + ' 至 ' + dateTime(activity.value.endTime))
const masked = phone => phone ? phone.slice(0, 3) + ' **** ' + phone.slice(-4) : '未填写手机号'
const people = computed(() => enrollmentsOf(props.activityId)
  .sort((a, b) => a.timestamp - b.timestamp)
  .map(row => ({
    ...row, nickname:nicknameOf(row.roleKey, '未知账号'),
    registeredAt:dateTime(row.timestamp), agreedAt:dateTime(row.consentedAt)
  })))
const results = computed(() => {
  const term = query.value.toLowerCase().replace(/\s/g, '')
  return people.value.filter(row => [row.fullName, row.nickname, row.phone]
    .some(value => value?.toLowerCase().replace(/\s/g, '').includes(term)))
})

async function download() {
  if (!allowed.value || busy.value || !results.value.length) return
  busy.value = true
  error.value = ''
  try {
    const { rosterWorkbook } = await import('../utils/rosterWorkbook')
    if (!allowed.value || !results.value.length || !panel.value?.open) return
    const rows = results.value
    const title = activity.value.title.replace(/[\\/:*?"<>|]/g, '_').slice(0, 65)
    const blob = await rosterWorkbook(activity.value, rows, schedule.value)
    if (!allowed.value || !panel.value?.open) return
    if (rows !== results.value) {
      error.value = '名单已更新，请重新导出。'
      return
    }
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = title + '_报名名单' + (query.value ? '_筛选结果' : '') + '.xlsx'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  } catch {
    error.value = '无法生成表格，请刷新后重试。'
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
.roster::backdrop {background:#23171777; backdrop-filter:blur(4px)}
header,.summary,footer {padding:18px var(--pad)}
header {background:linear-gradient(120deg,var(--soft),var(--paper)); border-bottom:1px solid var(--line)}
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
.people {overflow:auto; overscroll-behavior:contain; padding:0 var(--pad); min-height:96px}
details {border-top:1px solid var(--line)}
summary {cursor:pointer; list-style:none; padding:15px 0}
summary::-webkit-details-marker {display:none}
summary:hover b,.empty svg {color:var(--accent)}
summary>svg {flex:none; color:var(--muted)}
details[open] summary>svg {transform:rotate(180deg)}
.person {min-width:0; overflow-wrap:anywhere}
.person b {font-size:16px}
.when {margin-left:auto; flex:none; text-align:right; font-variant-numeric:tabular-nums}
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
@media(max-width:580px){
  .roster {--pad:16px; width:100%; max-height:92dvh; border-radius:18px 18px 0 0; margin:auto 0 0; padding-bottom:env(safe-area-inset-bottom,0px)}
  header {padding-block:12px}
  h2 {font-size:21px}
  h3 {font-size:16px}
  .when small {font-size:11px}
  summary {gap:7px}
  dl {padding:12px; gap:12px; font-size:13px}
  footer {flex-direction:column; align-items:stretch}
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
