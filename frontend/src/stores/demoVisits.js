import { buildVisits } from '../data/demoHistory.js'

const versionKey = 'redcross_demo_visits_v1'

// 一次生成全部账号的足迹和对应的评论，旧记录优先。保留原有数组格式。
function initializeVisits(defaultReviews) {
  if (localStorage.getItem(versionKey)) return
  const { checkins, reviews } = buildVisits(Date.now())
  const stored = JSON.parse(localStorage.getItem('redcross_reviews') || 'null') ?? defaultReviews
  if (!Array.isArray(stored)) return
  const existing = new Set(stored.map(row => row.roleKey + '/' + row.locationId))
  const visits = new Map()
  for (const [key, rows] of checkins) {
    const storageKey = 'redcross_checkins_' + key
    const prior = JSON.parse(localStorage.getItem(storageKey) || '[]')
    if (!Array.isArray(prior)) continue
    const records = new Map(prior.map(row => [row.locationId, row]))
    const added = rows.filter(row => !records.has(row.locationId))
    for (const row of added) records.set(row.locationId, row)
    visits.set(key, records)
    if (added.length) localStorage.setItem(storageKey, JSON.stringify([...prior, ...added]))
  }
  const added = reviews.filter(row => {
    const visit = visits.get(row.roleKey)?.get(row.locationId)
    return visit?.simulated && !existing.has(row.roleKey + '/' + row.locationId)
  })
  localStorage.setItem('redcross_reviews', JSON.stringify([...stored, ...added]))
  localStorage.setItem(versionKey, '1')
}

const DAY = 86400000
// 原有角色的种子评价
export const seedReviews = [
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

try {
  initializeVisits(seedReviews)
} catch (error) {
  console.error("初始化模拟打卡与评价失败", error)
}
