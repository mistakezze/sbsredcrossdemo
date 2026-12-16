import { computed } from 'vue'

export const isRating = value => Number.isInteger(value) && value >= 1 && value <= 5

// Each store shares one index. Edits, insertions and deletes invalidate it.
export function ratingIndex(records, field) {
  const index = computed(() => {
    const groups = new Map()
    for (const record of records.value) {
      const rating = Number(record.rating)
      if (!isRating(rating)) continue
      const id = Number(record[field])
      if (!groups.has(id)) groups.set(id, { count: 0, sum: 0, distribution: [0, 0, 0, 0, 0] })
      const group = groups.get(id)
      group.count++
      group.sum += rating
      group.distribution[rating - 1]++
    }
    for (const group of groups.values()) group.avg = Number((group.sum / group.count).toFixed(1))
    return groups
  })
  return id => {
    const group = index.value.get(Number(id))
    return group
      ? { count: group.count, avg: group.avg, distribution: [...group.distribution] }
      : { count: 0, avg: 0, distribution: [0, 0, 0, 0, 0] }
  }
}

export function nextId(records) {
  return records.reduce((id, record) => Math.max(id, Number(record.id) + 1 || 0), Date.now())
}
