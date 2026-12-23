import { getDemoProfile } from './demoProfiles.js'
import { rankedDemoUsers } from './demoUsers.js'
import { nextId } from '../utils/records.js'

const notes = {
  training: ['第一次参加急救培训，希望多练习。', '想重点学习心肺复苏。', '会提前到场参加分组练习。'],
  volunteer: ['愿意协助现场签到。', '可以参加活动前的志愿者培训。', '愿意配合现场分组。'],
  lecture: ['希望参加现场问答。', '想了解相关的延伸阅读资料。', '请告知入场签到地点。'],
  blood: ['请提前告知集合时间。', '希望了解现场流程。', '会按预约时间到场。'],
  fundraiser: ['计划步行完成全程。', '希望了解沿途补给点的位置。', '愿意参加沿途讲解。']
}

function demoDetails(user, activity, timestamp) {
  // 模拟历史报名使用虚构资料快照，不读取浏览器里后来填写的个人信息。
  const profile = getDemoProfile(user)
  const number = profile.number ?? Number(user.id.slice(-3))
  const contact = ['明华', '文静', '子涵', '晓东', '佳敏', '晓云'][number % 6]
  const options = notes[activity.type] || ['按时到场。']
  return {
    userName: profile.nickname,
    fullName: profile.name,
    phone: profile.phone.replace(/\s/g, ''),
    emergencyContact: profile.name[0] + contact + '（家人）',
    emergencyPhone: '1001904' + (8000 + number),
    notes: options[(number + activity.id) % options.length],
    timestamp,
    consentedAt: timestamp,
    simulated: true
  }
}

// 新旧浏览器均只添加一次，刷新时不延长时间，也不恢复已取消的报名或已删除的活动。
export function seedAttendanceDemo(data, now) {
  if (data.attendanceDemoSeeded) return false
  const hour = 3600000
  const activity = {
    id: nextId(data.activities),
    title: '社区急救体验日（模拟签到测试）',
    type: 'training',
    venue: '上海 · 红十字模拟实训室',
    desc: '本场仅用于测试签到。注册用户和志愿者已预先报名，可在活动详情出示签到码。切换到管理员或企业/地点用户后，打开报名名单，扫码、选择二维码图片或手动签到。',
    highlights: ['二维码签到', '手动签到', '模拟活动'],
    startTime: now - hour,
    endTime: now + 7 * 24 * hour,
    capacity: 30,
    organizerRole: 'venue',
    organizerName: '企业/地点用户',
    createdAt: now - 24 * hour,
    reviewStatus: 'approved',
    reviewedAt: now - 23 * hour,
    reviewedBy: '管理员'
  }
  data.activities.unshift(activity)
  for (const roleKey of ['member', 'volunteer']) {
    data.enrollments.push({
      id: nextId(data.enrollments), activityId: activity.id, roleKey,
      ...demoDetails({ key: roleKey }, activity, now - 2 * hour)
    })
  }
  data.attendanceDemoSeeded = true
  return true
}

// 只在新建演示数据或升级旧版预设名额时运行。消费完 baseEnrolled 就移除它，
// 之后取消报名、修改资料或删除活动都不会触发重新补位。
export function materializeEnrollments({ activities, enrollments }, now = Date.now()) {
  let nextId = enrollments.reduce((max, row) => Math.max(max, Number(row.id) || 0), 700000) + 1
  for (const activity of activities) {
    const count = Number(activity.baseEnrolled)
    delete activity.baseEnrolled
    if (!(count > 0)) continue
    const existing = enrollments.filter(row => row.activityId === activity.id)
    const assigned = new Set(existing.map(row => row.roleKey))

    // 老版本的两条演示报名只有账号和报名时间。已编辑过的报名表原样保留。
    for (const row of existing) {
      const placeholder = (row.id === 1 && activity.id === 2002 && row.roleKey === 'member')
        || (row.id === 2 && activity.id === 2005 && row.roleKey === 'volunteer')
      if (placeholder && !('fullName' in row) && !('phone' in row)) {
        Object.assign(row, demoDetails({ key:row.roleKey }, activity, row.timestamp))
      }
    }

    const available = Math.max(0, activity.capacity - existing.length)
    const users = rankedDemoUsers(activity)
      .filter(user => !assigned.has(user.id))
      .slice(0, Math.min(count, available))
    const end = Math.min(now, activity.startTime)
    const start = Math.min(activity.createdAt ?? end, end)
    users.forEach((user, index) => {
      const timestamp = start + Math.floor((end - start) * (index + 1) / (users.length + 1))
      enrollments.push({
        id: nextId++, activityId: activity.id, roleKey: user.id,
        ...demoDetails(user, activity, timestamp)
      })
    })
  }
}
