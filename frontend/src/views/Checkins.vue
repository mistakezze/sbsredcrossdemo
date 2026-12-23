<template>
  <div class="checkins">
    <section class="pc-page-header trip-banner">
      <div>
        <h1 class="pc-page-title trip-title"><GuideArt v-if="checkinsWithEra.length" class="portal-art" name="clipboard" />个人打卡</h1>
        <p class="pc-page-desc">查看到访地点、打卡时间和参观笔记。</p>
      </div>
      <div class="pc-journey-summary">
        <div class="pc-progress-orb" :style="{ '--journey-progress': journeyProgress + '%' }">
          <span>{{ journeyProgress }}<small>%</small></span>
        </div>
        <div class="pc-journey-copy">
          <strong>{{ checkinsWithEra.length }} / {{ locations.length }}</strong>
          <span>处已打卡</span>
        </div>
      </div>
    </section>
    <section v-if="!checkinsWithEra.length" class="pc-empty-state">
      <GuideArt class="portal-art" name="clipboard" />
      <h2 class="pc-empty-title">还没有打卡记录</h2>
      <p v-if="!can('checkin')" class="pc-empty-desc"><router-link to="/register">登录后</router-link>，就可以记录到访地点和参观笔记。</p>
      <p v-else class="pc-empty-desc">在地图上选择到访过的地点，打开详情即可打卡。</p>
      <div class="actions">
        <router-link class="pc-empty-btn" to="/map?view=route">查看五站路线 <AppIcon name="arrowRight" size="15" /></router-link>
        <router-link class="pc-empty-secondary" to="/map">浏览地图</router-link>
      </div>
    </section>
    <section v-else class="visits">
      <h2>打卡记录 · {{ checkinsWithEra.length }}</h2>
      <article v-for="(visit,index) in checkinsWithEra" :key="visit.id">
        <router-link :to="'/checkins/' + visit.locationId">
          <span class="number">{{ index + 1 }}</span>
          <div>
            <small>{{ eraLabel(visit.era) }} · {{ visit.category }}</small>
            <h3>{{ visit.locationName }}</h3>
            <p><AppIcon name="pin" size="14" /> {{ visit.location }}</p>
            <p><AppIcon name="clock" size="14" /> {{ visit.checkinTime }}</p>
            <blockquote v-if="visit.note">{{ visit.note }}</blockquote>
            <strong>查看详情 <AppIcon name="arrowRight" size="14" /></strong>
          </div>
        </router-link>
        <button class="remove" @click="handleDelete(visit)">删除</button>
      </article>
    </section>
    <dialog ref="confirm" aria-labelledby="delete-heading" @close="deleteTarget = null">
      <h2 id="delete-heading">确认删除</h2>
      <p>确定要删除「{{ deleteTarget?.locationName }}」的打卡记录吗？此操作无法撤销。</p>
      <form method="dialog" class="actions">
        <button>取消</button>
        <button class="danger" @click="removeCheckin(deleteTarget.id)">确认删除</button>
      </form>
    </dialog>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useUserStore } from '../stores/userStore'
import GuideArt from '../components/GuideArt.vue'
import { useCheckinStore } from '../stores/checkinStore'
import { useLocationStore } from '../stores/locationStore'
const { can } = useUserStore()
const { checkins, removeCheckin } = useCheckinStore()
const { locations, getLocationById } = useLocationStore()

// 旧打卡记录可能没有 era 字段，按 locationId 关联地点数据兜底
const checkinsWithEra = computed(() =>
  checkins.value.map(c => ({
    ...c,
    era: c.era || getLocationById(c.locationId)?.era || ''
  }))
)

const journeyProgress = computed(() => {
  if (!locations.value.length) return 0
  return Math.min(100, Math.round((checkinsWithEra.value.length / locations.value.length) * 100))
})

const confirm = ref(null)
const deleteTarget = ref(null)
const eraLabel = era => era === 'history' ? '历史' : era === 'modern' ? '现代' : ''
function handleDelete(visit) {
  deleteTarget.value = visit
  confirm.value.showModal()
}
</script>

<style scoped>
.checkins { font-size:15px; }
.pc-journey-summary,.actions,.actions a,article a { display:flex; align-items:center; gap:12px; }
.pc-progress-orb { width:72px; aspect-ratio:1; display:grid; place-items:center; position:relative; border-radius:50%; }
.pc-progress-orb::before { content:''; position:absolute; inset:6px; border-radius:50%; }
.pc-progress-orb span { position:relative; font-weight:bold; font-size:18px; }
.pc-journey-copy strong,.pc-journey-copy span { display:block; }
.pc-empty-state { text-align:center; }
.pc-empty-state > svg { width:110px; margin:0 auto 18px; }
.actions { flex-wrap:wrap; justify-content:center; }
button,.actions a { cursor:pointer; background:var(--soft); color:var(--accent); padding:11px 16px; border:none; border-radius:8px; font-size:14px; }
.actions a:hover,button:hover { filter:brightness(.92); }
h2 { font-size:22px; }
.visits { margin-top:28px; }
article { position:relative; background:var(--paper); border:1px solid var(--line); border-radius:12px; margin-top:14px; }
article:hover { border-color:var(--coffee); }
article a { align-items:flex-start; color:var(--muted); line-height:1.85; padding:22px; }
article h3 { color:var(--ink); font-size:18px; }
article strong { display:block; margin-top:12px; color:var(--accent); }
.number { flex:none; border-radius:50%; min-width:32px; line-height:32px; background:var(--soft); color:var(--accent); text-align:center; }
blockquote { margin:10px 0; white-space:pre-wrap; border-left:3px solid var(--coffee); padding-left:12px; }
.remove { position:absolute; right:16px; bottom:14px; background:none; }
dialog { max-width:min(410px,90vw); padding:24px; border:none; background:var(--paper); color:var(--ink); border-radius:14px; }
dialog::backdrop { background:#24150d66; }
dialog p { margin-block:16px; }
.danger { color:white; background:var(--jujube); }
@media(max-width:767px) {
  .pc-progress-orb { width:56px; }
  article a { padding:16px; gap:8px; }
}
</style>
