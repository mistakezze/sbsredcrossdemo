<template>
  <div class="attendance-page">
    <header class="attendance-head">
      <h1>活动签到</h1>
      <label v-if="ongoing.length > 1">
        切换场次
        <select :value="selected.id" @change="selectedId = Number($event.target.value)">
          <option v-for="item in ongoing" :key="item.id" :value="item.id">
            {{ item.title }} · {{ formatActivityTime(item.startTime) }}
          </option>
        </select>
      </label>
    </header>
    <EnrollmentRoster v-if="selected" :key="selected.id" :activity-id="selected.id" embedded />
    <section v-else class="idle">
      <AppIcon name="calendar" size="36" />
      <h2>暂无进行中的活动</h2>
      <p v-if="upcoming">下一场「{{ upcoming.title }}」将于 {{ formatActivityTime(upcoming.startTime) }} 开始。</p>
      <p v-else>活动开始后，报名名单会自动显示在这里。</p>
      <router-link v-if="can('moderate')" to="/admin/activities">查看活动管理</router-link>
      <router-link v-else to="/activities">查看活动列表</router-link>
    </section>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { useActivityStore, formatActivityTime } from '../stores/activityStore'
import { useUserStore } from '../stores/userStore'
import EnrollmentRoster from '../components/EnrollmentRoster.vue'

const { approvedActivities, canViewRoster } = useActivityStore()
const { can } = useUserStore()
const selectedId = ref(null)
const now = ref(Date.now())
const refresh = () => { now.value = Date.now() }
const timer = window.setInterval(refresh, 10000)
document.addEventListener('visibilitychange', refresh)
onBeforeUnmount(() => {
  window.clearInterval(timer)
  document.removeEventListener('visibilitychange', refresh)
})

// 名单、场次选择和下一场预告共用同一权限判断。
const sessions = computed(() => approvedActivities.value
  .filter(item => item.endTime > now.value && canViewRoster(item.id))
  .sort((a, b) => a.startTime - b.startTime))
const ongoing = computed(() => sessions.value.filter(item => item.startTime <= now.value))
const upcoming = computed(() => sessions.value.find(item => item.startTime > now.value))
const selected = computed(() => ongoing.value.find(item => item.id === selectedId.value) || ongoing.value[0])
</script>

<style scoped>
.attendance-page { max-width: 960px; margin: 0 auto; }
.attendance-head, label { display: flex; align-items: center; gap: 12px; }
.attendance-head { justify-content: space-between; flex-wrap: wrap; margin-bottom: 18px; }
h1, h2 { color: var(--ink); font: 800 clamp(24px, 3vw, 32px)/1.35 var(--serif); margin: 0; }
h1 { padding-left: 14px; border-left: 4px solid var(--accent); }
label { min-width: 0; font-size: 14px; color: var(--muted); white-space: nowrap; }
select { flex: 1; min-width: 0; max-width: 360px; padding: 10px; border: 1px solid var(--line);
  border-radius: 10px; background: var(--paper); color: var(--ink); font-size: 16px; }
.idle { text-align: center; padding: 54px 18px; color: var(--muted); background: var(--paper);
  border: 1px solid var(--line); border-radius: 16px; }
.idle svg, .idle a { color: var(--accent); }
h2 { font-size: 20px; margin-top: 14px; }
.idle p { margin: 10px 0 24px; font-size: 14px; line-height: 1.7; }
@media (max-width: 600px) {
  label { width: 100%; }
  select { max-width: none; }
  .attendance-head { margin-bottom: 12px; }
}
</style>
