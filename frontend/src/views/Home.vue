<template>
  <div class="guide">
    <section class="cover">
      <div class="poster">
        <div class="cover-copy">
          <div class="dateline">上海 · 始于 1904 年</div>
          <h1>上海红十字<br><span>文化之旅</span><small aria-hidden="true">申城</small></h1>
          <p>沿着上海的街巷，走近历史旧址，<br class="wide">寻访中国红十字运动的起点。</p>
          <div class="cover-actions">
            <router-link class="start" to="/map">查看地图 <AppIcon name="arrowRight" size="18" /></router-link>
            <router-link to="/museum"><AppIcon name="book" size="17" /> 进入历史馆</router-link>
          </div>
        </div>
        <div class="poster-art" role="img" aria-label="从外滩眺望东方明珠和陆家嘴天际线，白昼太阳落下后月亮升起，星星点亮夜空，轮船驶过黄浦江" v-html="bundIllustration"></div>
      </div>
    </section>

    <nav class="portal" aria-label="探索文化之旅">
      <router-link v-for="item in shortcuts" :key="item.to" :to="item.to">
        <span><strong>{{ item.title }}</strong><small>{{ item.hint }}</small></span>
        <GuideArt :name="item.icon" />
      </router-link>
    </nav>

    <section class="archive">
      <div class="archive-head">
        <h2>城市档案</h2>
        <div class="subjects" role="group" aria-label="档案分类">
          <button v-for="item in subjects" :key="item" :aria-pressed="subject === item" @click="subject = item">{{ item }}</button>
        </div>
      </div>

      <div v-if="subject === '大事记'" class="chronicle">
        <article v-for="event in timelineEvents" :key="event.year">
          <time>{{ event.year }}</time>
          <h3>{{ event.title }}</h3>
          <p>{{ event.desc }}</p>
        </article>
      </div>
      <div v-else-if="subject === '人物'" class="records">
        <article v-for="person in figures" :key="person.id">
          <small>{{ person.years }} · {{ person.enName }}</small>
          <h3>{{ person.name }}</h3>
          <strong>{{ person.title }}</strong>
          <p>{{ person.description }}</p>
          <small>{{ person.achievement }}</small>
        </article>
      </div>
      <template v-else-if="subject === '地点'">
        <div class="records places">
          <router-link v-for="place in locations.slice(0, 8)" :key="place.id" :to="{ path: '/map', query: { loc: place.id } }">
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
        <button v-for="fact in redCrossFacts" :key="fact.title" @click="openFact(fact)">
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
import { computed, ref } from 'vue'
import GuideArt from '../components/GuideArt.vue'
import { useFigureStore } from '../stores/figureStore'
import { useLocationStore } from '../stores/locationStore'
import { useCheckinStore } from '../stores/checkinStore'
import { useActivityStore } from '../stores/activityStore'
import bundIllustration from '../assets/bund.svg?raw'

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
  position:relative; isolation:isolate; border-radius:18px; overflow:hidden;
  background:linear-gradient(115deg,#f9ecd4 16%,transparent 68%),
    linear-gradient(#f2d5af,#fff1cd 63%,#c7d4c5);
}
:root[data-theme="dark"] .cover { --bund-time:1; }
.cover::before, .poster::before {
  content:''; position:absolute; inset:0; pointer-events:none; z-index:-1;
}
.cover::before {
  background:linear-gradient(115deg,#f8d8ac 14%,transparent 67%),
    linear-gradient(#836483,#f39367 45%,#ffcf88 68%,#8b6a74);
  opacity:var(--sunset);
}
.poster {
  --frame-inset:10px;
  --art-inset:calc(var(--frame-inset) + 10px);
  display:grid; grid-template-columns:41% 59%; align-items:center; position:relative;
  isolation:isolate;
}
.poster::before {
  background:linear-gradient(110deg,#13162c 8%,transparent 68%),
    radial-gradient(ellipse at 70% 72%,#a86362 0%,transparent 41%),
    linear-gradient(#0d1834,#394573 56%,#273858 75%,#101c35);
  opacity:var(--night);
}
.poster::after {
  content:''; position:absolute; inset:var(--frame-inset); pointer-events:none; border-radius:10px;
  border:1px solid color-mix(in srgb,#aa714b52,#ffe3ab60 var(--ink-shift));
  background:repeating-linear-gradient(45deg,#73432206 0 1px,transparent 1px 4px);
}
@media (prefers-reduced-motion:no-preference) {
  .cover { transition:--bund-time var(--theme-transition-duration) var(--theme-transition-easing); }
}
.cover-copy { position:relative; z-index:1; padding:clamp(30px,3.5vw,52px) 0 clamp(30px,3.5vw,52px) clamp(32px,4.5vw,68px); }
.poster-art {
  box-sizing:border-box;
  display:block;
  width:calc(100% - var(--art-inset));
  max-width:100%;
  aspect-ratio:760 / 430;
  align-self:end;
  justify-self:start;
  margin-block:var(--art-inset);
}
/* The rounded cover clips the animation, not the skyline's SVG viewport. */
.poster-art :deep(svg) { display:block; width:100%; height:100%; overflow:visible; }
/* One reversible clock drives both the skyline and the entire background. */
.poster-art :deep(#sun-disc) {
  transform:translate(calc(-43px * var(--sunset)),calc(205px * var(--sunset)));
  opacity:clamp(0,calc(3 - 3 * var(--sunset)),1);
}
.poster-art :deep(#moon-disc) {
  --rise:calc(1 - var(--moonrise));
  transform:translate(calc(42px * var(--rise)),calc(12px + 164px * var(--rise) * var(--rise)));
  opacity:clamp(0,calc(var(--moonrise) * 3),1);
}
.poster-art :deep(#stars) { opacity:clamp(0,calc((var(--bund-time) - .6) * 2.5),1); }
.poster-art :deep(#bund-haze), .poster-art :deep(#flock) { opacity:calc(1 - var(--sunset)); }
.poster-art :deep(#bund-city) {
  filter:brightness(calc(1 - .35 * var(--night))) saturate(calc(1 - .45 * var(--night))) hue-rotate(calc(-27deg * var(--night)));
}
.poster-art :deep(#bund-lights) { opacity:var(--lights); }
.poster-art :deep(#bund-water) { stroke:color-mix(in srgb,#78948d,#95b5e1 calc(var(--night) * 100%)); }
.poster-art :deep(#bund-current) { opacity:var(--lights); }
.poster-art :deep(#bund-boat) { translate:calc(-58px * var(--bund-time)) 0; }
.dateline, .cover-actions, .cover-actions a, .more { display:flex; align-items:center; gap:8px; }
.dateline { color:color-mix(in srgb,#8c462f,#f5c899 var(--ink-shift)); font-size:13px; font-weight:650; letter-spacing:.14em; }
.dateline::before { content:''; width:32px; height:1px; background:currentColor; }
#app .cover h1 { color:color-mix(in srgb,#312720,#fff2d8 var(--ink-shift)); margin:16px 0; font:900 clamp(46px,5.15vw,72px)/1.12 var(--serif); letter-spacing:.02em; }
.cover h1 span { color:color-mix(in srgb,#a32c1e,#ffa079 var(--ink-shift)); }
.cover h1 small { display:inline-block; vertical-align:middle; margin-left:14px; font:700 .29em/1.1 var(--serif); writing-mode:vertical-rl; border:2px solid; border-radius:5px; padding:3px 1px; color:color-mix(in srgb,#b43925,#ffa079 var(--ink-shift)); transform:rotate(6deg); }
.cover p { font-size:clamp(14px,1.2vw,16px); color:color-mix(in srgb,#604e3f,#ebdfd2 var(--ink-shift)); text-wrap:pretty; }
.cover-actions { margin-top:26px; gap:12px; }
.cover-actions a { justify-content:center; padding:0 20px; min-height:46px; color:color-mix(in srgb,#722b21,#ffe8cc var(--ink-shift)); border-radius:8px; border:1px solid #b68b67; background:transparent; font-weight:600; }
.cover-actions .start { background:color-mix(in srgb,#a33021,#bb4430 var(--ink-shift)); border-color:transparent; color:white; }
.cover-actions a:hover { background:#752317; color:white; border-color:transparent; }
.portal, .records, .chronicle { display:grid; gap:16px; grid-template-columns:repeat(4,minmax(0,1fr)); }
.portal { margin:20px 0 46px; }
.portal a { position:relative; display:flex; align-items:center; justify-content:space-between; border:1px solid var(--line); border-radius:12px; padding:14px 12px 14px clamp(14px,1.7vw,26px); background:var(--paper); color:var(--ink); }
.portal svg { width:40%; max-width:104px; }
.portal strong { display:block; font:800 20px/1.5 var(--serif); }
.portal small, .archive small { display:block; font-size:13px; color:var(--muted); }
.archive-head { display:flex; align-items:center; justify-content:space-between; border-bottom:1px solid var(--line); padding-bottom:14px; margin-bottom:24px; }
#app .guide h2 { display:flex; gap:12px; align-items:center; color:var(--ink); font-size:28px; }
.archive-head h2::before { content:''; width:5px; height:24px; background:var(--brand-red); }
.subjects { display:flex; gap:4px; }
.guide button { cursor:pointer; border:0; background:none; color:var(--muted); font-size:14px; }
.subjects button { padding:8px 18px; border-radius:20px; line-height:1.6; }
.subjects button[aria-pressed="true"] { background:var(--jujube); color:white; }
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
  .cover-copy, .portal a { animation: content-rise .42s var(--ease-out) backwards; }
  .portal a:nth-child(2) { animation-delay:.05s; }
  .portal a:nth-child(3) { animation-delay:.1s; }
  .portal a:nth-child(4) { animation-delay:.15s; }
  .cover-actions a, .portal a, .subjects button, .portal svg, .start svg { transition:transform .24s var(--ease-out), background-color .2s, box-shadow .2s; }
  .portal a:hover { transform:translateY(-3px); }
  .portal a:hover svg { transform:rotate(5deg) scale(1.07); }
  .start:hover svg { transform:translateX(4px); }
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
  .poster { grid-template-columns:46% 54%; }
  .portal a { padding:12px 8px; }
  .wide { display:none; }
}
@media(max-width:767px) {
  .poster { display:flow-root; }
  .poster::before {
    background:linear-gradient(#13162c 26%,#1c2d53 56%,#72546b 79%,#172743 89%,#101c35);
  }
  .cover-copy { padding:28px 24px 0; }
  .cover h1 br { display:none; }
  #app .cover h1 { font-size:clamp(24px,7.45vw,44px); margin:12px 0; }
  .cover h1 small { margin-left:7px; font-size:.35em; }
  .cover-actions { margin-top:16px; gap:8px; }
  .cover-actions a { min-height:42px; padding:0 10px; gap:5px; }
  .poster-art { width:calc(100% - 2 * var(--art-inset)); margin:4px auto var(--art-inset); max-width:460px; }
  .portal,.records,.records.places { grid-template-columns:repeat(2,minmax(0,1fr)); }
  .portal { margin:12px 0 30px; }
  .portal a { padding:14px 9px; }
  .portal strong { font-size:16px; }
  .portal small { font-size:12px; }
  .archive-head { flex-wrap:wrap; gap:12px; }
  .subjects { width:100%; }
  .subjects button { flex:1; padding-inline:0; min-height:40px; }
  .records,.records.places,.chronicle { grid-template-columns:1fr; gap:16px; }
  .chronicle article { display:grid; grid-template-columns:62px 1fr; gap:0 14px; padding:0 0 16px; border-bottom:1px solid var(--line); }
  .chronicle p { grid-column:2; }
  .chronicle time { font-size:25px; }
  .chronicle time::before, .chronicle time::after { content:none; }
}
@media(max-width:374px) {
  .cover-copy { padding-inline:18px; }
  .cover-actions svg, .cover h1 small { display:none; }
  .portal svg { width:28%; }
}
</style>
