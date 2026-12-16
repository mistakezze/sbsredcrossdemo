const themes = [
  [/抗战|战时|南市/, ['战时救护']],
  [/医疗|救护|医院/, ['医疗机构', '战时救护']],
  [/青少年|学校|儿童|高校/, ['青少年工作', '学校红十字']],
  [/外交|国际|难民/, ['人道外交']],
  [/组织|旧址|制度/, ['诞生地', '创立定名', '组织旧址', '沪城分会', '地方红会建制', '当代红会']]
]

export function localItinerary(question, places, walk) {
  const categories = themes.find(([pattern]) => pattern.test(question))?.[1]
  const matches = categories ? places.filter(p => categories.some(category => p.category.includes(category))) : []
  const candidates = matches.length ? matches : walk.length ? walk : places
  const limit = /半天|3-4小时|精华/.test(question) ? 5 : /完整|全部/.test(question) ? candidates.length : 6
  const steps = candidates.slice(0, limit).map(place => ({
    name: place.name,
    meta: [place.location, place.category].join(' · '),
    desc: place.description,
    history: place.history,
    highlights: place.highlights,
    practical_tips: [place.visitNote || '参观前请确认开放时间。']
  }))
  return {
    question, steps, mocked: true,
    routeGenerationProcess: `在线规划暂不可用。按${matches.length ? '主题' : '默认顺序'}从本站地点库选取了 ${steps.length} 站。`,
    summary: ['此路线未核对实时交通和开放情况。部分旧址仅适合在外部参观。']
  }
}
