import { computed, shallowRef, watch } from 'vue'
import { getDemoProfile } from '../data/demoProfiles.js'
import { useUserStore } from './userStore.js'

const { currentUser, currentRoleKey, getRole } = useUserStore()
const prefix = 'redcross_profile_'
const storageKey = computed(() => prefix + currentRoleKey.value)
const fields = ['avatar', 'name', 'nickname', 'occupation', 'district', 'bio', 'phone', 'email', 'month', 'day',
  'emergencyContact', 'emergencyPhone']
const changes = shallowRef({})
const profile = computed(() => ({ ...getDemoProfile(currentUser.value), ...changes.value }))

// 只复制报名需要且已填写的字段，避免把个人资料对象直接绑定到报名表。
const enrollmentContact = computed(() => {
  const { name, phone, emergencyContact, emergencyPhone } = profile.value
  const contact = {}
  if (currentRoleKey.value === 'guest') return contact
  if (name) contact.fullName = name
  if (phone) contact.phone = phone.replace(/[\s-]/g, '')
  if (emergencyContact) contact.emergencyContact = emergencyContact
  if (emergencyPhone) contact.emergencyPhone = emergencyPhone
  return contact
})

// 只允许本地资料覆盖个人字段，角色、编号和加入时间始终来自演示账号。
function pickFields(data) {
  const result = {}
  for (const key of fields) {
    if (key === 'month' || key === 'day') {
      if (Number.isInteger(data[key])) result[key] = data[key]
    } else if (typeof data[key] === 'string') {
      if (key === 'avatar' && !/^data:image\/(webp|png|jpeg);base64,/.test(data[key])) continue
      result[key] = data[key]
    }
  }
  return result
}

function readChanges(key) {
  if (key === 'guest') return {}
  try {
    const json = localStorage.getItem(prefix + key)
    if (json) return pickFields(JSON.parse(json))
  } catch {
    // 浏览器禁用本地存储或记录损坏时仍可使用演示资料。
  }
  return {}
}

// 公开署名按账号读取，不依赖当前登录者，也不缓存其他账号的联系方式。
const identities = new Map()
function publicFields(user, data) {
  return {
    nickname: data.nickname || (user.key === 'guest' ? '游客' : getDemoProfile(user).nickname),
    avatar: data.avatar || '',
    initial: user.simulated,
    icon: user.icon
  }
}

export function identityOf(key) {
  const user = getRole(key)
  if (!user) return null
  if (!identities.has(key)) {
    identities.set(key, shallowRef(publicFields(user, readChanges(key))))
  }
  return identities.get(key).value
}

export function nicknameOf(key, fallback = '匿名用户') {
  return identityOf(key)?.nickname || fallback
}

function updateProfile(key, data) {
  if (key === currentRoleKey.value) changes.value = data
  const entry = identities.get(key)
  if (entry) entry.value = publicFields(getRole(key), data)
}

watch(currentRoleKey, key => updateProfile(key, readChanges(key)), { immediate: true, flush: 'sync' })
if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => {
    if (event.key === null) {
      for (const key of new Set([...identities.keys(), currentRoleKey.value])) updateProfile(key, {})
    } else if (event.key.startsWith(prefix)) {
      const key = event.key.slice(prefix.length)
      if (identities.has(key) || currentRoleKey.value === key) updateProfile(key, readChanges(key))
    }
  })
}

function saveProfile(draft) {
  if (currentRoleKey.value === 'guest') return false
  const next = pickFields(draft)
  try {
    localStorage.setItem(storageKey.value, JSON.stringify(next))
    updateProfile(currentRoleKey.value, next)
    return true
  } catch {
    return false
  }
}

function resetProfile() {
  try {
    localStorage.removeItem(storageKey.value)
    updateProfile(currentRoleKey.value, {})
    return true
  } catch {
    return false
  }
}

export function useProfileStore() {
  return { profile, enrollmentContact, saveProfile, resetProfile, hasChanges: computed(() => Object.keys(changes.value).length > 0) }
}
