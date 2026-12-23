import './demoVisits.js'
import { ref, computed, watch } from 'vue'
import { useLocationStore } from './locationStore.js'
import { nextId } from '../utils/records.js'

import { useUserStore } from './userStore.js'

const { currentRoleKey } = useUserStore()
// 旧版本未区分身份，沿用原默认注册用户的存储键。
const storageKey = computed(() => currentRoleKey.value === 'member'
  ? 'redcross_checkins'
  : 'redcross_checkins_' + currentRoleKey.value)

const loadFromStorage = () => {
  try {
    const data = localStorage.getItem(storageKey.value)
    const records = data ? JSON.parse(data) : []
    return Array.isArray(records) ? records : []
  } catch {
    return []
  }
}

const checkinsRef = ref(loadFromStorage())
watch(currentRoleKey, () => { checkinsRef.value = loadFromStorage() }, { flush: 'sync' })
if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => {
    if (event.key === storageKey.value || event.key === null) checkinsRef.value = loadFromStorage()
  })
}

const saveToStorage = () => {
  try {
    localStorage.setItem(storageKey.value, JSON.stringify(checkinsRef.value))
    return true
  } catch (e) {
    console.error('保存打卡记录失败', e)
    return false
  }
}

export const useCheckinStore = () => {
  const { getLocationById } = useLocationStore()
  const byPlace = computed(() => new Map(checkinsRef.value.map(c => [c.locationId, c])))

  const addCheckin = (locationId, note) => {
    const location = getLocationById(locationId)
    if (!location) return false

    const existingIndex = checkinsRef.value.findIndex(c => c.locationId === Number(locationId))
    const now = new Date()
    const timestamp = now.getTime()
    const dateStr = now.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    })

    const record = {
      id: existingIndex < 0 ? nextId(checkinsRef.value) : checkinsRef.value[existingIndex].id,
      locationId: Number(locationId),
      locationName: location.name,
      location: location.location,
      note: note || '',
      checkinTime: dateStr,
      timestamp: timestamp,
      category: location.category,
      era: location.era
    }

    if (existingIndex >= 0) {
      checkinsRef.value.splice(existingIndex, 1, record)
    } else {
      checkinsRef.value.unshift(record)
    }

    saveToStorage()
    return true
  }

  const removeCheckin = (id) => {
    const index = checkinsRef.value.findIndex(c => c.id === Number(id))
    if (index >= 0) {
      const [previous] = checkinsRef.value.splice(index, 1)
      if (saveToStorage()) return true
      checkinsRef.value.splice(index, 0, previous)
    }
    return false
  }

  const hasCheckedIn = id => byPlace.value.has(Number(id))
  const getCheckinById = id => byPlace.value.get(Number(id)) ?? checkinsRef.value.find(c => c.id === Number(id))
  const getCheckinNote = id => byPlace.value.get(Number(id))?.note || ''
  const getCheckinTime = id => byPlace.value.get(Number(id))?.checkinTime || ''

  const updateNote = (id, note) => {
    const checkin = checkinsRef.value.find(c => c.id === Number(id))
    if (checkin) {
      const previous = checkin.note
      checkin.note = note
      if (saveToStorage()) return true
      checkin.note = previous
    }
    return false
  }

  const checkinCount = computed(() => checkinsRef.value.length)

  return {
    checkins: checkinsRef,
    addCheckin,
    removeCheckin,
    hasCheckedIn,
    getCheckinById,
    getCheckinNote,
    getCheckinTime,
    updateNote,
    checkinCount
  }
}
