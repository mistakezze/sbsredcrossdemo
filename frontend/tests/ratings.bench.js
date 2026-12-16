import assert from 'node:assert/strict'
import { ref } from 'vue'
import { ratingIndex } from '../src/utils/records.js'

// Same reactive array for both strategies. Each pass renders all 20 places once.
function previous(rows, id) {
  const list = rows.value.filter(r => r.locationId === id).sort((a, b) => b.timestamp - a.timestamp)
  const distribution = [0, 0, 0, 0, 0]
  let sum = 0
  for (const r of list) {
    sum += r.rating
    distribution[r.rating - 1]++
  }
  return { count: list.length, avg: list.length ? Number((sum / list.length).toFixed(1)) : 0, distribution }
}

for (const size of [7, 1000, 10000]) {
  const rows = ref(Array.from({ length: size }, (_, i) => ({
    timestamp: i, locationId: i % 20, rating: 1 + (i * 17 % 29) % 5
  })))
  const baseline = id => previous(rows, id)
  const indexed = ratingIndex(rows, 'locationId')
  const pass = fn => Array.from({ length: 20 }, (_, id) => fn(id))
  assert.deepEqual(pass(baseline), pass(indexed))
  const samples = [[], [], []]
  for (let n = 0; n < 15; n++) {
    rows.value[0].rating = 1 + n % 5
    let start = performance.now()
    const expected = pass(baseline)
    samples[0].push(performance.now() - start)
    start = performance.now()
    const rebuilt = pass(indexed)
    samples[1].push(performance.now() - start)
    assert.deepEqual(rebuilt, expected)
    start = performance.now()
    for (let i = 0; i < 100; i++) pass(indexed)
    samples[2].push((performance.now() - start) / 100)
  }
  const [old, rebuild, warm] = samples.map(times => times.sort((a,b) => a-b)[7])
  console.table({ size, old, rebuild, warm, rebuildSpeedup:old/rebuild, warmSpeedup:old/warm })
}
