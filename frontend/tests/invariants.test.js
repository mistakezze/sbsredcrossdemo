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
  value: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) }, configurable: true
})
const { useReviewStore } = await import('../src/stores/reviewStore.js')
const { useCheckinStore } = await import('../src/stores/checkinStore.js')
const { useActivityStore, isValidCapacity } = await import('../src/stores/activityStore.js')
const { ROLES, useUserStore } = await import('../src/stores/userStore.js')
const { SIMULATED_REGISTERED_USERS } = await import('../src/data/demoUsers.js')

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
    for (const review of ratings) {
      const event = activities.activities.value.find(item => item.id === review.activityId)
      const entry = activities.enrollments.value.find(item => item.id === review.enrollmentId)
      assert.equal(entry.activityId, event.id)
      assert.ok(entry.timestamp < event.endTime && event.endTime < review.timestamp)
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

for (const [name, db, field, stats] of [
  ['places', useReviewStore(), 'locationId', 'getStats'],
  ['activities', useActivityStore(), 'activityId', 'statsOf']
]) test(name + ' rating distribution agrees with a full recount after arbitrary edits', t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1700000000000 })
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
        const rows = db.reviews.value.filter(r => r[field] === id && r.roleKey === roleKey)
        assert.equal(rows.length, 1)
        if (model.has(key)) assert.equal(rows[0].id, model.get(key).id)
        model.set(key, { id: rows[0].id, target: id, rating })
      }
    }
    const expected = [...model.values()].filter(r => r.target === id)
    const result = db[stats](String(id))
    assert.deepEqual(result.distribution, [1,2,3,4,5].map(star => expected.filter(r => r.rating === star).length))
    assert.equal(result.count, expected.length)
    assert.equal(result.avg, expected.length ? Number((expected.reduce((s,r) => s+r.rating,0)/expected.length).toFixed(1)) : 0)
    result.distribution.fill(-1)
    assert.equal(db[stats](id).distribution.reduce((a,b) => a+b), result.count)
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
