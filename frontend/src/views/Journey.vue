<template>
  <div class="journey-page">
    <header class="journey-header trip-banner">
      <div>
        <h1 class="trip-title"><GuideArt class="portal-art" :name="activeMode === 'ai' ? 'sparkles' : 'map'" />地图与路线</h1>
      </div>
      <div class="journey-stats" aria-label="探索概览">
        <span>{{ locations.length }} 处地点</span>
        <span>{{ routeLocations.length }} 站 · {{ (routeMeta.walkingDistance / 1000).toFixed(1) }} 公里</span>
      </div>
    </header>

    <div class="journey-tabs" role="tablist" aria-label="地图与路线模式">
      <button
        v-for="(mode, index) in modes"
        :id="`journey-tab-${mode.key}`"
        :key="mode.key"
        :ref="el => tabButtons[index] = el"
        type="button"
        role="tab"
        :aria-selected="activeMode === mode.key"
        :tabindex="activeMode === mode.key ? 0 : -1"
        :aria-controls="`journey-panel-${mode.key}`"
        :class="{ active: activeMode === mode.key }"
        @click="selectMode(mode.key)"
        @keydown="moveTab($event, index)"
      >
        <AppIcon :name="mode.icon" size="19" />
        {{ mode.label }}
      </button>
    </div>

    <section
      :id="`journey-panel-${activeMode}`"
      class="journey-panel"
      role="tabpanel"
      :aria-labelledby="`journey-tab-${activeMode}`"
    >
      <KeepAlive>
        <MapView v-if="activeMode === 'explore'" />
        <RoutesView v-else :mode="activeMode === 'ai' ? 'ai' : 'fixed'" />
      </KeepAlive>
    </section>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useLocationStore } from '../stores/locationStore'
import GuideArt from '../components/GuideArt.vue'
import MapView from './Map.vue'
import RoutesView from './Routes.vue'

const route = useRoute()
const router = useRouter()
const { locations, routeLocations, routeMeta } = useLocationStore()
const tabButtons = ref([])
const modes = [
  { key: 'explore', icon: 'map', label: '地点探索' },
  { key: 'route', icon: 'route', label: '五站路线' },
  { key: 'ai', icon: 'sparkles', label: 'AI 规划' }
]
const activeMode = computed(() => ['route', 'ai'].includes(route.query.view) ? route.query.view : 'explore')

const selectMode = key => {
  if (activeMode.value === key) return
  const query = { ...route.query }
  delete query.loc
  if (key === 'explore') delete query.view
  else query.view = key
  router.push({ path: '/map', query })
}

const moveTab = (event, index) => {
  let next
  if (event.key === 'ArrowRight') next = (index + 1) % modes.length
  else if (event.key === 'ArrowLeft') next = (index + modes.length - 1) % modes.length
  else if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = modes.length - 1
  else return
  event.preventDefault()
  selectMode(modes[next].key)
  tabButtons.value[next]?.focus()
}
</script>

<style scoped>
.journey-header, .journey-stats, .journey-tabs, .journey-tabs button { display: flex; align-items: center; }
.journey-header { justify-content: space-between; gap: 16px; }
#app .journey-header h1 { font-size: clamp(26px, 3vw, 34px); color: var(--ink); letter-spacing: 0; }
.journey-stats { gap: 16px; color: var(--muted); font-size: 14px; }
.journey-stats span + span { border-left: 1px solid var(--line); padding-left: 16px; }
.journey-tabs { margin: 16px 0 24px; gap: 32px; border-bottom: 1px solid var(--line); }
.journey-tabs button {
  gap: 8px; padding: 0; background: none; color: var(--muted);
  height: 48px; font-size: 16px; font-weight: 550; cursor: pointer; border: 0;
}
.journey-tabs button:hover, .journey-tabs button.active { color: var(--accent); }
.journey-tabs button.active { font-weight: 650; }
@media(max-width: 767px) {
  .journey-header { display: block; }
  .journey-stats { margin-top: 8px; font-size: 13px; }
  .journey-tabs { position:sticky; top:calc(60px + env(safe-area-inset-top,0px)); z-index:20; background:var(--canvas); gap: 8px; margin: 8px 0 16px; }
  .journey-tabs button { flex: 1; gap: 4px; font-size: 14px; justify-content: center; }
  .journey-tabs svg { width: 16px; }
}
</style>
