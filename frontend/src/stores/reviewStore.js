import { isRating, ratingIndex, nextId } from '../utils/records.js'
import { ref } from 'vue'
import { seedReviews } from './demoVisits.js'

const STORAGE_KEY = 'redcross_reviews'

const DAY = 86400000


const loadFromStorage = () => {
  try {
    const data = localStorage.getItem(STORAGE_KEY)
    if (!data) return [...seedReviews]
    const parsed = JSON.parse(data)
    return Array.isArray(parsed) ? parsed : [...seedReviews]
  } catch {
    return [...seedReviews]
  }
}

const reviewsRef = ref(loadFromStorage())
if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => {
    if (event.key === STORAGE_KEY || event.key === null) reviewsRef.value = loadFromStorage()
  })
}

const getStats = ratingIndex(reviewsRef, 'locationId')

const saveToStorage = () => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reviewsRef.value))
    return true
  } catch (e) {
    console.error('保存评价失败', e)
    return false
  }
}

// 相对时间：刚刚 / N 小时前 / N 天前 / 日期
export const formatReviewTime = (ts) => {
  const diff = Date.now() - ts
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return Math.floor(diff / 60000) + ' 分钟前'
  if (diff < DAY) return Math.floor(diff / 3600000) + ' 小时前'
  if (diff < DAY * 30) return Math.floor(diff / DAY) + ' 天前'
  return new Date(ts).toLocaleDateString('zh-CN')
}

export const useReviewStore = () => {
  // 按地点取评价，时间倒序（filter 返回新数组，不污染原数据）
  const getReviewsByLocation = (locationId) => {
    const rid = Number(locationId)
    return reviewsRef.value
      .filter(r => r.locationId === rid)
      .sort((a, b) => b.timestamp - a.timestamp)
  }

  const getAvgRating = (locationId) => getStats(locationId).avg

  // 当前角色在某地点已发布的评价
  const getReviewByRole = (locationId, roleKey) => {
    const rid = Number(locationId)
    return reviewsRef.value.find(r => r.locationId === rid && r.roleKey === roleKey) || null
  }

  // 新增或更新（同一角色对同一地点只保留一条）
  const addReview = (locationId, { roleKey, userName, rating, content }) => {
    const rid = Number(locationId)
    const safeRating = Number(rating)
    if (!isRating(safeRating)) return false

    const idx = reviewsRef.value.findIndex(
      r => r.locationId === rid && r.roleKey === roleKey
    )

    const record = {
      ...(idx >= 0 && reviewsRef.value[idx].simulated ? { simulated: true } : {}),
      id: idx >= 0 ? reviewsRef.value[idx].id : nextId(reviewsRef.value),
      locationId: rid,
      roleKey,
      userName,
      rating: safeRating,
      content: (content || '').trim(),
      timestamp: Date.now()
    }

    const index = Math.max(idx, 0)
    const previous = reviewsRef.value.splice(index, idx >= 0 ? 1 : 0, record)
    if (saveToStorage()) return true
    reviewsRef.value.splice(index, 1, ...previous)
    return false
  }

  const removeReview = (id) => {
    const index = reviewsRef.value.findIndex(r => r.id === Number(id))
    if (index >= 0) {
      const [previous] = reviewsRef.value.splice(index, 1)
      if (saveToStorage()) return true
      reviewsRef.value.splice(index, 0, previous)
    }
    return false
  }

  return {
    reviews: reviewsRef,
    getReviewsByLocation,
    getStats,
    getAvgRating,
    getReviewByRole,
    addReview,
    removeReview
  }
}
