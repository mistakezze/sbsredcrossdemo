import { HERITAGE_LOCATIONS } from './heritageLocations.js'
import { DEMO_VISIT_IDS, SIMULATED_USER_BY_ID } from './demoUsers.js'
import { landmarks, placeComment, activityComment } from './demoComments.js'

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
export function seedActivityReviews(data, now = Date.now()) {
  if (data.demoReviewsSeeded) return
  const comment = commentPicker(activityComment)
  const existing = new Set(data.reviews.map(r => r.roleKey + '/' + r.activityId))
  let id = data.reviews.reduce((max, r) => Math.max(max, Number(r.id) || 0), 600000)
  for (const event of data.activities) {
    if (event.reviewStatus !== 'approved' || !(event.endTime < now)) continue
    for (const row of data.enrollments) {
      if (!row.simulated || row.activityId !== event.id || row.timestamp > event.endTime) continue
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
