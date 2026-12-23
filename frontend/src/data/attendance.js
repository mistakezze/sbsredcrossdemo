// 活动签到凭证与旧报名行整理。
// 凭证是每条报名独立生成的高熵随机串，不编码姓名、手机号、账号等个人信息。
const TOKEN_PREFIX = 'RCATT1-'
const TOKEN_BYTES = 24
const CHECK_IN_METHODS = new Set(['qr', 'manual', 'simulated'])

export const hasCheckedIn = row => Number.isFinite(row?.checkedInAt) && row.checkedInAt > 0

export function createAttendanceToken() {
  if (typeof globalThis.crypto?.getRandomValues !== 'function') {
    throw new Error('当前环境无法生成安全的签到凭证')
  }
  const bytes = new Uint8Array(TOKEN_BYTES)
  globalThis.crypto.getRandomValues(bytes)
  let hex = ''
  for (const byte of bytes) hex += byte.toString(16).padStart(2, '0')
  return TOKEN_PREFIX + hex
}

export function uniqueAttendanceToken(taken = new Set()) {
  const used = taken instanceof Set ? taken : new Set(taken)
  for (let attempt = 0; attempt < 8; attempt++) {
    const token = createAttendanceToken()
    if (!used.has(token)) return token
  }
  throw new Error('无法生成唯一的签到凭证')
}

// 幂等地补齐签到字段与凭证。已有有效签到和凭证保持不变；取消后重新报名的新行会获得新凭证。
export function normalizeAttendance(data) {
  let changed = false
  if (!Array.isArray(data.activities)) { data.activities = []; changed = true }
  if (!Array.isArray(data.enrollments)) { data.enrollments = []; changed = true }
  if (!Array.isArray(data.reviews)) { data.reviews = []; changed = true }

  const rows = data.enrollments.filter(row => row && typeof row === 'object')
  const tokens = new Set()
  const needToken = []
  // 先保留所有唯一旧凭证，再补缺失或重复的，避免新随机串和稍后读到的旧凭证撞车。
  for (const row of rows) {
    const token = row.attendanceToken
    if (typeof token === 'string' && token && !tokens.has(token)) tokens.add(token)
    else needToken.push(row)
  }
  for (const row of needToken) {
    const token = uniqueAttendanceToken(tokens)
    row.attendanceToken = token
    tokens.add(token)
    changed = true
  }

  for (const row of rows) {
    const raw = row.checkedInAt
    const numeric = typeof raw === 'number' || (typeof raw === 'string' && raw.trim() !== '')
      ? Number(raw)
      : NaN
    if (Number.isFinite(numeric) && numeric > 0) {
      if (row.checkedInAt !== numeric) { row.checkedInAt = numeric; changed = true }
      if (!CHECK_IN_METHODS.has(row.checkInMethod)) {
        row.checkInMethod = row.simulated ? 'simulated' : 'manual'
        changed = true
      }
      if (typeof row.checkedInBy !== 'string') { row.checkedInBy = ''; changed = true }
    } else {
      if (row.checkedInAt !== null) { row.checkedInAt = null; changed = true }
      if (row.checkInMethod !== '') { row.checkInMethod = ''; changed = true }
      if (row.checkedInBy !== '') { row.checkedInBy = ''; changed = true }
    }
  }
  return changed
}
