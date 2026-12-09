const SOURCE_CHINA = '《中国红十字运动馆上、中篇》展陈稿'
const SOURCE_SHANGHAI = '《上海红十字运动馆上、中篇》展陈稿'

/**
 * Shanghai heritage places extracted from the two exhibition drafts.
 * Coordinates are street-level positions for historical addresses. Several
 * buildings have been demolished or repurposed, so the map presents the
 * documented location rather than a claim that the original building survives.
 */
export const HERITAGE_LOCATIONS = [
  {
    id: 101,
    name: '万国红十字会上海支会成立会议地',
    location: '上海市黄浦区 · 南京东路与广西路一带',
    category: '诞生地',
    era: 'history',
    description:
      '1904年3月10日，中、英、法、德、美等国45位人士在上海英租界工部局集会，成立万国红十字会上海支会董事会。',
    history:
      '文献记载，会场位于当时的上海英租界工部局大楼，今南京东路、广西路一带。沈敦和、施则敬等9人被推举为办事董事，中国红十字运动由此进入正式组织阶段。',
    highlights: ['万国红十字会上海支会董事会成立', '中外人士共同发起战地救护', '中国红十字运动的重要起点'],
    visitNote: '旧址建筑已发生变迁，可按文献地址在南京东路、广西路一带辨认历史街区。',
    source: SOURCE_CHINA,
    image: '',
    color: '#ef5654',
    lat: 31.2369,
    lng: 121.4764
  },
  {
    id: 102,
    name: '上海万国红十字会办公旧址',
    location: '上海市黄浦区 · 盆汤弄丝业会馆旧址',
    category: '组织旧址',
    era: 'history',
    description:
      '1904年3月17日，首次办事董事会决定将组织定名为上海万国红十字会，办公地点设于盆汤弄丝业会馆。',
    history:
      '上海万国红十字会随后在东北设立分会并开展难民救济、医疗救护和募捐。1904年7月12日，组织制定《上海万国红十字会暂行简明章程》。',
    highlights: ['上海万国红十字会正式定名', '早期会务办公地', '日俄战争难民救济组织中心'],
    visitNote: '原会馆建筑现状需以现场为准，建议结合南京东路历史街区一并探访。',
    source: SOURCE_CHINA,
    image: '',
    color: '#d94750',
    lat: 31.2374,
    lng: 121.4752
  },
  {
    id: 103,
    name: '中国红十字会总办事处旧址',
    location: '上海市黄浦区 · 九江路望平街东首28号旧址',
    category: '组织旧址',
    era: 'history',
    description:
      '1912年京沪合并后，上海红十字会定名为中国红十字会总会总办事处，管理全国分会、医务、募捐、赈济和防疫事务。',
    history:
      '展陈稿记载总办事处同仁合影地為上海市九江路望平街东首28号。总办事处是北京总会之外负责全国会务的重要机构，体现上海在中国红十字组织体系中的枢纽地位。',
    highlights: ['京沪合并后的上海总办事处', '管理全国分会与会务', '统筹医务、赈济和防疫'],
    visitNote: '旧址已不按原貌开放，地图位置用于标记文献所载历史会址。',
    source: SOURCE_CHINA,
    image: '',
    color: '#81021f',
    lat: 31.2345,
    lng: 121.478
  },
  {
    id: 104,
    name: '中国红十字会沪城分会旧址',
    location: '上海市黄浦区 · 光启路179号',
    category: '沪城分会',
    era: 'history',
    description:
      '1911年辛亥革命爆发，中国红十字会沪城分会成立，会址设于光启路179号，并参与上海光复中的战地救护。',
    history:
      '沪城分会是上海市红十字会的前身。1913年开设分会医院，为民众施种牛痘；1920年改名为中国红十字会上海市分会。',
    highlights: ['上海市红十字会前身', '参与上海光复战地救护', '设立分会医院服务市民'],
    visitNote: '历史会址位于上海老城厢光启路沿线，现状以现场建筑为准。',
    source: SOURCE_SHANGHAI,
    image: '',
    color: '#f05d5b',
    lat: 31.2252,
    lng: 121.4898
  },
  {
    id: 105,
    name: '中国红十字会总医院旧址',
    location: '上海市静安区 · 华山医院现址',
    category: '医疗机构',
    era: 'history',
    description:
      '1910年春、夏，中国红十字会总医院和医学堂相继落成，总医院即今天的复旦大学附属华山医院。',
    history:
      '总医院和医学堂的建立，使红十字救护从临时救助延伸到医学教育、护理培养和持续医疗服务。1922年，中国红十字会总医院护士学校开办。',
    highlights: ['中国红十字会早期总医院', '医学堂与护理教育', '红十字医疗救护体系的重要节点'],
    visitNote: '华山医院为正在运行的医疗机构，参观时请保持安静并遵守医院秩序。',
    source: SOURCE_CHINA,
    image: '',
    color: '#c52943',
    lat: 31.2145,
    lng: 121.4444
  },
  {
    id: 106,
    name: '中国红十字会天津路分院旧址',
    location: '上海市黄浦区 · 天津路沿线',
    category: '医疗机构',
    era: 'history',
    description:
      '1910年底，中国红十字会在上海天津路分设分院，与总医院、医学堂共同构成早期红十字医疗网络。',
    history:
      '天津路分院承担城市医疗救护任务，是总医院之外面向城区的重要服务节点。展陈稿明确记载分院于1910年底设立。',
    highlights: ['1910年设立的分院', '城区医疗救护网络', '与总医院协同服务'],
    visitNote: '文献提供道路级位置，原分院建筑与门牌状态需以现场考证为准。',
    source: SOURCE_CHINA,
    image: '',
    color: '#e05d55',
    lat: 31.2363,
    lng: 121.4834
  },
  {
    id: 107,
    name: '中国红十字会十六铺分院旧址',
    location: '上海市黄浦区 · 十六铺一带',
    category: '医疗机构',
    era: 'history',
    description:
      '1910年底，中国红十字会同时在十六铺设立分院，为码头、商埠和城市南部居民提供医疗服务。',
    history:
      '十六铺是近代上海重要的水陆交通和商业区域。分院设置体现了红十字医疗网络沿城市交通与人口密集区布局的特点。',
    highlights: ['1910年设立的分院', '面向十六铺商埠与社区', '上海南部城区医疗节点'],
    visitNote: '原分院建筑已发生变化，地图采用文献所述十六铺片区位置。',
    source: SOURCE_CHINA,
    image: '',
    color: '#ef5654',
    lat: 31.2255,
    lng: 121.4997
  },
  {
    id: 108,
    name: '上海国际委员会办公旧址',
    location: '上海市黄浦区 · 国际饭店',
    category: '战时救护',
    era: 'history',
    description:
      '淞沪抗战期间，中国红十字会（上海）国际委员会开展难民救济与医疗援助，国际饭店是其办公地之一。',
    history:
      '1937年上海沦陷前后，上海国际委员会联络中外人士，参与伤兵救护、难民安置和国际救援物资募集，是上海红十字战时人道行动的重要组织。',
    highlights: ['上海国际委员会办公地之一', '淞沪抗战人道救援', '中外合作与物资募集'],
    visitNote: '国际饭店仍在运营，建议外观参观，不进入非公共区域。',
    source: SOURCE_SHANGHAI,
    image: '',
    color: '#8f1931',
    lat: 31.2337,
    lng: 121.4725
  },
  {
    id: 109,
    name: '中国红十字会上海办事处合署旧址',
    location: '上海市静安区 · 新闸路856号',
    category: '组织旧址',
    era: 'history',
    description:
      '1947年，中国红十字会总会在上海设立办事处，并与上海市分会合署办公于新闸路856号。',
    history:
      '抗战结束后，红十字组织逐步复员。上海办事处与市分会合署办公，承接会务恢复、医疗服务和战后救助等工作。',
    highlights: ['1947年总会上海办事处', '与上海市分会合署办公', '战后组织恢复的重要节点'],
    visitNote: '旧址现用途以现场为准，建议以街道外观和历史标识为主要探访内容。',
    source: SOURCE_SHANGHAI,
    image: '',
    color: '#a20b2b',
    lat: 31.2387,
    lng: 121.4553
  },
  {
    id: 110,
    name: '上海市分会汉口路办公旧址',
    location: '上海市黄浦区 · 汉口路223号',
    category: '组织旧址',
    era: 'history',
    description:
      '1953年至1992年，中国红十字会上海市分会以汉口路223号为办公旧址。',
    history:
      '这一时期，市分会业务逐步纳入卫生体系，开展医疗救护、卫生宣传、红十字卫生站建设、回国日侨服务及青少年工作。',
    highlights: ['1953—1992年办公旧址', '上海红十字组织长期办公地', '医疗救护与卫生服务发展'],
    visitNote: '建筑现状和开放条件需以现场为准，地图位置用于标记文献所载办公旧址。',
    source: SOURCE_SHANGHAI,
    image: '',
    color: '#81021f',
    lat: 31.2342,
    lng: 121.4792
  },
  {
    id: 111,
    name: '上海市红十字会现址',
    location: '上海市静安区 · 北京西路1400弄1号',
    category: '当代红会',
    era: 'modern',
    description:
      '1992年7月，上海市红十字会迁至北京西路1400弄1号独立办公，形成长期稳定的组织办公地点。',
    history:
      '改革开放后，上海恢复红十字组织网络，逐步拓展救护培训、无偿献血、青少年工作、人道救助和国际交流。北京西路现址见证了上海市红十字会的制度化发展。',
    highlights: ['1992年迁入独立办公', '上海市红十字会现址', '当代红十字事业组织中心'],
    visitNote: '办公场所是否对外开放以官方通知为准，建议提前查询。',
    source: SOURCE_SHANGHAI,
    image: '',
    color: '#c12c45',
    lat: 31.2332,
    lng: 121.4457
  },
  {
    id: 112,
    name: '南市难民区旧址',
    location: '上海市黄浦区 · 原南市难民区一带',
    category: '战时救护',
    era: 'history',
    description:
      '1937年至1940年，南市难民区承担难民收容与救助工作，上海市分会负责旦华小学校收容所并开设国医诊所。',
    history:
      '淞沪抗战期间，上海红十字志愿者在难民区施粥、提供医疗和安置服务。1937年11月上海沦陷后，难民区仍持续运作，至1940年6月关闭。',
    highlights: ['旦华小学校收容所', '难民施粥与医疗救助', '上海战时人道救援现场'],
    visitNote: '原难民区范围较大，地图以老城厢南市片区作为历史位置参考。',
    source: SOURCE_SHANGHAI,
    image: '',
    color: '#a50d2e',
    lat: 31.2263,
    lng: 121.492
  },
  {
    id: 113,
    name: '上海火车南站救护旧址',
    location: '上海市黄浦区 · 原上海火车南站一带',
    category: '战时救护',
    era: 'history',
    description:
      '1937年淞沪抗战期间，上海红十字救护员在被炸毁的上海火车南站开展伤员救护。',
    history:
      '铁路车站是战时伤员转运和难民流动的重要节点。红十字救护人员在此参与现场急救、伤员转运和灾民救助，见证战争中的城市人道行动。',
    highlights: ['被炸毁车站的现场救护', '伤员急救与转运', '淞沪抗战红十字行动'],
    visitNote: '原车站建筑已毁，地图采用文献所载旧上海南站片区位置。',
    source: SOURCE_SHANGHAI,
    image: '',
    color: '#ef5654',
    lat: 31.2126,
    lng: 121.4889
  },
  {
    id: 114,
    name: '吴淞港人道救助旧址',
    location: '上海市宝山区 · 吴淞港一带',
    category: '人道外交',
    era: 'modern',
    description:
      '1953年上海市分会在吴淞港协助3000余名日侨及家属回国；1988年又在此参与越南难民救助。',
    history:
      '上海市分会设立回国日侨招待所，为遣返人员提供生活与医疗服务。改革开放后，吴淞港继续成为上海红十字组织参与国际人道救助的重要现场。',
    highlights: ['日侨及家属回国服务', '越南难民救助', '上海红十字国际人道行动'],
    visitNote: '吴淞港为运行中的港区，建议在公共区域了解历史，不进入作业区域。',
    source: SOURCE_SHANGHAI,
    image: '',
    color: '#d55458',
    lat: 31.393,
    lng: 121.505
  },
  {
    id: 115,
    name: '上海市少年宫红十字活动点',
    location: '上海市静安区 · 上海市少年宫',
    category: '青少年工作',
    era: 'modern',
    description:
      '上海红十字青少年曾在上海市少年宫开展爱国卫生和红十字主题活动。',
    history:
      '改革开放后，上海市红十字会恢复青少年工作，通过夏令营、救护培训、卫生宣传和志愿服务培养青少年的红十字意识。',
    highlights: ['红十字青少年活动', '爱国卫生运动', '青少年生命教育'],
    visitNote: '校外参观按上海市少年宫公开开放安排进行。',
    source: SOURCE_CHINA,
    image: '',
    color: '#f47a76',
    lat: 31.2258,
    lng: 121.4548
  },
  {
    id: 116,
    name: '复旦大学红十字会成立地',
    location: '上海市杨浦区 · 复旦大学',
    category: '学校红十字',
    era: 'modern',
    description:
      '1989年上海市高等院校红十字工作委员会成立，同年复旦大学建立红十字会。',
    history:
      '高校红十字组织把急救培训、志愿服务、无偿献血和人道教育带入校园，是上海红十字青少年工作的重要延伸。',
    highlights: ['1989年成立校红十字会', '高校红十字工作网络', '青年志愿服务与救护培训'],
    visitNote: '校园进入和开放安排以学校管理规定为准。',
    source: SOURCE_SHANGHAI,
    image: '',
    color: '#c43b50',
    lat: 31.2985,
    lng: 121.503
  },
  {
    id: 117,
    name: '华东政法学院红十字会成立地',
    location: '上海市长宁区 · 华东政法学院旧址',
    category: '学校红十字',
    era: 'modern',
    description:
      '1989年，华东政法学院成立红十字会，与复旦大学等高校共同拓展上海学校红十字工作。',
    history:
      '在上海市高等院校红十字工作委员会推动下，高校红十字会开展急救教育、无偿献血宣传和青年志愿服务，形成校园人道教育网络。',
    highlights: ['1989年成立校红十字会', '高校红十字委员会推动', '校园人道教育'],
    visitNote: '现校园隶属华东政法大学，进入方式以学校公开规定为准。',
    source: SOURCE_SHANGHAI,
    image: '',
    color: '#a5243e',
    lat: 31.22,
    lng: 121.4165
  }
]

export const SHANGHAI_RED_CROSS_ROUTE = {
  id: 'shanghai-red-cross-century',
  title: '上海红十字百年历史路线',
  duration: '约 1 天',
  transport: '地铁 + 步行',
  summary:
    '以时间为线索，从1904年上海万国红十字会成立地出发，经早期医疗机构、沪城分会、战时救护与组织办公旧址，抵达上海市红十字会现址。',
  stopIds: [101, 102, 105, 104, 103, 108, 113, 112, 109, 110, 111]
}

export const HERITAGE_SOURCE_NOTE =
  '地点内容整理自中国红十字运动馆与上海红十字运动馆展陈稿；旧址建筑现状和开放信息以现场及官方发布为准。'
