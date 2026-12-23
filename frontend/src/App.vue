<template>
  <div class="app-container" :class="isMobile ? 'mobile' : 'desktop'">
    <header class="masthead">
      <div class="masthead-inner">
        <router-link class="brand" :to="homePath">
          <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
            <rect width="34" height="34" rx="9" fill="var(--brand-red)"/>
            <path fill="white" d="M13 5h8v8h8v8h-8v8h-8v-8H5v-8h8Z"/>
          </svg>
          {{ isAdmin ? '红十字管理台' : '红十字会文化之旅' }}
        </router-link>
        <nav :class="isMobile ? 'mobile-tabbar' : 'pc-nav'" :aria-label="isAdmin ? '管理员导航' : '主导航'">
          <router-link v-for="item in navItems" :key="item.path" :to="item.path"
            :class="{ active: item.path === $route.path || (item.path === '/checkins' && $route.name === 'CheckinDetail') }">
            <AppIcon v-if="isMobile || isAdmin" :name="item.icon" :size="isMobile ? 21 : 16" />
            {{ isMobile ? item.shortLabel || item.label : item.label }}
            <span v-if="item.count" class="nav-count">{{ item.count }}</span>
          </router-link>
        </nav>
        <div class="site-actions">
          <button class="theme-toggle" role="switch" :aria-checked="isDark"
            :aria-label="`切换到${isDark ? '浅色' : '深色'}模式`" @click="handleThemeToggle">
            <AppIcon :name="isDark ? 'sun' : 'moon'" size="19" />
          </button>
          <router-link class="profile-link" to="/profile" aria-label="个人信息" title="个人信息">
            <UserAvatar :account-key="currentRoleKey" :size="38" />
          </router-link>
        </div>
      </div>
    </header>

    <main class="main-content" :class="{ 'pc-main': !isMobile, 'mobile-main': isMobile }">
      <router-view v-slot="{ Component }">
        <transition name="page-shift" :mode="inPortalTransition() ? 'default' : 'out-in'" :css="!inPortalTransition()">
          <component :is="Component" />
        </transition>
      </router-view>
    </main>

    <!-- ====== 桌面端：页脚 ====== -->
    <footer v-if="!isMobile && !isAdmin" class="pc-footer">
      <div class="pc-footer-inner">
        <p>© 2026 红十字会文化之旅 | 人道主义精神传承</p>
        <p class="pc-footer-sub">以人为本 · 博爱奉献 · 共建和平</p>
      </div>
    </footer>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useCheckinStore } from './stores/checkinStore'
import { useUserStore } from './stores/userStore'
import UserAvatar from './components/UserAvatar.vue'
import { useThemeStore } from './stores/themeStore'
import { usePlaceSubmitStore } from './stores/locationSubmitStore'
import { useActivityStore } from './stores/activityStore'
import { useReviewStore } from './stores/reviewStore'
import { useViewport } from './composables/useViewport'
import { ADMIN_DEFAULT_PATH, ADMIN_SECTIONS } from './config/adminSections'

const inPortalTransition = () => Boolean(document.documentElement.dataset.trip)
const { checkinCount } = useCheckinStore()
const { isMobile } = useViewport()
const { currentRoleKey, can } = useUserStore()
const { isDark, toggleTheme } = useThemeStore()
const { stats: placeStats } = usePlaceSubmitStore()
const { activityReviewStats, reviews: activityReviews } = useActivityStore()
const { reviews: locationReviews } = useReviewStore()

// 地点管理只对管理员和企业/地点用户开放
const canManagePlaces = computed(() => can('uploadLocation'))
const isAdmin = computed(() => currentRoleKey.value === 'admin')
const homePath = computed(() => isAdmin.value ? ADMIN_DEFAULT_PATH : '/')
const adminNavItems = computed(() => {
  const counts = {
    places: placeStats.value.pending,
    activities: activityReviewStats.value.pending,
    reviews: activityReviews.value.length + locationReviews.value.length
  }
  return ADMIN_SECTIONS.map(section => ({ ...section, count: counts[section.key] }))
})

const navItems = computed(() => isAdmin.value ? adminNavItems.value : [
  { path: '/', icon: 'home', label: '首页' },
  { path: '/museum', icon: 'book', label: '历史馆' },
  { path: '/map', icon: 'map', label: '地图与路线', shortLabel: can('publishActivity') ? '地图' : '地图路线' },
  { path: '/activities', icon: 'calendar', label: '活动' },
  ...(can('publishActivity') ? [{ path: '/attendance', icon: 'scan', label: '活动签到', shortLabel: '签到' }] : []),
  ...(canManagePlaces.value ? [{ path: '/places', icon: 'building', label: '地点管理', shortLabel: '地点' }] : []),
  { path: '/checkins', icon: 'clipboard', label: '个人打卡', shortLabel: '打卡', count: checkinCount.value }
])

let themeTransitionTimer
const handleThemeToggle = () => {
  const root = document.documentElement
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    toggleTheme()
    return
  }

  root.classList.add('theme-transitioning')
  toggleTheme()
  window.clearTimeout(themeTransitionTimer)
  themeTransitionTimer = window.setTimeout(() => {
    root.classList.remove('theme-transitioning')
  }, 1200)
}

</script>

<style scoped>
.app-container { display: flex; flex-direction: column; min-height: 100dvh; }
.masthead { position: sticky; top: 0; z-index: 100; background: var(--paper); box-shadow: 0 1px var(--line); padding-top: env(safe-area-inset-top,0); }
.masthead-inner, #app .app-container .main-content, .pc-footer-inner { width: min(1240px,92%); max-width: none; margin: 0 auto; }
.masthead-inner, .brand, .site-actions, nav, nav a, .pc-footer-inner { display:flex; align-items:center; }
.masthead-inner, .pc-footer-inner { justify-content: space-between; gap: 18px; }
.brand { gap: 10px; color: var(--ink); font: 800 20px/1.3 var(--serif); white-space: nowrap; }
.site-actions { gap: 12px; }
.profile-link {
  display:grid; place-items:center; width:38px; height:38px; border-radius:50%;
  color:var(--accent); background:var(--tint); font:700 17px var(--serif);
  transition:box-shadow .2s;
}
.profile-link:is(:hover,.router-link-active) { box-shadow:0 0 0 2px var(--paper),0 0 0 3px var(--accent); }
#app .theme-toggle { display:grid; place-items:center; width:38px; height:38px; padding:0; cursor:pointer; border:1px solid var(--line); border-radius:50%; color: var(--ink); background:none; box-shadow:none; }
#app .theme-toggle:hover { background:var(--soft); }
.pc-nav { gap: clamp(16px,2.7vw,44px); overflow-x:auto; }
nav a { position:relative; justify-content:center; gap:5px; white-space:nowrap; color:var(--muted); font-size:15px; font-weight:500; }
.pc-nav a { height:74px; }
nav a:is(.active,:hover) { color:var(--accent); }
nav a.active { font-weight:700; }
.nav-count { padding:0 5px; font-size:11px; background:var(--jujube); color:white; border-radius:12px; }
.mobile-tabbar { position:fixed; inset:auto 0 0; background:var(--paper); border-top:1px solid var(--line); padding:0 4px env(safe-area-inset-bottom,0); }
.mobile-tabbar a { flex:1; flex-direction:column; height:62px; font-size:11px; gap:3px; }
.mobile-tabbar .nav-count { position:absolute; top:4px; left:55%; }
#app .app-container .main-content { flex:1; padding:30px 0 64px; }
.pc-footer-inner { border-top:1px solid var(--line); padding:26px 0; font-size:13px; color:var(--muted); }
@media(max-width:1080px) {
  .brand { font-size:17px; gap:8px; }
  .masthead-inner,.site-actions { gap:10px; }
  .pc-nav { gap:16px; }
  nav a { font-size:14px; }
}
@media(max-width:767px) {
  .masthead-inner { min-height:60px; }
  .brand svg { width:28px; height:28px; }
  .site-actions { gap:6px; }
  #app .app-container .main-content { padding:16px 0 calc(86px + env(safe-area-inset-bottom,0px)); }
}
@media(prefers-reduced-motion:no-preference) {
  .page-shift-enter-active { transition: opacity .24s ease, translate .32s var(--ease-out); }
  .page-shift-enter-from { opacity: .25; translate: 0 10px; }
  .mobile-tabbar svg, .theme-toggle svg { transition:transform .3s var(--ease-out); }
  .mobile-tabbar .active svg { transform:translateY(-2px) scale(1.08); }
  .theme-toggle[aria-checked="true"] svg { transform: rotate(90deg); }
  #app .theme-toggle { transition: color .28s ease, background .28s ease, border-color .28s ease, transform .28s var(--ease-out); }
  #app .theme-toggle:active { transform: scale(.9) rotate(-12deg); }
  #app .theme-toggle svg { transition: transform .55s cubic-bezier(.2,.8,.2,1), filter .35s ease; }
  #app .theme-toggle[aria-checked="true"] svg { transform: rotate(180deg); filter: drop-shadow(0 0 5px rgba(236, 204, 165, .5)); }
}
@media(prefers-reduced-motion:reduce) {
  #app .theme-toggle, #app .theme-toggle svg { transition: none !important; }
}
</style>
