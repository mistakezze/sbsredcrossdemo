import { ref, computed } from 'vue'
import { useLocationStore } from './locationStore.js'
import { nextId } from '../utils/records.js'

const STORAGE_KEY = 'redcross_checkins'

const loadFromStorage = () => {
  try {
    const data = localStorage.getItem(STORAGE_KEY)
    const records = data ? JSON.parse(data) : []
    return Array.isArray(records) ? records : []
  } catch {
    return []
  }
}

const checkinsRef = ref(loadFromStorage())

const saveToStorage = () => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(checkinsRef.value))
  } catch (e) {
    console.error('保存打卡记录失败', e)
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
      checkinsRef.value.splice(index, 1)
      saveToStorage()
      return true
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
      checkin.note = note
      saveToStorage()
      return true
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
