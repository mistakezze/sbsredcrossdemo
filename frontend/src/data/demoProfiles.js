// 独立的展示资料。电话使用虚构号段，邮箱使用示例域名。
const profiles = {
  guest: {
    number: 105, name: '苏晴', nickname: '梧桐树下', occupation: '学生',
    bio: '喜欢在周末逛博物馆，收集沿途的纪念章。'
  },
  member: {
    number: 101, name: '顾以宁', nickname: '沿江慢走', occupation: '平面设计师',
    bio: '喜欢拍老建筑，也喜欢找出老照片里同一个街角。'
  },
  volunteer: {
    number: 102, name: '林夏', nickname: '夏天的风', occupation: '护士',
    bio: '周末在社区做急救科普，偶尔也带队走访救护旧址。'
  },
  venue: {
    number: 103, name: '陆文博', nickname: '申城记忆馆', occupation: '场馆讲解员',
    bio: '负责场馆导览和活动预约，欢迎来听上海的故事。'
  },
  admin: {
    number: 104, name: '程悦', nickname: '小程', occupation: '平台运营',
    bio: '负责核对地点资料、跟进活动发布和处理社区反馈。'
  }
}

const districts = ['黄浦', '静安', '徐汇', '虹口', '杨浦', '长宁', '普陀']
const occupations = ['学生', '教师', '摄影师', '编辑', '设计师']
const bios = [
  '常坐地铁去探访旧址，出站后喜欢绕路走走。',
  '喜欢听志愿讲解，回来把故事写在旅行手帐里。',
  '记录街巷里的历史建筑，也留意它们今天的模样。'
]

export function getDemoProfile(user) {
  const number = user.simulated ? Number(user.id.split('_')[1]) : profiles[user.key].number
  const serial = String(number).padStart(4, '0')
  const profile = user.simulated ? {
    name: user.name,
    nickname: user.name.slice(1),
    occupation: occupations[number % occupations.length],
    bio: bios[number % bios.length]
  } : profiles[user.key]

  return {
    ...profile,
    id: 'SH-' + serial,
    district: '上海市 · ' + districts[number % districts.length] + '区',
    month: number % 12 + 1,
    day: number * 5 % 28 + 1,
    avatar: '',
    joined: `2025 年 ${number * 7 % 12 + 1} 月`,
    phone: '100 1904 ' + (6300 + number),
    email: 'sh' + serial + '@example.com'
  }
}
