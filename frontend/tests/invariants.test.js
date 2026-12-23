import test from 'node:test'
import assert from 'node:assert/strict'
import { HERITAGE_LOCATIONS as places, SHANGHAI_RED_CROSS_ROUTE as walk } from '../src/data/heritageLocations.js'
import { MUSEUM_HALLS } from '../src/data/museumContent.js'
import { haversineKm, wgs84ToGcj02, gcj02ToWgs84 } from '../src/utils/coordTransform.js'
import { useTypewriter } from '../src/composables/useTypewriter.js'
import { localItinerary } from '../src/utils/localItinerary.js'

// In-memory fixture. Never read or mutate the browser profile.
const storage = new Map()
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key)
  },
  configurable: true
})
const { useReviewStore } = await import('../src/stores/reviewStore.js')
const { useCheckinStore } = await import('../src/stores/checkinStore.js')
const { useActivityStore, isValidCapacity, activityStatus } = await import('../src/stores/activityStore.js')
const { ROLES, useUserStore } = await import('../src/stores/userStore.js')
const { SIMULATED_REGISTERED_USERS } = await import('../src/data/demoUsers.js')
const { nicknameOf } = await import('../src/stores/profileStore.js')
const {
  migrateActivityAttendance, seedActivityReviews, LEGACY_DEMO_SEED_REVIEWS
} = await import('../src/data/demoHistory.js')

const DAY = 86400000
const ACTIVITY_STATE_KEY = 'redcross_activity_state_v2'
let freshStoreSerial = 0

// 每个新测试用独立的模块实例读取内存 localStorage，避免测试间共享可变 state。
async function freshActivityStore(t, { state, now } = {}) {
  const user = useUserStore()
  const previousRole = user.currentRoleKey.value
  const hadState = storage.has(ACTIVITY_STATE_KEY)
  const previousState = storage.get(ACTIVITY_STATE_KEY)
  const hadStoredRole = storage.has('redcross_current_role')
  const previousStoredRole = storage.get('redcross_current_role')
  if (state === undefined) storage.delete(ACTIVITY_STATE_KEY)
  else storage.set(ACTIVITY_STATE_KEY, JSON.stringify(state))
  if (now !== undefined) t.mock.timers.enable({ apis: ['Date'], now })
  const loaded = await import(`../src/stores/activityStore.js?fresh=${++freshStoreSerial}`)
  const db = loaded.useActivityStore()
  t.after(() => {
    user.setRole(previousRole)
    if (hadState) storage.set(ACTIVITY_STATE_KEY, previousState)
    else storage.delete(ACTIVITY_STATE_KEY)
    if (hadStoredRole) storage.set('redcross_current_role', previousStoredRole)
    else storage.delete('redcross_current_role')
  })
  return db
}

function generator(seed) {
  return n => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor(seed * n / 2 ** 32)
  }
}

test('all stops are unique, ordered on the polyline and connected by exactly one leg per pair', () => {
  assert.equal(new Set(places.map(p => p.id)).size, places.length)
  assert.equal(walk.stopIds.length, 5)
  assert.equal(new Set(walk.stopIds).size, walk.stopIds.length)
  const indexes = walk.stopIds.map(id => {
    const point = places.find(p => p.id === id)
    return walk.geometry.findIndex(([x, y]) => x === point.lng && y === point.lat)
  })
  assert.equal(indexes[0], 0)
  assert.equal(indexes.at(-1), walk.geometry.length - 1)
  assert.equal(walk.walkingLegs.length, indexes.length - 1)
  walk.walkingLegs.forEach(({ from, to, distance, duration }, i) => {
    assert.ok(indexes[i] < indexes[i + 1])
    assert.deepEqual([from, to], walk.stopIds.slice(i, i + 2))
    assert.ok(distance > 0 && duration > 0)
  })
  for (const [field, expected] of [['distance', walk.walkingDistance], ['duration', walk.walkingDuration]]) {
    const total = walk.walkingLegs.reduce((sum, leg) => sum + leg[field], 0)
    assert.ok(Math.abs(total - expected) < 0.01)
  }
})

test('every hall has a valid initial selection and unique section keys', () => {
  assert.equal(new Set(MUSEUM_HALLS.map(h => h.key)).size, MUSEUM_HALLS.length)
  for (const { sections } of MUSEUM_HALLS) {
    assert.ok(sections.length > 0)
    assert.equal(new Set(sections.map(s => s.key)).size, sections.length)
    for (const s of sections) if (s.directory) {
      for (const row of s.directory.rows) assert.equal(row.length, s.directory.columns.length)
    }
  }
})

test('local AI fallback honors themes and returns only unique known locations', () => {
  for (const [question, categories] of [
    ['以医疗救护为主的历史路线', ['医疗机构', '战时救护']],
    ['红十字青少年与高校路线', ['青少年工作', '学校红十字']],
    ['人道外交与难民救助路线', ['人道外交']],
    ['1904组织起源旧址路线', ['诞生地', '创立定名', '组织旧址', '沪城分会', '地方红会建制', '当代红会']]
  ]) {
    const result = localItinerary(question, places, walk.stopIds.map(id => places.find(p => p.id === id)))
    assert.ok(result.steps.length > 0)
    assert.ok(result.steps.every(step => categories.some(category => places.find(p => p.name === step.name)?.category.includes(category))))
    assert.equal(new Set(result.steps.map(step => step.name)).size, result.steps.length)
    assert.ok(result.steps.every(step => places.some(place => place.name === step.name)))
  }
})

test('activity capacity accepts only whole seats from 1 through 999', () => {
  for (let n = 1; n <= 999; n++) assert.equal(isValidCapacity(n), true)
  for (const value of [0, -1, 0.5, 1.5, 999.1, 1000, NaN, Infinity, '']) assert.equal(isValidCapacity(value), false)
})

test('enrollment transitions preserve capacity and membership for all reachable small groups', t => {
  const { currentRoleKey, setRole } = useUserStore()
  const original = currentRoleKey.value
  setRole('venue')
  t.after(() => setRole(original))
  const now = 1700000000000
  t.mock.timers.enable({ apis: ['Date'], now })
  const db = useActivityStore()
  const members = ['a', 'b', 'c', 'd']
  const event = { title: 'test', type: 'training', venue: 'test', desc: '', startTime: now+1, endTime: now+2 }
  const create = capacity => db.createActivity({ ...event, capacity }, { roleKey: 'venue' })
  assert.equal(create(1.5), 0)
  for (let capacity = 1; capacity <= members.length; capacity++) {
    const id = create(capacity)
    assert.equal(db.enroll(id, 'a'), false)
    db.approveActivity(id)
    assert.equal(db.enroll(id, 'guest'), false)
    for (let mask = 0; mask < 2 ** members.length; mask++) {
      const group = members.filter((_, i) => mask & (1 << i))
      if (group.length > capacity) continue
      for (const member of group) assert.ok(db.enroll(id, member))
      for (const member of members) for (const add of [true, false]) {
        const expected = new Set(group)
        const success = add ? expected.size < capacity && !expected.has(member) : expected.has(member)
        const action = add ? db.enroll : db.cancelEnroll
        assert.equal(action(String(id), member), success)
        if (success) add ? expected.add(member) : expected.delete(member)
        const rows = db.enrollmentsOf(id)
        assert.deepEqual(new Set(rows.map(r => r.roleKey)), expected)
        assert.equal(new Set(rows.map(r => r.id)).size, rows.length)
        assert.equal(db.enrolledCount(id), expected.size)
        if (success) assert.ok((add ? db.cancelEnroll : db.enroll)(id, member))
      }
      group.forEach(member => db.cancelEnroll(id, member))
    }
    db.enroll(id, 'a')
    db.removeActivity(id)
    assert.deepEqual(db.enrollmentsOf(id), [])
  }
  const ended = create(1)
  db.approveActivity(ended)
  t.mock.timers.tick(2)
  assert.equal(db.enroll(ended, 'a'), false)
  db.removeActivity(ended)
})

test('activity rosters are restricted to their publisher and administrators; seat counts stay public', t => {
  const { currentRoleKey, setRole } = useUserStore()
  const initial = currentRoleKey.value
  t.after(() => setRole(initial))
  const db = useActivityStore()
  const count = db.enrolledCount(2002)
  for (const role of ['guest','member','volunteer','registered_001','venue','admin']) {
    assert.ok(setRole(role))
    assert.equal(db.enrolledCount(2002), count)
    assert.equal(db.canViewRoster(2001), role === 'admin')
    assert.equal(db.canViewRoster(2002), ['venue','admin'].includes(role))
    assert.equal(db.canViewRoster(-1), false)
    assert.equal(db.enrollmentsOf(2002).length, ['venue','admin'].includes(role) ? 53 : 0)
    assert.ok(db.enrollments.value.every(row => row.roleKey === role))
  }
})

test('every preset seat is a complete unique signup belonging to a demo account', t => {
  const db = useActivityStore()
  const { currentRoleKey, setRole } = useUserStore()
  const initial = currentRoleKey.value
  t.after(() => setRole(initial))
  setRole('admin')
  const expected = [41,53,27,96,89,100,12,35,30,20]
  const registered = new Map(SIMULATED_REGISTERED_USERS.map(user => [user.id, user]))
  const ids = new Set()
  for (const [i, count] of expected.entries()) {
    const activity = db.activities.value.find(item => item.id === 2001 + i)
    const rows = db.enrollmentsOf(activity.id)
    assert.equal(db.enrolledCount(activity.id), count)
    assert.equal(rows.length, count)
    assert.equal(new Set(rows.map(row => row.roleKey)).size, count)
    assert.ok(count <= activity.capacity)
    for (const row of rows) {
      ids.add(row.id)
      assert.ok(row.timestamp >= activity.createdAt && row.timestamp < activity.startTime)
      assert.ok(row.fullName && row.notes && row.emergencyContact && row.consentedAt)
      assert.match(row.phone, /^1\d{10}$/)
      assert.match(row.emergencyPhone, /^1\d{10}$/)
      if (row.roleKey.startsWith('registered_')) {
        assert.equal(registered.get(row.roleKey).name, row.fullName)
      }
    }
  }
  assert.equal(ids.size, 503)
  assert.equal(db.activities.value.find(item => item.id === 2006).capacity, 300)
  for (const key of registered.keys()) {
    setRole(key)
    assert.ok(db.enrollments.value.some(row => row.activityId === 2006))
  }
})

test('legacy seat migration preserves submitted data and never replaces cancelled seats', async () => {
  const { materializeEnrollments } = await import('../src/data/demoEnrollments.js')
  const existing = [
    { id:42, activityId:2006, roleKey:'registered_001', fullName:'已有姓名', notes:'保留' },
    { id:43, activityId:2006, roleKey:'member', fullName:'其他报名' }
  ]
  const data = {
    activities:[{ id:2006, type:'fundraiser', capacity:300, baseEnrolled:264, createdAt:10, startTime:5000 }],
    enrollments:structuredClone(existing)
  }
  materializeEnrollments(data, 4000)
  assert.equal(data.enrollments.length, 101)
  assert.deepEqual(data.enrollments.slice(0,2), existing)
  assert.equal(new Set(data.enrollments.map(row => row.roleKey)).size, 101)
  data.enrollments.pop()
  const reloaded = JSON.parse(JSON.stringify(data))
  materializeEnrollments(reloaded, 4500)
  assert.deepEqual(reloaded, data)
})

test('demo comments reference real visits and completed registrations for the same account', t => {
  const { currentRoleKey, setRole } = useUserStore()
  const initial = currentRoleKey.value
  t.after(() => setRole(initial))
  const visits = useCheckinStore()
  const locations = useReviewStore()
  const activities = useActivityStore()
  const placeRows = locations.reviews.value.filter(row => row.simulated)
  const eventRows = activities.reviews.value.filter(row => row.simulated)
  for (const rows of [placeRows,eventRows]) {
    assert.equal(new Set(rows.map(row => row.id)).size, rows.length)
    assert.equal(new Set(rows.map(row => row.roleKey)).size, 100)
    assert.equal(new Set(rows.map(row => row.rating)).size, 5)
    assert.ok(rows.every(row => row.content.trim() && row.timestamp <= Date.now()))
  }
  for (const user of SIMULATED_REGISTERED_USERS) {
    setRole(user.id)
    const seen = visits.checkins.value
    assert.ok(seen.length >= 5 && seen.every(row => row.note && row.locationName && row.checkinTime))
    assert.equal(new Set(seen.map(row => row.locationId)).size, seen.length)
    const posts = placeRows.filter(row => row.roleKey === user.id)
    assert.equal(new Set(posts.map(row => row.locationId)).size, posts.length)
    for (const review of posts) {
      const visit = seen.find(row => row.locationId === review.locationId)
      assert.ok(visit && visit.timestamp <= review.timestamp)
    }
    const ratings = eventRows.filter(row => row.roleKey === user.id)
    assert.equal(new Set(ratings.map(row => row.activityId)).size, ratings.length)
    const checked = activities.enrollments.value.filter(row => row.checkedInAt)
    assert.ok(checked.length >= 1)
    for (const review of ratings) {
      const event = activities.activities.value.find(item => item.id === review.activityId)
      const entry = activities.enrollments.value.find(item => item.id === review.enrollmentId)
      assert.equal(entry.activityId, event.id)
      assert.ok(entry.timestamp < event.endTime && event.endTime < review.timestamp)
      assert.equal(entry.checkInMethod, 'simulated')
      assert.equal(entry.checkedInBy, 'simulated')
      assert.ok(entry.checkedInAt >= event.startTime && entry.checkedInAt < event.endTime)
      assert.ok(entry.checkedInAt <= review.timestamp)
    }
    assert.equal(activities.canReview(2001, user.id), false)
  }
})

test('Shanghai coordinates round-trip and spherical distances stay finite, including antipodes', () => {
  const pick = generator(1904)
  const points = walk.geometry.concat(Array.from({ length: 1500 }, () => [120.9 + pick(15000)/1e4, 30.7 + pick(12000)/1e4]))
  for (const [lng, lat] of points) {
    const p = wgs84ToGcj02(lat, lng)
    const q = gcj02ToWgs84(p.lat, p.lng)
    assert.ok(haversineKm(lat, lng, q.lat, q.lng) < 0.00001)
  }
  for (let i = 0; i <= 9000; i++) {
    const lat = i / 100
    const d = haversineKm(lat, 0, -lat, 180)
    assert.ok(Math.abs(d - Math.PI * 6371) < .001)
    assert.equal(d, haversineKm(-lat, 180, lat, 0))
    assert.equal(haversineKm(lat, 0, lat, 0), 0)
  }
})

test('generated check-in, edit and delete sequences preserve identity and uniqueness even in one millisecond', t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1700000000000 })
  const db = useCheckinStore()
  const model = new Map()
  const pick = generator(1024)
  for (let n = 0; n < 350; n++) {
    const place = 100 + pick(22)
    const old = model.get(place)
    const note = '备注 ' + n
    const op = pick(4)
    if (op === 0 && old) {
      assert.ok(db.removeCheckin(old.id))
      model.delete(place)
    } else if (op === 1 && old) {
      assert.ok(db.updateNote(old.id, note))
      old.note = note
    } else {
      const valid = places.some(p => p.id === place)
      assert.equal(db.addCheckin(String(place), note), valid)
      if (valid) {
        const id = db.getCheckinById(place).id
        if (old) assert.equal(id, old.id)
        model.set(place, { id, note })
      }
    }
    assert.equal(db.checkinCount.value, model.size)
    assert.equal(new Set(db.checkins.value.map(r => r.id)).size, model.size)
    for (const [key, row] of model) {
      assert.ok(db.hasCheckedIn(key))
      assert.equal(db.getCheckinNote(key), row.note)
      assert.equal(db.getCheckinById(row.id).locationId, key)
    }
  }
})

test('places rating distribution agrees with a full recount after arbitrary edits', t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1700000000000 })
  const db = useReviewStore()
  const pick = generator(99)
  const model = new Map()
  for (let n = 0; n < 300; n++) {
    const id = 900 + pick(4)
    const roleKey = 'visitor-' + pick(6)
    const key = id + '/' + roleKey
    const rating = [0, 1, 2, 3, 4, 5, 6, NaN, 2.5, Infinity][pick(10)]
    if (model.has(key) && pick(5) === 0) {
      assert.ok(db.removeReview(model.get(key).id))
      model.delete(key)
    } else {
      const valid = [1, 2, 3, 4, 5].includes(rating)
      assert.equal(db.addReview(id, { roleKey, rating, content: String(n) }), valid)
      if (valid) {
        const rows = db.reviews.value.filter(r => r.locationId === id && r.roleKey === roleKey)
        assert.equal(rows.length, 1)
        if (model.has(key)) assert.equal(rows[0].id, model.get(key).id)
        model.set(key, { id: rows[0].id, target: id, rating })
      }
    }
    const expected = [...model.values()].filter(r => r.target === id)
    const result = db.getStats(String(id))
    assert.deepEqual(result.distribution, [1,2,3,4,5].map(star => expected.filter(r => r.rating === star).length))
    assert.equal(result.count, expected.length)
    assert.equal(result.avg, expected.length ? Number((expected.reduce((s,r) => s+r.rating,0)/expected.length).toFixed(1)) : 0)
    result.distribution.fill(-1)
    assert.equal(db.getStats(id).distribution.reduce((a,b) => a+b), result.count)
  }
})

test('activity rating distribution survives eligible edits/removals and rejects ineligible writes', async t => {
  const now = 1800000000000
  const db = await freshActivityStore(t, { now })
  const { setRole } = useUserStore()
  setRole('venue')
  const id = db.createActivity({
    title: '评分统计测试', type: 'training', venue: '测试场馆', desc: '', highlights: [],
    startTime: now - 60000, endTime: now + 60000, capacity: 20
  }, { roleKey: 'venue', userName: '企业/地点用户' })
  assert.ok(id)
  assert.ok(db.approveActivity(id, '', { userName: '管理员' }))
  const reviewers = ['admin','venue','member','volunteer','registered_001','registered_002','registered_003','registered_004']
  for (const [i, roleKey] of reviewers.entries()) {
    assert.ok(db.enroll(id, roleKey, {
      fullName: '评分测试' + i, phone: '1380000' + String(1000 + i), consentedAt: now
    }))
  }
  setRole('admin')
  for (const row of db.enrollmentsOf(id)) assert.equal(db.checkInManual(id, row.id).ok, true)
  t.mock.timers.tick(60001)
  assert.equal(activityStatus(db.activities.value.find(activity => activity.id === id)), 'ended')

  const pick = generator(99)
  const model = new Map()
  for (let n = 0; n < 300; n++) {
    const roleKey = pick(4) === 0
      ? (pick(2) === 0 ? 'guest' : 'registered_099')
      : reviewers[pick(reviewers.length)]
    const key = roleKey
    const rating = [0, 1, 2, 3, 4, 5, 6, NaN, 2.5, Infinity][pick(10)]
    const eligible = reviewers.includes(roleKey)
    if (eligible && model.has(key) && pick(5) === 0) {
      assert.ok(db.removeReview(model.get(key).id))
      model.delete(key)
    } else {
      const valid = eligible && [1, 2, 3, 4, 5].includes(rating)
      setRole(roleKey)
      assert.equal(db.addReview(id, { roleKey, rating, content: String(n) }), valid)
      if (valid) {
        const rows = db.reviews.value.filter(r => r.activityId === id && r.roleKey === roleKey)
        assert.equal(rows.length, 1)
        if (model.has(key)) assert.equal(rows[0].id, model.get(key).id)
        model.set(key, { id: rows[0].id, rating })
      }
    }
    const expected = [...model.values()]
    const result = db.statsOf(String(id))
    assert.deepEqual(result.distribution, [1,2,3,4,5].map(star => expected.filter(r => r.rating === star).length))
    assert.equal(result.count, expected.length)
    assert.equal(result.avg, expected.length ? Number((expected.reduce((s,r) => s+r.rating,0)/expected.length).toFixed(1)) : 0)
    result.distribution.fill(-1)
    assert.equal(db.statsOf(id).distribution.reduce((a,b) => a+b), result.count)
  }
})

test('every account has the expected capability set and invalid switches leave the current account intact', () => {
  const db = useUserStore()
  for (const key of [...ROLES.map(r => r.key), ...SIMULATED_REGISTERED_USERS.map(u => u.id)]) {
    assert.ok(db.setRole(key))
    assert.equal(db.can('moderate'), key === 'admin')
    for (const action of ['uploadLocation','publishActivity']) assert.equal(db.can(action), ['admin','venue'].includes(key))
    for (const action of ['review','checkin','enrollActivity']) assert.equal(db.can(action), key !== 'guest')
    assert.equal(db.setRole('missing'), false)
    assert.equal(db.currentRoleKey.value, key)
  }
})

test('7a99a8c: one complete grapheme every 45 ms, restart and stop cancel the old stream', t => {
  const clock = t.mock.timers
  clock.enable({ apis: ['setTimeout'] })
  const writer = useTypewriter()
  const pick = generator(45)
  const alphabet = ['沪', 'A', '👩‍🚒', '🚢', 'e\u0301', '。']
  for (let n=0; n<50; n++) {
    const chars = Array.from({ length: pick(24) }, () => alphabet[pick(alphabet.length)])
    const source = chars.join('')
    writer.start('旧内容', false)
    clock.tick(170)
    writer.start(source, false)
    clock.tick(199)
    assert.equal(writer.text.value, '')
    for (let i = 0; i < chars.length; i++) {
      clock.tick(i ? 45 : 1)
      assert.equal(writer.text.value, chars.slice(0, i+1).join(''))
    }
    assert.equal(writer.typing.value, false)
    writer.start(source, false)
    writer.stop()
    clock.tick(500)
    assert.equal(writer.text.value, '')
    writer.start(source, true)
    assert.equal(writer.text.value, source)
    assert.equal(writer.typing.value, false)
  }
})

test('legacy demo review retirement removes only untouched presets and keeps same-id edits or reused numbers', () => {
  const now = 1800000000000
  assert.equal(LEGACY_DEMO_SEED_REVIEWS.length, 8)
  const untouched = {
    activities: [], enrollments: [],
    reviews: LEGACY_DEMO_SEED_REVIEWS.map(review => ({ ...review }))
  }
  assert.equal(migrateActivityAttendance(untouched, now), true)
  assert.deepEqual(untouched.reviews, [])

  const [contentSeed, ratingSeed, activitySeed, roleSeed, idSeed, reusedSeed, simulatedSeed, exactSeed]
    = LEGACY_DEMO_SEED_REVIEWS
  const edited = [
    { ...contentSeed, content: contentSeed.content + '（用户后来改写）' },
    { ...ratingSeed, rating: ratingSeed.rating === 5 ? 4 : 5 },
    { ...activitySeed, activityId: 9999 },
    { ...roleSeed, roleKey: roleSeed.roleKey === 'member' ? 'volunteer' : 'member' },
    { ...idSeed, id: 4999 },
    {
      id: reusedSeed.id, activityId: 9101, roleKey: 'member', userName: '注册用户',
      rating: 4, content: '用户复用旧编号写的真实评价', timestamp: now - 1000
    },
    { ...simulatedSeed, simulated: true },
    { ...exactSeed, enrollmentId: 321 }
  ]
  const data = { activities: [], enrollments: [], reviews: [{ ...exactSeed }, ...edited] }
  assert.equal(migrateActivityAttendance(data, now), true)
  assert.deepEqual(data.reviews, edited)
  assert.equal(migrateActivityAttendance(data, now), false)
})

test('legacy activity state migrates idempotently, keeps user reviews and only backfills real ended simulated signups', async t => {
  const now = 1800000000000
  const start = now - 2 * 3600000
  const end = now - 3600000
  const legacyRow = (id, activityId, roleKey, timestamp, extra = {}) => ({
    id, activityId, roleKey, userName: roleKey, fullName: '旧报名' + id,
    phone: '13800000000', consentedAt: timestamp, timestamp, ...extra
  })
  const legacy = {
    demoReviewsSeeded: true,
    activities: [
      {
        id: 9101, title: '已完成旧活动', type: 'lecture', venue: '测试场馆', desc: '', highlights: [],
        startTime: start, endTime: end, capacity: 10, organizerRole: 'admin', organizerName: '管理员',
        reviewStatus: 'approved', createdAt: start - 3600000
      },
      {
        id: 9102, title: '未来旧活动', type: 'lecture', venue: '测试场馆', desc: '', highlights: [],
        startTime: now + 3600000, endTime: now + 7200000, capacity: 10, organizerRole: 'admin',
        organizerName: '管理员', reviewStatus: 'approved', createdAt: now - 3600000
      },
      {
        id: 9103, title: '待审核旧活动', type: 'lecture', venue: '测试场馆', desc: '', highlights: [],
        startTime: start, endTime: end, capacity: 10, organizerRole: 'admin', organizerName: '管理员',
        reviewStatus: 'pending', createdAt: start - 3600000
      },
      {
        id: 2005, title: '旧版献血公益行动', type: 'blood', venue: '旧测试场馆', desc: '', highlights: [],
        startTime: now - 2 * DAY, endTime: now - 2 * DAY + 8 * 3600000, capacity: 100,
        organizerRole: 'venue', organizerName: '企业/地点用户', reviewStatus: 'approved',
        createdAt: now - 3 * DAY
      }
    ],
    enrollments: [
      legacyRow(11, 9101, 'registered_001', start - 1000, { simulated: true }),
      legacyRow(12, 9101, 'member', start - 1000),
      legacyRow(13, 9102, 'registered_002', now - 1000, { simulated: true }),
      legacyRow(14, 9103, 'registered_003', start - 1000, { simulated: true }),
      legacyRow(15, 9101, 'registered_004', end + 1000, { simulated: true })
    ],
    reviews: [
      {
        ...LEGACY_DEMO_SEED_REVIEWS[0], userName: '志愿者', timestamp: now - DAY * 14
      },
      {
        id: 3002, activityId: 9101, roleKey: 'member', userName: '注册用户',
        rating: 4, content: '用户复用旧编号写的真实评价', timestamp: end + 120000
      },
      {
        id: 777777, activityId: 9101, roleKey: 'member', userName: '注册用户',
        rating: 4, content: '用户自己写的旧评论', timestamp: end + 120000
      }
    ]
  }
  const db = await freshActivityStore(t, { state: legacy, now })
  const { setRole } = useUserStore()
  setRole('admin')
  const rows = db.activities.value.flatMap(activity => db.enrollmentsOf(activity.id))
  const byId = id => rows.find(row => row.id === id)
  assert.equal(rows.length, 5 + 2) // 旧报名与新增的两条签到演示报名
  assert.equal(db.reviews.value.length, 2)
  assert.equal(LEGACY_DEMO_SEED_REVIEWS.some(review => review.id === 3001), true)
  assert.equal(db.reviews.value.some(review => review.id === 3001), false)
  const reused = db.reviews.value.find(review => review.id === 3002)
  assert.equal(reused.roleKey, 'member')
  assert.equal(reused.activityId, 9101)
  assert.equal(reused.rating, 4)
  assert.equal(reused.content, '用户复用旧编号写的真实评价')
  assert.equal(reused.timestamp, end + 120000)
  const kept = db.reviews.value.find(review => review.id === 777777)
  assert.equal(kept.id, 777777)
  assert.equal(kept.roleKey, 'member')
  assert.equal(kept.rating, 4)
  assert.equal(kept.content, '用户自己写的旧评论')
  assert.equal(kept.timestamp, end + 120000)

  const backfilled = byId(11)
  assert.equal(backfilled.checkedInAt >= start && backfilled.checkedInAt < end, true)
  assert.equal(backfilled.checkedInAt <= now, true)
  assert.equal(backfilled.checkInMethod, 'simulated')
  assert.equal(backfilled.checkedInBy, 'simulated')
  for (const id of [12, 13, 14, 15]) {
    assert.equal(byId(id).checkedInAt, null)
    assert.equal(byId(id).checkInMethod, '')
    assert.equal(byId(id).checkedInBy, '')
  }
  assert.equal(new Set(rows.map(row => row.attendanceToken)).size, rows.length)
  assert.ok(rows.every(row => typeof row.attendanceToken === 'string' && row.attendanceToken.length >= 32))

  const persisted = JSON.parse(storage.get(ACTIVITY_STATE_KEY))
  assert.equal(migrateActivityAttendance(persisted, now), false)
  assert.deepEqual(JSON.parse(storage.get(ACTIVITY_STATE_KEY)), persisted)
  assert.equal(migrateActivityAttendance(JSON.parse(JSON.stringify(persisted)), now), false)

  // 用户旧评论不能丢；用户当前不具备新门槛，也不能借 addReview 改写旧评论。
  setRole('member')
  assert.equal(db.canReview(9101, 'member'), false)
  const before = JSON.stringify(db.reviews.value.find(review => review.id === 777777))
  assert.equal(db.addReview(9101, { roleKey: 'member', rating: 1, content: '试图绕过门槛编辑' }), false)
  assert.equal(JSON.stringify(db.reviews.value.find(review => review.id === 777777)), before)
})

test('seeding activity reviews directly requires an in-window check-in, not only an enrollment', () => {
  const now = 1800000000000
  const start = now - 3 * 3600000
  const end = now - 3600000
  const activity = { id: 9201, startTime: start, endTime: end, reviewStatus: 'approved' }
  const checkedIn = checkedInAt => ({ checkedInAt, checkInMethod: 'simulated', checkedInBy: 'simulated' })
  const row = (id, roleKey, extra = {}) => ({
    id, activityId: activity.id, roleKey, simulated: true, timestamp: start - 3600000, ...extra
  })
  const data = {
    activities: [activity],
    enrollments: [
      row(31, 'registered_001'),
      row(32, 'registered_002', checkedIn(start - 1)),
      row(33, 'registered_003', checkedIn(end)),
      row(34, 'registered_004', checkedIn(start)),
      row(35, 'registered_005', checkedIn(end - 1))
    ],
    reviews: []
  }
  seedActivityReviews(data, now)
  assert.equal(data.reviews.length, 2)
  assert.deepEqual(data.reviews.map(review => review.enrollmentId), [34, 35])
  for (const review of data.reviews) {
    const entry = data.enrollments.find(item => item.id === review.enrollmentId)
    assert.ok(entry)
    assert.ok(entry.checkedInAt >= start && entry.checkedInAt < end)
    assert.ok(review.timestamp >= entry.checkedInAt && review.timestamp <= now)
  }
  assert.equal(data.demoReviewsSeeded, true)
  seedActivityReviews(data, now)
  assert.equal(data.reviews.length, 2)
})

test('undo retains registration, checks organizer and time, and prevents automatic re-signing', async t => {
  const now = 1800000000000
  const db = await freshActivityStore(t, { now })
  const { setRole } = useUserStore()
  setRole('admin')
  const event = db.activities.value.find(a => a.id === 2001)
  const id = event.id
  const row = db.enrollmentsOf(id)[0]
  t.mock.timers.tick(event.startTime - now + 1)
  assert.ok(db.checkInQr(id, row.attendanceToken).ok)
  const first = db.enrollmentsOf(id)[0]
  for (const role of ['venue', 'guest', 'member', row.roleKey]) {
    setRole(role)
    assert.equal(db.undoCheckIn(id, row.id).ok, false)
  }
  setRole('admin')
  assert.equal(db.undoCheckIn(2002, row.id).ok, false)
  assert.equal(db.undoCheckIn(id, row.id, first.checkedInAt - 1).ok, false)
  assert.ok(db.undoCheckIn(id, row.id, first.checkedInAt).ok)
  assert.equal(db.undoCheckIn(id, row.id).ok, false)
  const restored = db.enrollmentsOf(id)[0]
  assert.deepEqual(restored, { ...row, checkInRevokedAt: Date.now(), checkInRevokedBy: 'admin' })
  t.mock.timers.tick(1000)
  assert.ok(db.checkInManual(id, row.id).ok)
  assert.equal(db.undoCheckIn(id, row.id, first.checkedInAt).ok, false)
  assert.ok(db.undoCheckIn(id, row.id).ok)
  const other = db.enrollmentsOf(id)[1]
  assert.ok(db.checkInManual(id, other.id).ok)
  t.mock.timers.tick(event.endTime - Date.now() + 1)
  assert.equal(db.undoCheckIn(id, other.id).ok, false)
  const reloaded = (await import(`../src/stores/activityStore.js?fresh=${++freshStoreSerial}`)).useActivityStore()
  setRole(row.roleKey)
  assert.equal(reloaded.enrollments.value.find(e => e.id === row.id).checkedInAt, null)
  assert.equal(reloaded.canReview(id), false)
  assert.equal(reloaded.addReview(id, { rating: 5, content: '未重新签到' }), false)
})

test('ongoing demo supports both sign-in methods and is seeded only once', async t => {
  const db = await freshActivityStore(t)
  const { setRole } = useUserStore()
  const event = db.activities.value.find(a => a.title.includes('模拟签到测试'))
  assert.equal(activityStatus(event), 'ongoing')
  setRole('member')
  const ticket = db.attendanceQr(event.id)
  assert.ok(ticket)
  setRole('venue')
  const rows = db.enrollmentsOf(event.id)
  assert.deepEqual(rows.map(row => row.roleKey), ['member', 'volunteer'])
  assert.ok(rows.every(row => !row.checkedInAt))
  assert.ok(db.checkInQr(event.id, ticket).ok)
  setRole('admin')
  assert.ok(db.checkInManual(event.id, rows[1].id).ok)
  const reload = async () => (await import(`../src/stores/activityStore.js?fresh=${++freshStoreSerial}`)).useActivityStore()
  const saved = await reload()
  assert.equal(saved.activities.value.filter(a => a.title === event.title).length, 1)
  assert.deepEqual(saved.enrollmentsOf(event.id).map(row => row.checkInMethod), ['qr', 'manual'])
  saved.removeActivity(event.id)
  assert.ok(!(await reload()).activities.value.some(a => a.title === event.title))
})

test('fresh demo seed covers all 100 simulated accounts and ties all 273 simulated reviews to in-window check-ins', async t => {
  const now = 1800000000000
  const db = await freshActivityStore(t, { now })
  const user = useUserStore()
  user.setRole('admin')
  const activities = db.activities.value
  const byId = new Map(activities.map(activity => [activity.id, activity]))
  const rows = activities.flatMap(activity => db.enrollmentsOf(activity.id))
  const registeredIds = new Set(SIMULATED_REGISTERED_USERS.map(account => account.id))
  const checked = rows.filter(row => row.checkedInAt)
  const reviews = db.reviews.value
  assert.equal(rows.length, 505)
  assert.equal(new Set(rows.map(row => row.attendanceToken)).size, rows.length)
  for (const row of rows) {
    assert.match(row.attendanceToken, /^RCATT1-[0-9a-f]{48}$/)
    assert.equal(row.attendanceToken.includes(row.roleKey), false)
    assert.equal(row.attendanceToken.includes(row.phone), false)
    assert.equal(row.attendanceToken.includes(row.fullName), false)
    assert.ok('checkedInAt' in row && 'checkInMethod' in row && 'checkedInBy' in row)
    const activity = byId.get(row.activityId)
    if (activity.endTime <= now) {
      if (row.simulated && registeredIds.has(row.roleKey)) {
        assert.equal(row.checkedInAt >= activity.startTime && row.checkedInAt < activity.endTime, true)
        assert.equal(row.checkedInAt <= now, true)
        assert.equal(row.checkInMethod, 'simulated')
        assert.equal(row.checkedInBy, 'simulated')
      } else {
        // 2005 年沿用旧版的 volunteer 角色报名不是 100 个模拟账号之一，不自动补签到。
        assert.equal(row.checkedInAt, null)
        assert.equal(row.checkInMethod, '')
        assert.equal(row.checkedInBy, '')
      }
    } else {
      assert.equal(row.checkedInAt, null)
      assert.equal(row.checkInMethod, '')
      assert.equal(row.checkedInBy, '')
    }
  }
  const checkedRegistered = checked.filter(row => registeredIds.has(row.roleKey))
  assert.equal(checkedRegistered.length, 273)
  assert.equal(new Set(checkedRegistered.map(row => row.roleKey)).size, 100)
  assert.equal(checked.length, 273)
  assert.equal(checked.every(row => registeredIds.has(row.roleKey) && row.simulated), true)
  const legacyVolunteer = rows.find(row => row.activityId === 2005 && row.roleKey === 'volunteer')
  assert.equal(legacyVolunteer.checkedInAt, null)

  assert.equal(reviews.length, 273)
  assert.equal(reviews.filter(review => review.simulated).length, 273)
  assert.equal(reviews.filter(review => !review.simulated).length, 0)
  assert.equal(new Set(reviews.map(review => review.roleKey)).size, 100)
  assert.equal(new Set(reviews.map(review => review.rating)).size, 5)
  const reviewKeys = new Set()
  for (const review of reviews) {
    const key = review.activityId + '/' + review.roleKey
    assert.equal(reviewKeys.has(key), false)
    reviewKeys.add(key)
    assert.ok(review.timestamp <= now)
    const activity = byId.get(review.activityId)
    assert.ok(activity && activity.reviewStatus === 'approved' && activity.endTime <= now)
    const entry = rows.find(row => row.id === review.enrollmentId)
    assert.ok(entry)
    assert.equal(entry.activityId, review.activityId)
    assert.equal(entry.roleKey, review.roleKey)
    assert.equal(entry.checkInMethod, 'simulated')
    assert.equal(entry.checkedInBy, 'simulated')
    assert.equal(entry.checkedInAt >= activity.startTime && entry.checkedInAt < activity.endTime, true)
    assert.equal(entry.checkedInAt <= review.timestamp, true)
  }
  assert.equal(reviewKeys.size, 273)

  for (const account of SIMULATED_REGISTERED_USERS) {
    user.setRole(account.id)
    const mine = db.enrollments.value.filter(row => row.checkedInAt)
    assert.ok(mine.length >= 1)
    assert.ok(mine.every(row => {
      const activity = byId.get(row.activityId)
      return activity.endTime <= now && row.checkInMethod === 'simulated' &&
        row.checkedInAt >= activity.startTime && row.checkedInAt < activity.endTime && row.checkedInAt <= now
    }))
    const enrolled2006 = db.enrollments.value.find(row => row.activityId === 2006)
    assert.equal(db.attendanceQr(2006), enrolled2006.attendanceToken)
  }

  user.setRole('admin')
  const upcomingRow = db.enrollmentsOf(2004)[0]
  user.setRole(upcomingRow.roleKey)
  assert.equal(db.attendanceQr(2004), upcomingRow.attendanceToken)
  assert.ok(db.attendanceQr(2004))
  user.setRole('guest')
  assert.equal(db.attendanceQr(2004), '')
  assert.equal(db.attendanceQr(-1), '')

  user.setRole('admin')
  const persistedBefore = storage.get(ACTIVITY_STATE_KEY)
  const reloaded = (await import(`../src/stores/activityStore.js?fresh=${++freshStoreSerial}`)).useActivityStore()
  assert.equal(storage.get(ACTIVITY_STATE_KEY), persistedBefore)
  user.setRole('admin')
  const rowsAgain = reloaded.activities.value.flatMap(activity => reloaded.enrollmentsOf(activity.id))
  const snapshot = list => list.map(row => [
    row.id, row.activityId, row.roleKey, row.attendanceToken,
    row.checkedInAt, row.checkInMethod, row.checkedInBy
  ])
  assert.deepEqual(snapshot(rowsAgain), snapshot(rows))
  assert.equal(reloaded.reviews.value.length, 273)
})

test('check-in requires publisher/admin and a matching pending enrollment during an approved ongoing activity', async t => {
  const now = 1800000000000
  const db = await freshActivityStore(t, { now })
  const user = useUserStore()
  user.setRole('venue')
  const id = db.createActivity({
    title: '签到权限测试', type: 'training', venue: '测试场馆', desc: '', highlights: [],
    startTime: now - 60000, endTime: now + 3600000, capacity: 10
  }, { roleKey: 'venue', userName: '企业/地点用户' })
  assert.ok(id)
  assert.ok(db.approveActivity(id, '', { userName: '管理员' }))
  assert.ok(db.enroll(id, 'member', { fullName: '测试用户甲', phone: '13800000001', consentedAt: now }))
  assert.ok(db.enroll(id, 'volunteer', { fullName: '测试用户乙', phone: '13800000002', consentedAt: now }))
  const memberRow = db.enrollmentsOf(id).find(row => row.roleKey === 'member')
  const volunteerRow = db.enrollmentsOf(id).find(row => row.roleKey === 'volunteer')

  const activity = db.activities.value.find(item => item.id === id)
  activity.reviewStatus = 'pending'
  user.setRole('admin')
  assert.equal(db.checkInManual(id, memberRow.id).ok, false)
  activity.reviewStatus = 'approved'

  user.setRole('member')
  const memberToken = db.attendanceQr(id)
  assert.ok(memberToken)
  assert.equal(memberToken, db.enrollments.value.find(row => row.activityId === id).attendanceToken)
  assert.equal(db.checkInManual(id, memberRow.id).ok, false)
  assert.equal(db.checkInQr(id, memberToken).ok, false)
  assert.equal(db.enrollments.value.find(row => row.activityId === id).checkedInAt, null)

  user.setRole('volunteer')
  const volunteerToken = db.attendanceQr(id)
  assert.equal(db.checkInManual(id, volunteerRow.id).ok, false)
  assert.equal(db.checkInQr(id, memberToken).ok, false)
  assert.equal(db.enrollments.value.find(row => row.activityId === id).checkedInAt, null)

  user.setRole('venue')
  const manual = db.checkInManual(id, memberRow.id)
  assert.equal(manual.ok, true)
  assert.equal(typeof manual.message, 'string')
  assert.ok(manual.message.length > 0)
  let row = db.enrollmentsOf(id).find(item => item.id === memberRow.id)
  assert.equal(row.checkedInAt, now)
  assert.equal(row.checkInMethod, 'manual')
  assert.equal(row.checkedInBy, 'venue')
  assert.equal(row.attendanceToken, memberToken)
  const afterManual = JSON.stringify(row)
  assert.equal(db.checkInManual(id, memberRow.id).ok, false)
  assert.equal(db.checkInQr(id, memberToken).ok, false)
  assert.equal(JSON.stringify(db.enrollmentsOf(id).find(item => item.id === memberRow.id)), afterManual)

  user.setRole('admin')
  const scanned = db.checkInQr(id, '  ' + volunteerToken + '\n')
  assert.equal(scanned.ok, true)
  row = db.enrollmentsOf(id).find(item => item.id === volunteerRow.id)
  assert.equal(row.checkedInAt, now)
  assert.equal(row.checkInMethod, 'qr')
  assert.equal(row.checkedInBy, 'admin')
  assert.equal(db.checkInQr(id, volunteerToken).ok, false)
  assert.equal(db.enrollmentsOf(id).find(item => item.id === volunteerRow.id).checkInMethod, 'qr')

  user.setRole('venue')
  assert.equal(db.checkInQr(id, 'RCATT1-not-a-real-code').ok, false)
  assert.equal(db.checkInQr(id, '').ok, false)
  assert.equal(db.checkInManual(id, 999999999).ok, false)

  const otherId = db.createActivity({
    title: '跨场签到测试', type: 'training', venue: '测试场馆', desc: '', highlights: [],
    startTime: now - 60000, endTime: now + 3600000, capacity: 5
  }, { roleKey: 'venue', userName: '企业/地点用户' })
  assert.ok(otherId)
  assert.notEqual(otherId, id)
  assert.ok(db.approveActivity(otherId, '', { userName: '管理员' }))
  assert.ok(db.enroll(otherId, 'registered_001', { fullName: '跨场用户', phone: '13800000003', consentedAt: now }))
  const otherRow = db.enrollmentsOf(otherId).find(row => row.roleKey === 'registered_001')
  user.setRole('registered_001')
  const otherToken = db.attendanceQr(otherId)
  assert.ok(otherToken)
  user.setRole('venue')
  assert.equal(db.checkInQr(id, otherToken).ok, false)
  assert.equal(db.checkInManual(id, otherRow.id).ok, false)
  assert.equal(db.enrollmentsOf(id).find(item => item.id === memberRow.id).checkedInAt, now)
  assert.equal(db.checkInQr(otherId, otherToken).ok, true)
})

test('attendance QR is available to an enrolled user early, but check-in and review wait for their status windows', async t => {
  const now = 1800000000000
  const db = await freshActivityStore(t, { now })
  const user = useUserStore()
  user.setRole('venue')
  const id = db.createActivity({
    title: '时间窗口测试', type: 'training', venue: '测试场馆', desc: '', highlights: [],
    startTime: now + 60000, endTime: now + 120000, capacity: 10
  }, { roleKey: 'venue', userName: '企业/地点用户' })
  assert.ok(id)
  assert.ok(db.approveActivity(id, '', { userName: '管理员' }))
  assert.ok(db.enroll(id, 'member', { fullName: '时间测试甲', phone: '13800000011', consentedAt: now }))
  assert.ok(db.enroll(id, 'volunteer', { fullName: '时间测试乙', phone: '13800000012', consentedAt: now }))
  const memberRow = db.enrollmentsOf(id).find(row => row.roleKey === 'member')
  const volunteerRow = db.enrollmentsOf(id).find(row => row.roleKey === 'volunteer')

  user.setRole('member')
  const memberToken = db.attendanceQr(id)
  assert.ok(memberToken)
  assert.equal(memberToken, memberRow.attendanceToken)
  assert.equal(memberToken.includes('member'), false)
  assert.equal(memberToken.includes('13800000011'), false)
  assert.equal(memberToken.includes(memberRow.fullName), false)
  assert.equal(db.enrollments.value.find(row => row.activityId === id).checkedInAt, null)
  user.setRole('volunteer')
  const volunteerToken = db.attendanceQr(id)
  assert.ok(volunteerToken)
  assert.notEqual(volunteerToken, memberToken)

  user.setRole('venue')
  assert.equal(db.checkInManual(id, memberRow.id).ok, false)
  assert.equal(db.checkInQr(id, memberToken).ok, false)
  t.mock.timers.tick(60001)
  assert.equal(activityStatus(db.activities.value.find(activity => activity.id === id)), 'ongoing')
  user.setRole('member')
  assert.equal(db.canReview(id, 'member'), false)
  assert.equal(db.addReview(id, { roleKey: 'member', rating: 5, content: '开始前/进行中不能评' }), false)
  user.setRole('venue')
  assert.equal(db.checkInQr(id, memberToken).ok, true)

  t.mock.timers.tick(60001)
  assert.equal(activityStatus(db.activities.value.find(activity => activity.id === id)), 'ended')
  user.setRole('venue')
  assert.equal(db.checkInManual(id, volunteerRow.id).ok, false)
  assert.equal(db.checkInQr(id, volunteerToken).ok, false)
  assert.equal(db.enrollmentsOf(id).find(row => row.id === volunteerRow.id).checkedInAt, null)
  user.setRole('member')
  const checked = db.enrollments.value.find(row => row.activityId === id)
  assert.equal(checked.checkedInAt, now + 60001)
  assert.equal(checked.checkInMethod, 'qr')
  assert.equal(checked.checkedInBy, 'venue')
  assert.equal(db.canReview(id, 'member'), true)
})

test('reviews require identity, permission, ended activity, own enrollment and a completed check-in', async t => {
  const now = 1800000000000
  const db = await freshActivityStore(t, { now })
  const user = useUserStore()
  user.setRole('venue')
  const id = db.createActivity({
    title: '评价门槛测试', type: 'training', venue: '测试场馆', desc: '', highlights: [],
    startTime: now - 60000, endTime: now + 60000, capacity: 10
  }, { roleKey: 'venue', userName: '企业/地点用户' })
  assert.ok(id)
  assert.ok(db.approveActivity(id, '', { userName: '管理员' }))
  for (const [name, phone] of [['member', '13800000021'], ['volunteer', '13800000022']]) {
    assert.ok(db.enroll(id, name, { fullName: '评价测试' + name, phone, consentedAt: now }))
  }
  const memberRow = db.enrollmentsOf(id).find(row => row.roleKey === 'member')

  user.setRole('member')
  assert.equal(db.canReview(id, 'member'), false)
  assert.equal(db.addReview(id, { roleKey: 'member', rating: 5, content: '进行中' }), false)
  assert.equal(db.reviews.value.filter(review => review.activityId === id).length, 0)

  user.setRole('venue')
  assert.equal(db.checkInManual(id, memberRow.id).ok, true)
  t.mock.timers.tick(60001)
  assert.equal(activityStatus(db.activities.value.find(activity => activity.id === id)), 'ended')

  user.setRole('member')
  assert.equal(db.canReview(id, 'member'), true)
  assert.equal(db.addReview(id, { roleKey: 'volunteer', rating: 5, content: '伪造他人身份' }), false)
  assert.equal(db.addReview(id, { roleKey: 'member', rating: 0, content: '无效评分' }), false)
  assert.equal(db.addReview(id, { roleKey: 'member', rating: 5, content: '   ' }), true)
  const mine = db.myReviewOf(id, 'member')
  assert.ok(mine)
  assert.equal(mine.roleKey, 'member')
  assert.equal(mine.userName, nicknameOf('member'))
  assert.equal(mine.enrollmentId, memberRow.id)
  assert.equal(mine.timestamp, now + 60001)
  assert.equal(mine.simulated, undefined)
  assert.equal(db.canReview(id, 'member'), false)
  const afterFirst = JSON.stringify(mine)
  assert.equal(db.addReview(id, { roleKey: 'member', rating: 5, content: '' }), false)
  assert.equal(JSON.stringify(db.myReviewOf(id, 'member')), afterFirst)
  assert.equal(db.addReview(id, { roleKey: 'member', rating: 4, content: '本人修改评价' }), true)
  const edited = db.myReviewOf(id, 'member')
  assert.equal(edited.id, mine.id)
  assert.equal(edited.rating, 4)
  assert.equal(edited.content, '本人修改评价')
  assert.equal(db.reviews.value.filter(review => review.activityId === id && review.roleKey === 'member').length, 1)

  for (const role of ['admin', 'guest', 'volunteer']) {
    user.setRole(role)
    assert.equal(db.canReview(id, role), false)
    const snapshot = JSON.stringify(db.reviews.value.filter(review => review.activityId === id))
    assert.equal(db.addReview(id, { roleKey: role, rating: 1, content: '无资格' }), false)
    assert.equal(db.addReview(id, { roleKey: 'member', userName: '管理员', rating: 1, content: '伪造编辑' }), false)
    assert.equal(JSON.stringify(db.reviews.value.filter(review => review.activityId === id)), snapshot)
  }
  user.setRole('admin')
  assert.equal(db.canReview(id, 'member'), false)
  assert.equal(db.addReview(id, { roleKey: 'member', rating: 1, content: '管理员也不能冒充' }), false)
  assert.equal(db.reviews.value.filter(review => review.activityId === id && review.roleKey === 'member').length, 1)

  // 普通注册账号也必须报名并签到；仅仅活动结束不再自动获得评价资格。
  user.setRole('venue')
  const secondId = db.createActivity({
    title: '未签到评价测试', type: 'lecture', venue: '测试场馆', desc: '', highlights: [],
    startTime: Date.now() - 60000, endTime: Date.now() + 60000, capacity: 5
  }, { roleKey: 'venue', userName: '企业/地点用户' })
  assert.ok(secondId)
  assert.ok(db.approveActivity(secondId, '', { userName: '管理员' }))
  assert.ok(db.enroll(secondId, 'volunteer', { fullName: '未签到者', phone: '13800000023', consentedAt: now }))
  t.mock.timers.tick(60001)
  user.setRole('volunteer')
  assert.equal(db.canReview(secondId, 'volunteer'), false)
  assert.equal(db.addReview(secondId, { roleKey: 'volunteer', rating: 5, content: '没有签到' }), false)
  assert.equal(db.reviews.value.filter(review => review.activityId === secondId).length, 0)
})

test('failed localStorage writes roll back manual/QR check-in and review mutations', async t => {
  const now = 1800000000000
  const db = await freshActivityStore(t, { now })
  const user = useUserStore()
  user.setRole('venue')
  const id = db.createActivity({
    title: '回滚测试', type: 'training', venue: '测试场馆', desc: '', highlights: [],
    startTime: now - 60000, endTime: now + 3600000, capacity: 10
  }, { roleKey: 'venue', userName: '企业/地点用户' })
  assert.ok(id)
  assert.ok(db.approveActivity(id, '', { userName: '管理员' }))
  assert.ok(db.enroll(id, 'member', { fullName: '回滚甲', phone: '13800000031', consentedAt: now }))
  assert.ok(db.enroll(id, 'volunteer', { fullName: '回滚乙', phone: '13800000032', consentedAt: now }))
  const memberRow = db.enrollmentsOf(id).find(row => row.roleKey === 'member')
  const volunteerRow = db.enrollmentsOf(id).find(row => row.roleKey === 'volunteer')
  user.setRole('member')
  assert.ok(db.attendanceQr(id))
  user.setRole('volunteer')
  const volunteerToken = db.attendanceQr(id)
  user.setRole('venue')

  const originalSetItem = localStorage.setItem
  const originalError = console.error
  let failWrites = false
  localStorage.setItem = (key, value) => {
    if (failWrites) throw new Error('QuotaExceededError')
    return originalSetItem(key, value)
  }
  console.error = () => {}
  try {
    failWrites = true
    const manual = db.checkInManual(id, memberRow.id)
    assert.equal(manual.ok, false)
    assert.equal(typeof manual.message, 'string')
    failWrites = false
    let stored = db.enrollmentsOf(id).find(row => row.id === memberRow.id)
    assert.equal(stored.checkedInAt, null)
    assert.equal(stored.checkInMethod, '')
    assert.equal(stored.checkedInBy, '')

    failWrites = true
    const qr = db.checkInQr(id, volunteerToken)
    assert.equal(qr.ok, false)
    failWrites = false
    stored = db.enrollmentsOf(id).find(row => row.id === volunteerRow.id)
    assert.equal(stored.checkedInAt, null)
    assert.equal(stored.checkInMethod, '')
    assert.equal(stored.checkedInBy, '')

    assert.equal(db.checkInManual(id, memberRow.id).ok, true)
    assert.equal(db.checkInQr(id, volunteerToken).ok, true)
    failWrites = true
    assert.equal(db.undoCheckIn(id, memberRow.id).ok, false)
    failWrites = false
    assert.equal(db.enrollmentsOf(id).find(row => row.id === memberRow.id).checkInMethod, 'manual')
    t.mock.timers.tick(3600001)
    assert.equal(activityStatus(db.activities.value.find(activity => activity.id === id)), 'ended')
    user.setRole('member')
    failWrites = true
    assert.equal(db.addReview(id, { roleKey: 'member', rating: 5, content: '写入失败的评论' }), false)
    failWrites = false
    assert.equal(db.reviews.value.some(review => review.activityId === id), false)
    assert.equal(db.addReview(id, { roleKey: 'member', rating: 5, content: '恢复后写入' }), true)
    assert.equal(db.reviews.value.filter(review => review.activityId === id).length, 1)
  } finally {
    localStorage.setItem = originalSetItem
    console.error = originalError
  }
})

test('cancelling an unchecked enrollment invalidates its old QR; checked-in enrollment cannot be cancelled', async t => {
  const now = 1800000000000
  const db = await freshActivityStore(t, { now })
  const user = useUserStore()
  user.setRole('venue')
  const id = db.createActivity({
    title: '取消重报测试', type: 'training', venue: '测试场馆', desc: '', highlights: [],
    startTime: now - 60000, endTime: now + 3600000, capacity: 10
  }, { roleKey: 'venue', userName: '企业/地点用户' })
  assert.ok(id)
  assert.ok(db.approveActivity(id, '', { userName: '管理员' }))
  assert.ok(db.enroll(id, 'member', { fullName: '重报测试', phone: '13800000041', consentedAt: now }))
  user.setRole('member')
  const first = db.enrollments.value.find(row => row.activityId === id)
  const firstToken = db.attendanceQr(id)
  assert.ok(firstToken)
  assert.equal(first.checkedInAt, null)
  assert.equal(db.cancelEnroll(id, 'member'), true)
  assert.equal(db.enrollments.value.some(row => row.activityId === id), false)
  assert.equal(db.attendanceQr(id), '')
  assert.equal(db.enroll(id, 'member', { fullName: '重报测试', phone: '13800000041', consentedAt: now }), true)
  const second = db.enrollments.value.find(row => row.activityId === id)
  const secondToken = db.attendanceQr(id)
  assert.ok(secondToken)
  assert.notEqual(secondToken, firstToken)
  assert.notEqual(second.attendanceToken, first.attendanceToken)

  user.setRole('venue')
  assert.equal(db.checkInQr(id, firstToken).ok, false)
  assert.equal(db.enrollmentsOf(id).find(row => row.roleKey === 'member').checkedInAt, null)
  assert.equal(db.checkInQr(id, secondToken).ok, true)
  user.setRole('member')
  const checked = db.enrollments.value.find(row => row.activityId === id)
  assert.ok(checked.checkedInAt)
  assert.equal(checked.checkInMethod, 'qr')
  assert.equal(db.cancelEnroll(id, 'member'), false)
  assert.equal(db.enrollments.value.filter(row => row.activityId === id).length, 1)
  assert.equal(db.enrollments.value.find(row => row.activityId === id).checkedInAt, checked.checkedInAt)
  assert.equal(db.attendanceQr(id), secondToken)
})
