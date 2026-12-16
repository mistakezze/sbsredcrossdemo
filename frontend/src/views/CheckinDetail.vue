<template>
  <div class="checkin-detail">
    <button class="back-btn" @click="goBack">
      <AppIcon name="arrowLeft" size="15" /> 返回打卡列表
    </button>

    <div v-if="!checkin" class="not-found">
      <div class="nf-icon"><AppIcon name="alert" size="42" /></div>
      <h2>未找到该打卡记录</h2>
      <p>该地点可能尚未打卡或记录已被删除。</p>
      <button class="nf-btn" @click="goBack">返回</button>
    </div>

    <template v-if="checkin">
      <div class="detail-content">
        <section class="hero-section" :style="{ '--accent-color': location?.color || '#ef5654' }">
          <div class="hero-content">
            <span class="hero-category">{{ checkin.category }}</span>
            <h1 class="hero-title">{{ checkin.locationName }}</h1>
            <div class="hero-place"><AppIcon name="pin" size="14" /> {{ checkin.location }}</div>
            <div class="hero-checkin-time">
              <span class="checkin-badge"><AppIcon name="check" size="13" /> 已打卡</span>
              <span class="checkin-date">{{ checkin.checkinTime }}</span>
            </div>
          </div>
        </section>

        <section v-if="location" class="info-section">
          <h2 class="section-title"><AppIcon name="book" size="17" /> 地点介绍</h2>
          <p class="section-text">{{ location.description }}</p>
        </section>

        <section v-if="location" class="info-section">
          <h2 class="section-title"><AppIcon name="history" size="17" /> 历史背景</h2>
          <p class="section-text">{{ location.history }}</p>
        </section>

        <section v-if="location" class="info-section">
          <h2 class="section-title"><AppIcon name="sparkles" size="17" /> 推荐看点</h2>
          <ul class="highlights">
            <li v-for="(h, i) in location.highlights" :key="i">
              <span class="highlight-marker">{{ i + 1 }}</span>
              <span class="highlight-text">{{ h }}</span>
            </li>
          </ul>
        </section>

        <section class="note-section">
          <div class="note-header">
            <h2 class="section-title"><AppIcon name="note" size="17" /> 我的备注</h2>
            <button
              v-if="!isEditing"
              class="edit-btn"
              @click="startEdit"
            >
              编辑
            </button>
          </div>

          <div v-if="!isEditing" class="note-display">
            <p v-if="checkin.note" class="note-text">{{ checkin.note }}</p>
            <p v-else class="note-empty">暂无备注，点击「编辑」添加您的感受。</p>
          </div>

          <div v-else class="note-editor">
            <textarea
              v-model="editNote"
              class="note-input"
              rows="4"
              placeholder="记录您的感受或参观体验..."
            ></textarea>
            <div class="note-actions">
              <button class="note-btn cancel" @click="cancelEdit">取消</button>
              <button class="note-btn save" @click="saveNote">保存</button>
            </div>
          </div>
        </section>

        <section class="info-section">
          <h2 class="section-title"><AppIcon name="clipboard" size="17" /> 打卡信息</h2>
          <div class="info-grid">
            <div class="info-item">
              <span class="info-label">地点名称</span>
              <span class="info-value">{{ checkin.locationName }}</span>
            </div>
            <div class="info-item">
              <span class="info-label">所在位置</span>
              <span class="info-value">{{ checkin.location }}</span>
            </div>
            <div class="info-item">
              <span class="info-label">打卡时间</span>
              <span class="info-value">{{ checkin.checkinTime }}</span>
            </div>
            <div class="info-item">
              <span class="info-label">记录 ID</span>
              <span class="info-value">#{{ checkin.id }}</span>
            </div>
          </div>
        </section>
      </div>
    </template>

  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useCheckinStore } from '../stores/checkinStore'
import { useLocationStore } from '../stores/locationStore'

const route = useRoute()
const router = useRouter()


const { getCheckinById, updateNote } = useCheckinStore()
const { locations } = useLocationStore()

const isEditing = ref(false)
const editNote = ref('')

const checkin = computed(() => {
  const id = Number(route.params.id)
  if (!Number.isSafeInteger(id) || id <= 0) return undefined
  return getCheckinById(id)
})

const location = computed(() => {
  if (!checkin.value) return null
  return locations.value.find(l => l.id === Number(checkin.value.locationId))
})

const goBack = () => {
  router.push('/checkins')
}

const startEdit = () => {
  editNote.value = checkin.value?.note || ''
  isEditing.value = true
}

const cancelEdit = () => {
  isEditing.value = false
  editNote.value = ''
}

const saveNote = () => {
  if (checkin.value) {
    updateNote(checkin.value.id, editNote.value.trim())
  }
  isEditing.value = false
}
</script>

<style scoped>
.checkin-detail { max-width:900px; margin:auto; font-size:15px; }
.detail-content { display:grid; gap:16px; }
section, .not-found { padding:clamp(18px,3vw,32px); background:var(--paper); border-radius:14px; border:1px solid var(--line); }
.hero-section { background:var(--jujube); color:var(--on-wine); }
#app .hero-title { color:inherit; font-size:clamp(23px,3vw,34px); margin:10px 0; }
.hero-category,.hero-place,.hero-checkin-time { color:var(--on-wine-muted); font-size:14px; }
.hero-checkin-time { margin-top:18px; flex-wrap:wrap; }
.hero-place,.hero-checkin-time,.section-title,.note-header,.note-actions,.highlights li,button { display:flex; gap:10px; align-items:center; }
.section-title,.not-found h2 { font-size:20px; }
.note-header { justify-content:space-between; }
.section-text,.note-display,.highlights,.info-grid,.note-editor,.not-found p { margin-top:14px; color:var(--muted); line-height:1.9; }
.note-text { white-space:pre-wrap; }
.highlights li { list-style:none; margin-block:8px; }
.highlight-marker,.checkin-badge { background:var(--soft); color:var(--accent); padding:2px 9px; border-radius:8px; }
button { font-size:14px; padding:10px 16px; cursor:pointer; background:var(--soft); border:none; border-radius:8px; color:var(--accent); }
.back-btn { margin-bottom:18px; background:none; padding-left:0; }
.note-actions { justify-content:flex-end; margin-top:10px; }
.note-input { display:block; width:100%; resize:vertical; padding:12px; font:inherit; }
.info-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(250px,100%),1fr)); gap:16px; }
.info-label { display:block; font-size:13px; }
.info-value { color:var(--ink); }
.not-found { text-align:center; }
.nf-btn { margin:20px auto 0; }
</style>
