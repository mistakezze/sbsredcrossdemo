import { ref } from 'vue'

const STORAGE_KEY = 'redcross_reviews'

const DAY = 86400000

// 种子评价：让页面一进来就有真实内容可看
const seedReviews = [
  {
    id: 1001,
    locationId: 101,
    roleKey: 'volunteer',
    userName: '志愿者',
    rating: 5,
    content: '站在南京东路与广西路一带重新读1904年的成立经过，才真正理解上海为什么会成为中国红十字运动的重要起点。',
    timestamp: Date.now() - DAY * 3
  },
  {
    id: 1002,
    locationId: 102,
    roleKey: 'guest',
    userName: '游客用户',
    rating: 4,
    content: '盆汤弄丝业会馆这个地名很有历史感。结合展陈稿里的章程和分会建立过程，会更清楚早期红十字组织怎样运转。',
    timestamp: Date.now() - DAY * 6
  },
  {
    id: 1003,
    locationId: 103,
    roleKey: 'member',
    userName: '注册用户',
    rating: 4,
    content: '九江路的总办事处旧址适合放在路线中段参观，能把北京总会和上海总办事处之间的关系讲明白。',
    timestamp: Date.now() - DAY * 2
  },
  {
    id: 1004,
    locationId: 104,
    roleKey: 'venue',
    userName: '企业/地点用户',
    rating: 5,
    content: '光启路179号这一段让我第一次把沪城分会、上海市分会和现在的上海市红十字会联系成了一条完整脉络。',
    timestamp: Date.now() - DAY * 9
  },
  {
    id: 1005,
    locationId: 105,
    roleKey: 'volunteer',
    userName: '志愿者',
    rating: 5,
    content: '华山医院不只是现代医院，也是中国红十字会早期医学教育和护理培养的重要节点，这条历史线索很值得补进路线。',
    timestamp: Date.now() - DAY * 5
  },
  {
    id: 1006,
    locationId: 108,
    roleKey: 'member',
    userName: '注册用户',
    rating: 5,
    content: '国际饭店把淞沪抗战时期的上海国际委员会与城市建筑连接起来，站在街口读这段历史很有现场感。',
    timestamp: Date.now() - DAY * 1
  },
  {
    id: 1007,
    locationId: 109,
    roleKey: 'guest',
    userName: '游客用户',
    rating: 4,
    content: '新闸路856号的合署办公记录补充了抗战后红十字组织复员的细节，适合安排在城市北侧的历史路线里。',
    timestamp: Date.now() - DAY * 12
  }
]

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

const saveToStorage = () => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reviewsRef.value))
  } catch (e) {
    console.error('保存评价失败', e)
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

  // 统计：数量 / 平均分 / 各星级分布（下标 0 对应 1 星）
  const getStats = (locationId) => {
    const list = getReviewsByLocation(locationId)
    const count = list.length
    const distribution = [0, 0, 0, 0, 0]
    let sum = 0
    list.forEach(r => {
      sum += r.rating
      if (r.rating >= 1 && r.rating <= 5) distribution[r.rating - 1] += 1
    })
    return {
      count,
      avg: count ? Number((sum / count).toFixed(1)) : 0,
      distribution
    }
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
    const safeRating = Math.min(5, Math.max(1, Number(rating) || 0))
    if (!safeRating) return false

    const idx = reviewsRef.value.findIndex(
      r => r.locationId === rid && r.roleKey === roleKey
    )

    const record = {
      id: idx >= 0 ? reviewsRef.value[idx].id : Date.now(),
      locationId: rid,
      roleKey,
      userName,
      rating: safeRating,
      content: (content || '').trim(),
      timestamp: Date.now()
    }

    if (idx >= 0) {
      reviewsRef.value.splice(idx, 1, record)
    } else {
      reviewsRef.value.unshift(record)
    }

    saveToStorage()
    return true
  }

  const removeReview = (id) => {
    const index = reviewsRef.value.findIndex(r => r.id === Number(id))
    if (index >= 0) {
      reviewsRef.value.splice(index, 1)
      saveToStorage()
      return true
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
