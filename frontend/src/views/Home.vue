<template>
  <div class="guide" :class="{ resumed }">
    <section class="cover">
      <div class="poster">
        <div class="cover-copy">
          <div class="dateline">
            <span aria-hidden="true"></span>上海 · 始于 1904 年<span aria-hidden="true"></span>
          </div>
          <h1><span>上海红十字</span><br><span>文化之旅</span><small aria-hidden="true">申城</small></h1>
          <p>沿着上海的街巷，走近历史旧址，<br>寻访中国红十字运动的起点。</p>
          <div class="cover-actions">
            <router-link class="start" to="/map">查看地图 <AppIcon name="arrowRight" size="18" /></router-link>
            <router-link to="/museum"><AppIcon name="book" size="17" /> 进入历史馆</router-link>
          </div>
        </div>
        <BundScene class="poster-art" />
        <div class="engraving" aria-hidden="true">
          <svg v-for="corner in 4" :key="corner" viewBox="0 0 60 60">
            <path d="M59 1H1V59M47 5H26V10H10V26H5V47M34 5V16H16V34H5" />
            <path fill="currentColor" stroke="none" d="M5 5h9L5 14zm15 15 16 5-9 2-2 9zm0 2 3 18-3 5zm2-2 18 3 5-3z"/>
          </svg>
        </div>
      </div>
    </section>

    <nav class="portal" aria-label="探索文化之旅">
      <router-link v-for="item in shortcuts" :key="item.to" v-reveal :to="item.to" :data-portal="item.icon">
        <span><strong>{{ item.title }}</strong><small>{{ item.hint }}</small></span>
        <GuideArt class="portal-art" :name="item.icon" />
      </router-link>
    </nav>

    <section class="archive">
      <div class="archive-head" v-reveal>
        <h2>城市档案</h2>
        <div class="subjects" role="group" aria-label="档案分类" :style="{ '--selected': subjects.indexOf(subject) }">
          <button v-for="item in subjects" :key="item" :aria-pressed="subject === item" @click="subject = item">{{ item }}</button>
        </div>
      </div>

      <div v-if="subject === '大事记'" class="chronicle">
        <article v-for="event in timelineEvents" :key="event.year" v-reveal>
          <time>{{ event.year }}</time>
          <h3>{{ event.title }}</h3>
          <p>{{ event.desc }}</p>
        </article>
      </div>
      <div v-else-if="subject === '人物'" class="records">
        <article v-for="person in figures" :key="person.id" v-reveal>
          <small>{{ person.years }} · {{ person.enName }}</small>
          <h3>{{ person.name }}</h3>
          <strong>{{ person.title }}</strong>
          <p>{{ person.description }}</p>
          <small>{{ person.achievement }}</small>
        </article>
      </div>
      <template v-else-if="subject === '地点'">
        <div class="records places">
          <router-link v-for="place in locations.slice(0, 8)" :key="place.id" v-reveal :to="{ path: '/map', query: { loc: place.id } }">
            <small>{{ place.category }} {{ hasCheckedIn(place.id) ? ' · 已打卡' : '' }}</small>
            <h3>{{ place.name }} <AppIcon name="arrowRight" size="16" /></h3>
            <strong>{{ place.location }}</strong>
            <p>{{ place.description }}</p>
            <small>{{ place.highlights?.slice(0, 2).join(' · ') }}</small>
          </router-link>
        </div>
        <router-link to="/map" class="more">查看全部 {{ locations.length }} 处地点 <AppIcon name="arrowRight" size="16" /></router-link>
      </template>
      <div v-else class="records">
        <button v-for="fact in redCrossFacts" :key="fact.title" v-reveal @click="openFact(fact)">
          <AppIcon :name="fact.icon" size="22" />
          <strong>{{ fact.title }} <AppIcon name="chevronRight" size="14" /></strong>
          <p>{{ fact.desc }}</p>
        </button>
      </div>
    </section>

    <dialog ref="reader" aria-labelledby="fact-title" @click.self="reader.close()">
      <article v-if="selectedFact">
        <button aria-label="关闭知识详情" @click="reader.close()"><AppIcon name="x" size="20" /></button>
        <h2 id="fact-title">{{ selectedFact.title }}</h2>
        <p>{{ selectedFact.detail }}</p>
      </article>
    </dialog>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import GuideArt from '../components/GuideArt.vue'
import { useFigureStore } from '../stores/figureStore'
import { useLocationStore } from '../stores/locationStore'
import { useCheckinStore } from '../stores/checkinStore'
import { useActivityStore } from '../stores/activityStore'
import BundScene from '../components/BundScene.vue'

const { figures } = useFigureStore()
const { locations } = useLocationStore()
const { hasCheckedIn, checkinCount } = useCheckinStore()
const { approvedActivities } = useActivityStore()
const shortcuts = computed(() => [
  { icon: 'map', title: '地点探索', hint: locations.value.length + ' 处文化地点', to: '/map' },
  { icon: 'sparkles', title: 'AI 规划', hint: '按兴趣定制路线', to: '/map?view=ai' },
  { icon: 'calendar', title: '红十字活动', hint: approvedActivities.value.length + ' 场活动', to: '/activities' },
  { icon: 'clipboard', title: '个人打卡', hint: checkinCount.value + ' 条打卡记录', to: '/checkins' }
])
const subjects = ['大事记', '人物', '地点', '小知识']
const subject = ref(subjects[0])
const reader = ref(null)
const selectedFact = ref(null)
const resumed = document.documentElement.dataset.trip === 'back'

// Stagger only the items arriving together, even when a long list is scrolled quickly.
const reveal = new IntersectionObserver(entries => {
  let order = 0
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue
    reveal.unobserve(target)
    target.style.setProperty('--delay', Math.min(order++, 4) * 48 + 'ms')
    target.classList.replace('waiting', 'arrived')
  }
})
const vReveal = {
  mounted(el) {
    if (document.documentElement.dataset.trip === 'back' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    el.classList.add('waiting')
    reveal.observe(el)
  },
  beforeUnmount(el) { reveal.unobserve(el) }
}
onBeforeUnmount(() => reveal.disconnect())

function openFact(fact) {
  selectedFact.value = fact
  reader.value.showModal()
}

const timelineEvents = [
  {
    year: '1904',
    title: '上海万国红十字会成立',
    desc: '日俄战争爆发，沈敦和等人发起成立上海万国红十字会，成为中国红十字运动的起点。'
  },
  {
    year: '1911',
    title: '辛亥革命战地救护',
    desc: '辛亥革命爆发后，红十字会组建多支医疗队奔赴前线，救治伤兵数万人。'
  },
  {
    year: '1937',
    title: '淞沪抗战救护行动',
    desc: '淞沪会战期间，上海红十字会组织大规模战地救护，建立多所临时医院。'
  },
  {
    year: '1949',
    title: '新中国红十字事业新生',
    desc: '上海解放后，红十字会改组，成为新中国卫生事业和人道救助的重要力量。'
  },
  {
    year: '1978',
    title: '改革开放后恢复发展',
    desc: '改革开放后，上海红十字会恢复各项工作，在救灾、救护、救助等领域持续发力。'
  },
  {
    year: '2008',
    title: '汶川地震救援',
    desc: '汶川特大地震发生后，上海红十字会迅速行动，募集大量善款物资并派出救援队。'
  },
  {
    year: '2020',
    title: '新冠疫情防控',
    desc: '新冠疫情期间，上海红十字会全力参与疫情防控，动员社会力量支援抗疫一线。'
  },
  {
    year: '2024',
    title: '新时代新征程',
    desc: '进入新时代，上海红十字事业持续高质量发展，谱写人道事业新篇章。'
  }
]

const redCrossFacts = [
  {
    icon: 'firstAid',
    title: '红十字的起源',
    desc: '红十字运动起源于1863年，由亨利·杜南发起，旨在为战争中的伤员提供中立的人道救助。',
    detail: '1859年，瑞士商人亨利·杜南在意大利索尔费里诺战场上目睹了战争的残酷。四万多名伤病士兵被遗弃在战场上，无人救治。深受触动的杜南撰写了《索尔费里诺回忆录》，呼吁制定国际公约，为战地伤员和医护人员提供中立保护。\n\n1863年，在杜南的倡议下，16个国家的代表在日内瓦召开会议，决定成立红十字国际委员会。1864年，《日内瓦公约》正式签署，红十字运动由此诞生。\n\n红十字标志是将瑞士国旗的颜色翻转而来——红底白十字变为白底红十字，以向红十字运动的发源地瑞士致敬。'
  },
  {
    icon: 'heart',
    title: '七项基本原则',
    desc: '人道、公正、中立、独立、志愿服务、统一、普遍，是红十字运动的核心价值观。',
    detail: '红十字与红新月运动的七项基本原则于1965年正式通过，是运动所有成员必须遵守的行为准则：\n\n人道：保护人的生命和健康，保障人类的尊严\n公正：不歧视任何人，仅根据需要提供帮助\n中立：不在争议中选边站队，不参与政治、种族、宗教等纷争\n独立：保持自主性，不受任何政府或势力控制\n志愿服务：以志愿服务为基础，不求回报\n统一：每个国家只有一个红十字会，对所有人开放\n普遍：运动遍及全球，人人地位平等'
  },
  {
    icon: 'globe',
    title: '全球最大人道网络',
    desc: '红十字与红新月运动是全球最大的人道网络，在192个国家拥有约1400万志愿者。',
    detail: '红十字与红新月运动是世界上最大的人道网络，由三大部分组成：\n\n红十字国际委员会（ICRC）：负责在武装冲突中保护战争受害者\n红十字会与红新月会国际联合会（IFRC）：协调各国红会开展灾害应对等工作\n各国红十字会与红新月会：在各自国家开展人道服务\n\n运动在全球192个国家拥有成员协会，约1400万名志愿者和数十万工作人员，每年为数亿人提供帮助。无论是自然灾害、武装冲突还是公共卫生危机，哪里有人道需求，哪里就有红十字与红新月的身影。'
  },
  {
    icon: 'heart',
    title: '中国红十字会',
    desc: '中国红十字会成立于1904年，是国际红十字运动的重要成员，以保护人的生命和健康为宗旨。',
    detail: '中国红十字会成立于1904年3月10日，是中国近代史上第一个民间人道救助团体，也是国际红十字运动的重要成员。\n\n1904年：上海万国红十字会成立（中国红十字会前身）\n1912年：正式加入红十字国际委员会\n1949年：新中国成立后改组为中国红十字会\n1993年：《中华人民共和国红十字会法》颁布实施\n\n中国红十字会始终秉承"人道、博爱、奉献"的红十字精神，在应急救援、应急救护、人道救助、无偿献血、造血干细胞捐献、遗体和人体器官捐献、国际人道援助等领域发挥着重要作用。'
  },
  {
    icon: 'blood',
    title: '三救三献',
    desc: '应急救援、应急救护、人道救助；献血液、献造血干细胞、献遗体器官，是红十字会的核心业务。',
    detail: '"三救三献"是中国红十字会的核心业务：\n\n三救：\n  应急救援：参与自然灾害、事故灾难等突发事件救援\n  应急救护：开展应急救护培训，普及急救知识技能\n  人道救助：帮扶困难群体，开展助学、助医、助老等\n\n三献：\n  献血液：推动无偿献血工作，保障临床用血需求\n  献造血干细胞：建设中华骨髓库，为白血病患者寻找供者\n  献遗体器官：推动遗体和人体器官捐献，延续生命希望\n\n截至目前，中华骨髓库已登记入库志愿者超300万人，累计捐献造血干细胞超1.5万例；全国累计实现人体器官捐献超4万例，挽救了数万濒危患者的生命。'
  },
  {
    icon: 'homeHeart',
    title: '人道救助',
    desc: '红十字会开展助学、助医、助老、助困等多种人道救助服务，惠及数百万困难群众。',
    detail: '人道救助是红十字会的重要职责，围绕"改善最易受损害群体的境况"这一目标，开展了多种形式的救助服务：\n\n助学救助：资助家庭困难学生完成学业，援建博爱学校\n助医救助：开展大病救助，帮助贫困家庭患者获得治疗\n助老服务：关爱空巢老人，建设博爱养老服务机构\n助困帮扶：慰问困难家庭，发放生活物资\n\n此外，还有"红十字博爱送万家"品牌项目，每年元旦春节期间走访困难群众，把温暖送到千家万户。\n\n据统计，全国各级红十字会每年投入人道救助资金数十亿元，受益群众数百万，成为政府社会保障体系的重要补充。'
  }
]

</script>
<style scoped>
.guide { font-size: 15px; line-height: 1.8; }
.cover {
  --bund-time: 0;
  --sunset: clamp(0, calc(var(--bund-time) * 2.4), 1);
  --night: clamp(0, calc((var(--bund-time) - .28) * 1.65), 1);
  --moonrise: clamp(0, calc((var(--bund-time) - .41) * 1.7), 1);
  --lights: clamp(0, calc((var(--bund-time) - .5) * 3), 1);
  --ink-shift: clamp(0%, calc((var(--bund-time) - .57) * 2400%), 100%);
  --gilt: color-mix(in srgb,#a45826,#ffcf81 var(--ink-shift));
  position:relative; isolation:isolate; border-radius:18px; overflow:hidden;
  background:linear-gradient(112deg,#f6e3bf 0%,#fff2d5 31%,#ebdaa9 65%,#92bfc5);
}
:root[data-theme="dark"] .cover { --bund-time:1; }
.cover::before, .poster::before, .poster::after, .engraving {
  content:''; position:absolute; inset:0; pointer-events:none;
}
.cover::before {
  background:linear-gradient(110deg,#f6d1a5,#ffc586 40%,#99648a);
  opacity:var(--sunset);
}
.poster {
  display:grid; grid-template-columns:34% 66%; align-items:center;
  position:relative; isolation:isolate;
}
.poster::before {
  z-index:-1;
  background:radial-gradient(ellipse at 55% 88%,#744756,transparent 53%),
    linear-gradient(120deg,#10182e,#1c2e50 58%,#12192d);
  opacity:var(--night);
}
/* A static tile keeps the paper grain out of the moving water shader. */
.poster::after {
  background:url('../assets/bund-scene/grain.svg');
  opacity:.052; mix-blend-mode:soft-light;
}
.engraving {
  --edge:clamp(7px,.8vw,11px);
  inset:var(--edge); z-index:2; color:var(--gilt);
  border:1px solid currentColor;
  opacity:.76;
}
.engraving svg {
  position:absolute; width:clamp(28px,4.1vw,55px); height:auto;
  top:-1px; left:-1px; stroke:currentColor; stroke-width:1.5; fill:none;
}
.engraving svg:nth-child(even) { right:-1px; left:auto; transform:scaleX(-1); }
.engraving svg:nth-child(n+3) { bottom:-1px; top:auto; scale:1 -1; }
.engraving svg:nth-child(even) { color:#ffe6ac; }
.engraving::after {
  content:''; position:absolute; inset:-1px; border:1px solid #ffdda0;
  mask-image:linear-gradient(125deg,transparent 30%,#000 64%);
}
@media (prefers-reduced-motion:no-preference) {
  .cover { transition:--bund-time var(--theme-transition-duration) var(--theme-transition-easing); }
}
.cover-copy {
  position:relative; z-index:1; width:max-content; max-width:116%;
  padding-block:clamp(34px,4vw,54px);
  padding-left:clamp(34px,4.4vw,66px);
}
.poster-art {
  width:100%; align-self:end;
  mask-image:linear-gradient(90deg,transparent,#000 25%);
}
.dateline, .cover-actions, .cover-actions a, .more { display:flex; align-items:center; gap:8px; }
.dateline {
  color:color-mix(in srgb,#89411d,#ffd599 var(--ink-shift));
  font-size:13px; font-weight:650; letter-spacing:.18em; gap:14px; white-space:nowrap;
}
.dateline span {
  width:44px; height:9px; position:relative;
  background:linear-gradient(currentColor 0 0) right 50%/100% 1px,
    linear-gradient(currentColor 0 0) right 0/67% 1px,
    linear-gradient(currentColor 0 0) right 100%/67% 1px;
  background-repeat:no-repeat;
}
.dateline span::after {
  content:''; position:absolute; right:-4px; top:1px;
  width:7px; height:7px; background:currentColor; transform:rotate(45deg);
}
.dateline span:last-child { scale:-1 1; }
#app .cover h1 {
  color:color-mix(in srgb,#30201b,#fff0cb var(--ink-shift));
  margin:18px 0; font:900 clamp(43px,5.2vw,74px)/1.16 var(--serif);
  letter-spacing:.02em; text-shadow:0 2px 0 #9b521414;
}
.cover h1 span { display:inline-block; white-space:nowrap; }
.cover h1 span:last-of-type { color:color-mix(in srgb,#a1291d,#ffa578 var(--ink-shift)); }
.cover h1 small {
  display:inline-block; vertical-align:middle; margin-left:.55em;
  font:700 .29em/1.05 'STKaiti','KaiTi',var(--serif); writing-mode:vertical-rl;
  letter-spacing:.04em; border-radius:4px; padding:.19em .1em;
  background:#b4311e; color:#fff1cd; outline:1px solid #b4311e;
  border:1px solid #ffdda8; transform:rotate(6deg); text-shadow:none;
}
.cover p {
  font-size:clamp(14px,1.18vw,16px); line-height:1.9; letter-spacing:.035em;
  color:color-mix(in srgb,#593d2c,#f1e3d2 var(--ink-shift));
}
.cover-actions { margin-top:26px; gap:12px; }
.cover-actions a {
  justify-content:center; padding:0 20px; min-height:46px; white-space:nowrap;
  color:color-mix(in srgb,#74281a,#ffebcb var(--ink-shift)); border-radius:8px;
  border:1px solid color-mix(in srgb,#ad754b,#eac691 var(--ink-shift));
  background:color-mix(in srgb,#fff5dc80,#0b19385c var(--ink-shift));
  font-weight:600; letter-spacing:.035em;
}
.cover-actions .start {
  background:linear-gradient(120deg,#bd4129,#962016); border-color:#9d301a;
  box-shadow:inset 0 1px #ffe9b944,0 4px 10px #70201121;
  color:#fff9e9;
}
.cover-actions a:hover { background-color:#752317; color:white; border-color:transparent; }
.portal, .records, .chronicle { display:grid; gap:16px; grid-template-columns:repeat(4,minmax(0,1fr)); }
.portal { margin:20px 0 46px; }
.portal a { position:relative; display:flex; align-items:center; justify-content:space-between; border:1px solid var(--line); border-radius:12px; padding:14px 12px 14px clamp(14px,1.7vw,26px); background:var(--paper); color:var(--ink); }
.portal svg { width:40%; max-width:104px; }
.portal strong { display:block; font:800 20px/1.5 var(--serif); }
.portal small, .archive small { display:block; font-size:13px; color:var(--muted); }
.archive-head { display:flex; align-items:center; justify-content:space-between; border-bottom:1px solid var(--line); padding-bottom:14px; margin-bottom:24px; }
#app .guide h2 { display:flex; gap:12px; align-items:center; color:var(--ink); font-size:28px; }
.archive-head h2::before { content:''; width:5px; height:24px; background:var(--brand-red); }
.subjects { display:grid; grid-template-columns:repeat(4,1fr); gap:4px; position:relative; isolation:isolate; }
.subjects::before {
  content:''; position:absolute; inset:0; grid-column:1 / 2; z-index:-1;
  border-radius:24px; background:var(--jujube);
  transform:translateX(calc(var(--selected) * (100% + 4px)));
}
.guide button { cursor:pointer; border:0; background:none; color:var(--muted); font-size:14px; }
.subjects button { padding:8px 18px; border-radius:20px; line-height:1.6; }
.subjects button[aria-pressed="true"] { color:white; }
.chronicle { gap:28px 0; }
.chronicle article { padding-right:24px; }
.chronicle time { color:var(--accent); font:normal 40px/1.2 Georgia,serif; }
.chronicle time::after { content:''; display:block; height:1px; background:var(--line); margin:13px -24px 16px 0; }
.chronicle time::before { content:''; float:left; width:8px; height:8px; border-radius:50%; background:var(--accent); box-shadow:0 0 0 4px var(--canvas); transform:translateY(57px); margin-right:-8px; }
#app .guide h3 { font-size:17px; color:var(--ink); line-height:1.55; }
.archive p { color:var(--muted); margin-top:8px; font-size:14px; }
.records { grid-template-columns:repeat(3,minmax(0,1fr)); }
.records.places { grid-template-columns:repeat(2,minmax(0,1fr)); }
.records > :is(button,a,article) { padding:22px; background:var(--paper); border:1px solid var(--line); border-radius:12px; text-align:left; color:var(--ink); }
.records h3, .records button strong { display:block; margin-block:8px; }
.records small:last-child { margin-top:12px; }
.records :is(article,a) strong { font-size:14px; color:var(--accent); }
.more { margin-top:16px; width:fit-content; color:var(--accent); }
.portal a:hover, .records :is(a,button):hover { box-shadow:0 6px 20px #4a2b1912; border-color:var(--coffee); }
.portal a:hover strong, .subjects button[aria-pressed="false"]:hover, .records button:hover strong, #app .records a:hover h3 { color:var(--accent); }
dialog { margin:auto; padding:0; border:0; border-radius:16px; background:var(--paper); color:var(--ink); width:min(92vw,560px); }
dialog::backdrop { background:#170d095e; }
dialog article { padding:24px; }
dialog button { float:right; padding:8px; }
dialog p { white-space:pre-line; margin-top:24px; }
@media (prefers-reduced-motion:no-preference) {
  .guide { --settle:cubic-bezier(.18,.78,.22,1); }
  .poster-art { animation: dawn 950ms var(--settle) backwards; }
  .dateline, .cover h1 span, .cover p, .cover-actions {
    animation: arrive 580ms var(--settle) backwards;
  }
  .dateline span, .chronicle .arrived time::after {
    transform-origin:left;
    animation: draw-line 640ms var(--settle) var(--delay,0ms) backwards;
  }
  .dateline span { transform-origin:center; }
  .engraving { animation: tooling 950ms var(--settle) backwards; }
  .cover h1 span:first-child { animation-delay:65ms; }
  .cover h1 span:last-of-type { animation-delay:130ms; }
  .cover h1 small { animation: seal 380ms 360ms var(--settle) backwards; }
  .cover p { animation-delay:180ms; }
  .cover-actions { animation-delay:230ms; }
  .resumed .cover *, .resumed .engraving { animation:none; }

  .waiting:not(:focus-within) { opacity:0; }
  .arrived { animation: arrive 460ms var(--settle) var(--delay) backwards; }
  .portal .arrived { animation-delay:calc(120ms + var(--delay)); }
  .guide :focus-within:is(.arrived,.cover-actions) { animation:none; }
  .subjects::before { transition:transform 320ms var(--settle); }
  .subjects button, .portal strong, .records button strong, .records a h3 { transition:color .2s; }
  .cover-actions a, .portal a, .records :is(a,button), dialog button {
    transition:transform .32s var(--settle), scale .16s, color .2s, background-color .2s, border-color .2s, box-shadow .25s;
  }
  .guide :is(a,button):active { scale:.97; }
  .portal svg, .cover-actions svg, .records :is(h3,strong) svg, .more svg, dialog button svg {
    transition:transform .38s var(--settle);
  }
  @media (hover:hover) {
    .portal a:hover, .records :is(a,button):hover { transform:translateY(-4px); }
    .portal a:hover svg { transform:scale(1.055); }
    .cover-actions a:hover { transform:translateY(-2px); box-shadow:0 5px 14px #391c1826; }
    .cover-actions a:last-child:hover svg { transform:rotate(-10deg); }
    .start:hover svg, .more:hover svg, .records :is(a,button):hover :is(h3,strong) svg { transform:translateX(4px); }
    dialog button:hover svg { transform:rotate(90deg); }
  }

  dialog {
    opacity:0; transform:translateY(12px) scale(.985);
    transition:opacity .18s, transform .22s var(--settle), display .22s allow-discrete, overlay .22s allow-discrete;
  }
  dialog[open] { opacity:1; transform:none; }
  dialog::backdrop {
    opacity:0;
    transition:opacity .2s, display .22s allow-discrete, overlay .22s allow-discrete;
  }
  dialog[open]::backdrop { opacity:1; }
  @starting-style {
    dialog[open] { opacity:0; transform:translateY(16px) scale(.98); }
    dialog[open]::backdrop { opacity:0; }
  }
}
@keyframes arrive {
  from { opacity:0; translate:0 14px; }
}
@keyframes tooling {
  from { opacity:0; scale:.97; }
}
@keyframes dawn {
  from { opacity:.48; scale:1.025; }
}
@keyframes draw-line {
  from { transform:scaleX(0); }
}
@keyframes seal {
  from { opacity:0; transform:rotate(15deg) scale(1.55); }
  55% { opacity:1; transform:rotate(5deg) scale(.94); }
}
@media(min-width:768px) and (max-width:1250px) {
  .poster-art {
    mask-image:linear-gradient(90deg,transparent,#000 27%),linear-gradient(transparent,#000 14%);
    mask-composite:intersect;
  }
  .dateline span { width:clamp(22px,3vw,38px); }
}
@media(max-width:1080px) {
  .cover-actions a { padding:0 12px; font-size:14px; }
  .portal { gap:10px; }
  .portal a { padding:14px; }
  .portal strong { font-size:17px; }
  .portal svg { width:35%; }
  .records,.chronicle { grid-template-columns:repeat(2,minmax(0,1fr)); }
}
@media(max-width:900px) {
  .portal a { padding:12px 8px; }
  .cover-actions a { padding-inline:10px; }
  .cover-actions { gap:8px; }
  .cover-copy { padding-left:32px; }
}
@media(max-width:767px) {
  .engraving svg:nth-child(2) { color:var(--gilt); }
  .engraving svg:nth-child(3) { color:#ffe6ac; }
  .cover {
    background:radial-gradient(ellipse at 50% 20%,#fff6df,transparent 66%),
      linear-gradient(#f4dfb9,#f2dfb9 42%,#a6c7c3 60%,#326570);
  }
  .cover::before { background:linear-gradient(#fbd7af,#ffbf89 48%,#9b6082 70%); }
  .poster { display:block; }
  .poster::before { background:linear-gradient(#101731,#1b2b50 48%,#243b6b 64%,#162039); }
  .cover-copy { width:auto; padding:clamp(26px,5.6vw,38px) 14px 0; text-align:center; }
  .cover h1 br, .cover p br { display:none; }
  #app .cover h1 { font-size:clamp(23px,7.6vw,49px); margin:12px 0; }
  .cover h1 small { font-size:.35em; }
  .dateline, .cover-actions { justify-content:center; }
  .dateline { font-size:clamp(11px,2.3vw,13px); }
  .dateline span { width:clamp(26px,7.5vw,46px); }
  .cover p { font-size:clamp(13px,2.5vw,16px); }
  .cover-actions { margin-top:16px; gap:12px; }
  .cover-actions a { min-height:42px; padding:0 clamp(11px,3vw,22px); gap:6px; }
  .poster-art { margin-top:4px; mask-image:linear-gradient(transparent,#000 12%); }
  .engraving::after { mask-image:linear-gradient(transparent 32%,#000 66%); }
  .portal,.records,.records.places { grid-template-columns:repeat(2,minmax(0,1fr)); }
  .portal { margin:12px 0 30px; }
  .portal a { padding:14px 9px; }
  .portal strong { font-size:16px; }
  .portal small { font-size:12px; }
  .archive-head { flex-wrap:wrap; gap:12px; }
  .subjects { width:100%; }
  .subjects button { padding-inline:0; min-height:40px; }
  .records,.records.places,.chronicle { grid-template-columns:1fr; gap:16px; }
  .chronicle article { display:grid; grid-template-columns:62px 1fr; gap:0 14px; padding:0 0 16px; border-bottom:1px solid var(--line); }
  .chronicle p { grid-column:2; }
  .chronicle time { font-size:25px; }
  .chronicle time::before, .chronicle time::after { content:none; }
}
@media(max-width:535px) {
  .cover p br { display:inline; }
}
@media(max-width:374px) {
  .cover-copy { padding-inline:18px; }
  .cover-actions svg, .cover h1 small { display:none; }
  .portal svg { width:28%; }
}
</style>
