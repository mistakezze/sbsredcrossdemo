<template>
  <AccountCard title="我的文化护照" caption="沿着黄浦江，收藏在上海走过的足迹。">
    <div class="heading">
      <h1>个人信息</h1>
      <button v-if="!guest" class="edit-profile" @click="editing = true">
        <AppIcon name="note" size="16" />编辑个人资料
      </button>
    </div>
    <div class="identity">
      <UserAvatar class="portrait" :account-key="currentRoleKey" :size="64" />
      <div>
        <h2>{{ guest ? '游客' : profile.nickname }} <small>{{ guest ? '未登录' : (user.simulated ? '注册用户' : user.name) + ' · 演示' }}</small></h2>
        <p>{{ guest ? '登录后可以打卡、写评价和报名参加活动。' : profile.bio }}</p>
        <p v-if="user.starred" class="stars">志愿者星级　{{ '★'.repeat(user.starLevel) }}</p>
      </div>
    </div>
    <p v-if="notice" class="notice" role="status">{{ notice }}</p>
    <ProfileEditor v-if="editing" @close="editing = false" @saved="onSaved" />
    <template v-if="guest">
      <router-link class="primary" to="/register">注册 / 登录 <AppIcon name="arrowRight" size="17" /></router-link>
      <p class="sample">以下为虚构的个人资料示例</p>
    </template>
    <ProfileRecords v-if="!guest && !admin" :key="currentRoleKey" />

    <section class="group">
      <div class="heading">
        <h3><AppIcon name="user" size="18" />基本资料</h3>
        <span v-if="!guest" class="serial">{{ profile.id }}</span>
      </div>
      <dl class="details">
        <div><dt>{{ currentRoleKey === 'venue' ? '联系人' : '姓名' }}</dt><dd>{{ profile.name || '未填写' }}</dd></div>
        <div><dt>昵称</dt><dd>{{ profile.nickname }}</dd></div>
        <div><dt>生日</dt><dd>{{ profile.month ? profile.month + ' 月 ' + profile.day + ' 日' : '未填写' }}</dd></div>
        <div><dt>常住地</dt><dd>{{ profile.district || '未填写' }}</dd></div>
        <div><dt>职业</dt><dd>{{ profile.occupation || '未填写' }}</dd></div>
        <div><dt>加入时间</dt><dd>{{ profile.joined }}</dd></div>
      </dl>
    </section>
    <section class="group">
      <div class="heading">
        <h3><AppIcon name="message" size="18" />联系方式</h3>
        <button class="reveal" type="button" aria-controls="contacts" :aria-expanded="revealed" @click="revealed = !revealed">
          <AppIcon :name="revealed ? 'lock' : 'eye'" size="16" />{{ revealed ? '隐藏' : '查看完整信息' }}
        </button>
      </div>
      <dl id="contacts">
        <div><dt>手机号码</dt><dd>{{ phone || '未填写' }}</dd></div>
        <div><dt>电子邮箱</dt><dd>{{ email || '未填写' }}</dd></div>
        <div v-if="profile.emergencyContact"><dt>紧急联系人</dt><dd>{{ revealed ? profile.emergencyContact : '已设置' }}</dd></div>
        <div v-if="profile.emergencyPhone"><dt>紧急联系电话</dt><dd>{{ revealed ? profile.emergencyPhone : '**** ' + profile.emergencyPhone.slice(-4) }}</dd></div>
      </dl>
    </section>

    <template #shortcuts>
      <div class="shortcuts">
        <router-link v-for="item in links" :key="item.path" :to="item.path">
          <AppIcon :name="item.icon" size="19" />{{ item.label }}<AppIcon name="chevronRight" size="16" />
        </router-link>
      </div>
    </template>
    <template v-if="!guest" #actions>
      <div class="actions">
        <button class="exit" type="button" @click="logout">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true">
            <path d="M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5M10 12h11m-5-5 5 5-5 5"/>
          </svg>退出登录
        </button>
      </div>
    </template>
  </AccountCard>
</template>

<script setup>
import UserAvatar from '../components/UserAvatar.vue'
import { computed, ref, onBeforeUnmount } from 'vue'
import { useProfileStore } from '../stores/profileStore'
import ProfileEditor from '../components/ProfileEditor.vue'
import { useRouter } from 'vue-router'
import AccountCard from '../components/AccountCard.vue'
import { useUserStore } from '../stores/userStore'
import ProfileRecords from '../components/ProfileRecords.vue'
import { ADMIN_SECTIONS } from '../config/adminSections'

const router = useRouter()
const { currentUser: user, currentRoleKey, setRole, can } = useUserStore()
const { profile } = useProfileStore()
const editing = ref(false)
const revealed = ref(false)
const phone = computed(() => revealed.value || !profile.value.phone ? profile.value.phone
  : profile.value.phone.slice(0, 3) + ' **** ' + profile.value.phone.slice(-4))
const email = computed(() => revealed.value ? profile.value.email
  : profile.value.email.replace(/^([^@]{0,2})[^@]+@/, '$1****@'))
const notice = ref('')
let timer
function onSaved(message) {
  editing.value = false
  revealed.value = false
  notice.value = message
  clearTimeout(timer)
  timer = setTimeout(() => { notice.value = '' }, 3000)
}
onBeforeUnmount(() => clearTimeout(timer))
const guest = computed(() => currentRoleKey.value === 'guest')
const admin = computed(() => currentRoleKey.value === 'admin')
const links = computed(() => admin.value ? ADMIN_SECTIONS : [
  guest.value ? { path:'/museum', icon:'book', label:'走进历史馆' } : { path:'/checkins', icon:'clipboard', label:'我的打卡记录' },
  ...(guest.value ? [{ path:'/map', icon:'map', label:'探索地图与路线' }] : []),
  { path:'/activities', icon:'calendar', label:'红十字活动' },
  ...(can('publishActivity') ? [{ path:'/attendance', icon:'scan', label:'活动签到' }] : []),
  ...(can('uploadLocation') ? [{ path:'/places', icon:'building', label:'地点管理' }] : [])
])
function logout() {
  revealed.value = false
  setRole('guest')
  router.replace('/register')
}
</script>

<style scoped>
.identity, h2, .shortcuts a, .heading, h3, .reveal {display:flex; align-items:center; gap:12px}
.heading {justify-content:space-between}
.serial {font:600 13px Georgia,serif; letter-spacing:.16em; color:var(--muted)}
.identity {margin:22px 0; gap:16px}
.portrait {outline:1px solid var(--line); outline-offset:3px}
h2 {font:700 20px var(--serif); margin:0 0 5px; flex-wrap:wrap; gap:7px}
small {font:500 12px/1.8 sans-serif; padding:0 7px; border-radius:6px; color:var(--accent); background:var(--tint)}
p,dl {color:var(--muted); font-size:14px; line-height:1.7; margin:0}
.sample {margin-top:15px; text-align:center; font-size:13px}
.group {margin-top:19px}
.group + .group {padding-top:15px; border-top:1px solid var(--line)}
h3 {color:var(--ink); font:700 18px/1.65 var(--serif); gap:8px; margin:0}
h3 svg {color:var(--accent)}
dl {display:grid; gap:10px; margin-top:10px}
dl div {display:flex; align-items:baseline; gap:14px}
.details {grid-template-columns:repeat(2,minmax(0,1fr))}
.details dt {min-width:4em}
dt {flex:none}
dd {margin:0; color:var(--ink); font-weight:500; overflow-wrap:anywhere}
.reveal {background:none; border:none; padding:6px 0 6px 8px; font-size:13px; color:var(--accent); cursor:pointer; gap:6px; box-shadow:none}
.reveal:hover {text-decoration:underline}
#contacts dd {font-variant-numeric:tabular-nums; font-size:15px}
.identity {overflow-wrap:anywhere}
.identity > div:last-child {min-width:0}
.notice {color:var(--accent); margin-bottom:12px}
.edit-profile {display:flex; align-items:center; gap:5px; padding:9px 12px; border:0; border-radius:9px; background:var(--tint); color:var(--accent); font-size:14px; font-weight:600; cursor:pointer; box-shadow:none}
.edit-profile:hover {box-shadow:inset 0 0 0 1px var(--accent)}
.stars {color:var(--accent)}
.shortcuts {padding:12px 9% 20px}
.shortcuts a {padding:15px 2px; color:var(--ink); border-bottom:1px solid var(--line); font-size:15px}
.shortcuts a:last-child {border-bottom:0}
.shortcuts a:hover,.shortcuts svg {color:var(--accent)}
.shortcuts svg:last-child {margin-left:auto; color:var(--muted)}
@media(max-width:920px){
  .details div {display:block}
  .details dt {font-size:13px}
}
@media(max-width:760px){
  .shortcuts {padding:6px clamp(16px,5vw,28px) 16px}
  .identity {margin:16px 0}
  .edit-profile {padding:9px; font-size:13px}
}
</style>
