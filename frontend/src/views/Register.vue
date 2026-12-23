<template>
  <AccountCard title="申城，初见" caption="从一处旧址开始，写下你的上海故事。">
    <h1>{{ demo ? '演示角色登录' : '创建账号' }}</h1>
    <div class="modes">
      <button type="button" :aria-pressed="!demo" @click="demo = false">注册账号</button>
      <button type="button" :aria-pressed="demo" @click="demo = true">演示角色登录</button>
    </div>
    <div v-if="!demo" class="fields">
      <label>昵称<input type="text" autocomplete="off" placeholder="你希望大家怎么称呼你" maxlength="20"></label>
      <label>电子邮箱<input type="email" autocomplete="off" placeholder="请输入邮箱地址"></label>
      <label>密码<input type="password" autocomplete="new-password" placeholder="请勿输入真实密码"></label>
      <button class="primary" type="button" disabled><AppIcon name="lock" size="16" />暂未开放注册</button>
      <p>仅供预览，填写的内容不会提交或保存。</p>
    </div>
    <div v-else class="choices">
      <template v-if="!picking">
        <p>选择身份即可体验，无需填写注册信息。</p>
        <button v-for="role in roles" :key="role.key" class="choice" @click="login(role.key)">
          <UserAvatar :account-key="role.key" :size="40" />
          <div><strong>{{ role.name }} · {{ nicknameOf(role.key) }}</strong><small>{{ descriptions[role.key] }}</small></div>
          <AppIcon name="arrowRight" size="17" />
        </button>
        <button class="more" @click="picking = true">挑选有不同偏好的注册用户 <AppIcon name="chevronRight" size="15" /></button>
      </template>
      <template v-else>
        <div class="picker">
          <button @click="picking = false">返回角色列表</button>
          <button @click="refreshRegisteredAccounts()">换一批</button>
        </div>
        <button v-for="account in registeredAccountSample" :key="account.id" class="choice" @click="login(account.id)">
          <UserAvatar :account-key="account.id" :size="40" />
          <div><strong>{{ nicknameOf(account.id) }} · {{ account.id.slice(-3) }}</strong><small>{{ account.preferredCategories.join(' · ') }}</small></div>
          <AppIcon name="arrowRight" size="17" />
        </button>
      </template>
    </div>
    <button class="browse" @click="login('guest')">
      {{ currentRoleKey === 'guest' ? '继续以游客身份浏览' : '退出并以游客身份浏览' }} <AppIcon name="arrowRight" size="16" />
    </button>
  </AccountCard>
</template>

<script setup>
import UserAvatar from '../components/UserAvatar.vue'
import { nicknameOf } from '../stores/profileStore'
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import AccountCard from '../components/AccountCard.vue'
import { useUserStore } from '../stores/userStore'
import { ADMIN_DEFAULT_PATH } from '../config/adminSections'

const router = useRouter()
const { currentRoleKey, setRole, getRole, registeredAccountSample, refreshRegisteredAccounts } = useUserStore()
const demo = ref(false)
const picking = ref(false)
const descriptions = {
  member: '记录足迹、发表评价、报名活动',
  volunteer: '查看志愿者星级，参与公益活动',
  venue: '上传场馆地点，发布活动',
  admin: '进入管理台，审核地点、活动与评价'
}
const roles = Object.keys(descriptions).map(getRole)
function login(key) {
  if (!setRole(key)) return
  router.replace(key === 'admin' ? ADMIN_DEFAULT_PATH : key === 'guest' ? '/' : '/profile')
}
</script>

<style scoped>
button {background:none; color:var(--muted); border:0; box-shadow:none; cursor:pointer; font:inherit; padding:0}
.modes {display:flex; padding:4px; background:var(--soft); border-radius:11px; margin:20px 0}
.modes button {flex:1; min-height:39px; border-radius:8px; font-size:15px; font-weight:600}
.modes [aria-pressed=true] {color:var(--accent); background:var(--paper); box-shadow:0 1px 4px #32180a18}
label {display:block; font-size:14px; font-weight:600; margin-bottom:16px}
input {display:block; width:100%; height:44px; margin-top:7px; padding:0 13px; font-family:inherit; font-weight:400; font-size:15px; color:var(--ink); background:var(--canvas); border:1px solid var(--line); border-radius:9px}
input::placeholder {color:var(--muted); opacity:.76}
.fields button.primary:disabled {margin-top:23px; cursor:not-allowed; background:var(--jujube); opacity:.8}
p {margin:10px 0 0; font-size:13px; line-height:1.6; color:var(--muted); text-align:center}
.browse,.more {display:flex; align-items:center; justify-content:center; gap:6px; margin:16px auto 0; min-height:36px; font-size:14px}
.more,.picker button,.browse:hover {color:var(--accent)}
.choices p {margin-bottom:14px}
.choice {display:flex; gap:12px; align-items:center; text-align:left; width:100%; border:1px solid var(--line); border-radius:12px; padding:11px 13px; margin:9px 0; transition:background .2s}
.choice:hover {background:var(--soft); border-color:var(--accent)}
.choice div {min-width:0; overflow-wrap:anywhere}
.choice>svg {margin-left:auto; flex:none}
strong {display:block; color:var(--ink); font-size:15px}
small {display:block; font-size:12px; line-height:1.5; margin-top:3px}
.picker {display:flex; justify-content:space-between; font-size:14px}
.picker button {min-height:32px}
@media(max-width:760px){
  .modes {margin:12px 0}
  label {margin-bottom:10px}
  input {margin-top:4px; height:42px; font-size:16px}
  .fields button.primary:disabled {margin-top:16px}
  .browse,.more {margin-top:8px}
}
@media(prefers-reduced-motion:no-preference){
  .fields,.choices {animation:appear .3s var(--ease-out)}
  @keyframes appear {from{opacity:0; transform:translateY(6px)}}
}
</style>
