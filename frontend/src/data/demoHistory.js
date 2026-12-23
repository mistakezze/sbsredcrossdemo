import { HERITAGE_LOCATIONS } from './heritageLocations.js'
import { DEMO_VISIT_IDS, SIMULATED_USER_BY_ID } from './demoUsers.js'
import { landmarks, placeComment, activityComment } from './demoComments.js'
import { hasCheckedIn, normalizeAttendance } from './attendance.js'

const DAY = 86400000
const places = new Map(HERITAGE_LOCATIONS.map(place => [place.id, place]))

// 同一地点或活动轮换星级与文案，保留较多好评，也包含中、差评。
function commentPicker(write) {
  const counts = new Map()
  const ratings = [5, 4, 3, 5, 2, 4, 5, 4, 3, 5, 1, 4, 5, 3, 4, 5, 2, 5, 4, 5]
  return id => {
    const n = counts.get(id) || 0
    counts.set(id, n + 1)
    const rating = ratings[(n + id * 7) % ratings.length]
    const key = id + '/' + rating
    const index = counts.get(key) || 0
    counts.set(key, index + 1)
    return { rating, content: write(id, rating, index) }
  }
}

const noteTemplates = [
  (a, b) => '回去查一下' + b + '。',
  a => '今天拍下了' + a + '，留着和老照片对照。',
  (a, b) => '这次最想记下的是' + b + '。',
  a => '在地图上标出了' + a + '，下次带朋友再走一遍。',
  (a, b) => '手帐里留了一页，准备整理' + b + '。'
]

export function buildVisits(now) {
  const checkins = new Map()
  const reviews = []
  const comment = commentPicker(placeComment)
  const format = new Intl.DateTimeFormat('zh-CN', {
    year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit'
  })
  for (const [roleKey, ids] of DEMO_VISIT_IDS) {
    const number = Number(roleKey.slice(-3))
    const rows = ids.map((locationId, i) => {
      const place = places.get(locationId)
      const date = new Date(now - (2 + number % 13 + i * (4 + number % 9)) * DAY)
      date.setHours(9 + (number + i * 3) % 8, (number * 7 + i * 11) % 60, 0, 0)
      const timestamp = date.getTime()
      const index = number * 10 + i
      if (i < 3 + number % 3) {
        reviews.push({
          id: 400000 + index, roleKey, locationId, userName: SIMULATED_USER_BY_ID.get(roleKey).name,
          timestamp: timestamp + (25 + index % 300) * 60000, simulated: true, ...comment(locationId)
        })
      }
      return {
        id: 500000 + index, roleKey, locationId, locationName: place.name, location: place.location,
        category: place.category, era: place.era, timestamp, checkinTime: format.format(timestamp),
        note: noteTemplates[(number + i) % noteTemplates.length](...landmarks[locationId]), simulated: true
      }
    })
    checkins.set(roleKey, rows)
  }
  return { checkins, reviews }
}

// 仅从实际存在、已经结束的预设活动报名中生成，不从喜好或推荐结果推断参与。
// 独立调用时也只认该场报名已有的有效签到，且签到时刻必须在活动时间窗内。
export function seedActivityReviews(data, now = Date.now()) {
  if (data.demoReviewsSeeded) return
  const comment = commentPicker(activityComment)
  const existing = new Set(data.reviews.map(r => r.roleKey + '/' + r.activityId))
  let id = data.reviews.reduce((max, r) => Math.max(max, Number(r.id) || 0), 600000)
  for (const event of data.activities) {
    const start = Number(event.startTime)
    const end = Number(event.endTime)
    if ((event.reviewStatus ?? 'approved') !== 'approved' ||
      !Number.isFinite(start) || !Number.isFinite(end) || end >= now) continue
    for (const row of data.enrollments) {
      if (!row.simulated || row.activityId !== event.id || !hasCheckedIn(row)) continue
      const checkedInAt = row.checkedInAt
      if (checkedInAt < start || checkedInAt >= end || checkedInAt > now) continue
      const user = SIMULATED_USER_BY_ID.get(row.roleKey)
      const key = row.roleKey + '/' + event.id
      if (!user || existing.has(key)) continue
      const delay = (15 + (Number(user.id.slice(-3)) * 47 + event.id) % 2280) * 60000
      data.reviews.push({
        id: ++id, activityId: event.id, roleKey: user.id, userName: user.name,
        simulated: true, enrollmentId: row.id,
        timestamp: Math.min(now, event.endTime + delay), ...comment(event.id)
      })
      existing.add(key)
    }
  }
  data.demoReviewsSeeded = true
}

// 旧版 buildSeed 曾内置的 8 条演示评价，原样移到这里作为迁移识别的唯一来源。
// 新初始化不再写入它们；只有 id、activityId、roleKey、rating、content 全部未改，
// 且未挂接现有报名签到的原封样例才会清理。
export const LEGACY_DEMO_SEED_REVIEWS = Object.freeze([
  Object.freeze({
    id: 3001, activityId: 2005, roleKey: 'volunteer', rating: 5,
    content: '流程安排得很顺，从填表到献血不到 40 分钟。护士会一直问状态，第一次献血也不紧张。'
  }),
  Object.freeze({
    id: 3002, activityId: 2005, roleKey: 'member', rating: 4,
    content: '纪念徽章挺好看，就是现场排队人有点多，建议分时段预约。'
  }),
  Object.freeze({
    id: 3003, activityId: 2006, roleKey: 'member', rating: 5,
    content: '五公里走下来不累，沿途的红十字历史打卡点设计得很有心，边走边学。'
  }),
  Object.freeze({
    id: 3004, activityId: 2008, roleKey: 'volunteer', rating: 4,
    content: '讨论很深入，原著段落读起来有点门槛，但领读的人解释得很清楚。'
  }),
  Object.freeze({
    id: 3005, activityId: 2009, roleKey: 'volunteer', rating: 5,
    content: '两天学完收获很大，AED 实操反复练了好几轮，考核前老师会逐个纠正动作。'
  }),
  Object.freeze({
    id: 3006, activityId: 2009, roleKey: 'member', rating: 4,
    content: '课程内容扎实，就是暑期人多，实操器材需要轮流用，建议再加一组。'
  }),
  Object.freeze({
    id: 3007, activityId: 2010, roleKey: 'volunteer', rating: 5,
    content: '陪老人聊了一下午，有位爷爷讲了很多老上海的故事。做志愿服务最治愈的一次。'
  }),
  Object.freeze({
    id: 3008, activityId: 2010, roleKey: 'member', rating: 4,
    content: '活动很有意义，不过岗前培训只有半小时，第一次去有点不知道怎么开口。'
  })
])

// 保留旧的编号集合导出，但编号本身不再作为删除依据。
export const LEGACY_DEMO_SEED_REVIEW_IDS = new Set(LEGACY_DEMO_SEED_REVIEWS.map(review => review.id))

const legacyDemoSeedById = new Map(LEGACY_DEMO_SEED_REVIEWS.map(review => [review.id, review]))

function stableHash(text) {
  let hash = 2166136261
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

// 在活动时间窗内为模拟报名确定性地分配一个签到时刻，并保证不早于报名时间、不晚于活动结束。
export function simulatedCheckInTime(row, activity) {
  const start = Number(activity.startTime)
  const end = Number(activity.endTime)
  const enrolledAt = Number(row.timestamp)
  if (![start, end, enrolledAt].every(Number.isFinite)) return null
  const endEdge = Math.floor(end) - 1
  const startEdge = Math.ceil(start)
  if (endEdge < startEdge || enrolledAt > endEdge) return null
  const lower = Math.min(endEdge, Math.max(startEdge, Math.ceil(enrolledAt)))
  if (lower > endEdge) return null
  const span = endEdge - lower + 1
  const hash = stableHash(`${row.id}|${row.activityId}|${row.roleKey}`)
  return lower + Math.floor((hash / 4294967296) * span)
}

// 依实际报名补签到：只处理已结束、已通过审核的活动里的 100 个模拟账号报名。
// 旧账号（如志愿者角色）的演示报名不冒充签到；未来/进行中活动也不预签。
// 只补尚未签到的行，因此重复迁移不会改动已有的签到时间或方式。
export function seedActivityAttendance(data, now = Date.now()) {
  let changed = false
  const events = new Map((data.activities || []).map(event => [Number(event.id), event]))
  for (const row of data.enrollments || []) {
    // 已人工撤销的模拟签到在活动结束后也不能被自动补回。
    if (!row?.simulated || row.checkInRevokedAt || !SIMULATED_USER_BY_ID.has(row.roleKey) || hasCheckedIn(row)) continue
    const event = events.get(Number(row.activityId))
    if (!event || (event.reviewStatus ?? 'approved') !== 'approved') continue
    if (!(Number(event.endTime) <= now)) continue
    const time = simulatedCheckInTime(row, event)
    if (time == null || time > now) continue
    row.checkedInAt = time
    row.checkInMethod = 'simulated'
    row.checkedInBy = 'simulated'
    changed = true
  }
  return changed
}

function retireLegacyDemoSeedReviews(data) {
  if (!Array.isArray(data.reviews)) return false
  let changed = false
  for (let i = data.reviews.length - 1; i >= 0; i--) {
    const review = data.reviews[i]
    const seed = review && legacyDemoSeedById.get(review.id)
    if (seed && !review.simulated && !review.enrollmentId && review.activityId === seed.activityId &&
      review.roleKey === seed.roleKey && review.rating === seed.rating &&
      review.content === seed.content) {
      data.reviews.splice(i, 1)
      changed = true
    }
  }
  return changed
}

// 兼容旧 localStorage 的幂等迁移：整理字段/凭证、补模拟签到、清理旧演示种子评价。
// 返回是否发生了实际变更，调用方据此决定是否写回存储。
export function migrateActivityAttendance(data, now = Date.now()) {
  if (!data || typeof data !== 'object') return false
  let changed = false
  if (retireLegacyDemoSeedReviews(data)) changed = true
  if (normalizeAttendance(data)) changed = true
  if (seedActivityAttendance(data, now)) changed = true
  return changed
}
