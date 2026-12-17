<template>
  <div class="bund-scene" role="img" aria-label="从外滩眺望陆家嘴，日落月升，江灯映水，双层游船驶过东方明珠前方">
    <img ref="day" src="../assets/bund-scene/day.webp" alt="">
    <img ref="night" class="night" src="../assets/bund-scene/night.webp" alt="">
    <div class="sky">
      <div class="daybreak"></div>
      <div class="sun"></div>
      <div class="moon"><img src="../assets/bund-scene/moon.webp" alt=""></div>
      <div class="stars"><i></i><i></i><i></i><i></i><b></b></div>
      <svg class="wind" viewBox="0 0 1080 630" aria-hidden="true">
        <g class="cirrus" fill="#fff4cf">
          <path d="M-150 142Q-8 134 44 116Q99 117 153 104L260 101L117 117L74 124L108 124L-8 137L-52 145Z"/>
          <path d="M160 163L310 153L363 156L405 154L341 162L380 163L273 168L312 162Z"/>
          <path opacity=".75" d="M204 229L325 217L361 218L442 213L390 220L402 222L329 223Z"/>
          <path opacity=".55" d="M391 247L455 240L492 241L541 234L639 233L535 240L507 246L518 242Z"/>
          <path d="M533 88L606 80L646 82L730 68L885 69L721 78L650 91L671 86Z"/>
          <path d="M780 204L829 197L810 195L954 179L999 167L1198 141L1167 175L983 187L946 193L981 186Z"/>
          <path d="M-62 228L99 205L192 205L268 192L197 214L54 220Z"/>
        </g>
        <g class="flock">
          <g v-for="(bird,index) in gulls" :key="index" :transform="bird">
            <path class="gull" :style="{ animationDelay: (-index * 1.37) + 's' }"
              d="M-23 -6 Q-10 -9 0 -1 Q10 -12 23 -10 Q9 -8 2 3 L-2 3 Q-9 -5 -23 -6Z"/>
          </g>
        </g>
      </svg>
    </div>
    <div class="beacon"></div>
    <canvas ref="river" aria-hidden="true"></canvas>
    <div class="ferry">
      <img ref="ferryDay" src="../assets/bund-scene/ferry-day.webp" alt="">
      <img ref="ferryNight" class="night" src="../assets/bund-scene/ferry-night.webp" alt="">
    </div>
    <BundPromenade />
  </div>
</template>

<script setup>
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { animateRiver } from './bundRiver'
import BundPromenade from './BundPromenade.vue'

const gulls = [
  'translate(142 102) rotate(-8) scale(.81)',
  'translate(86 131) rotate(8)',
  'translate(32 151) scale(.52)',
  'translate(206 93) scale(.46)',
  'translate(166 147) rotate(12) scale(.56)'
]
const day = ref(null)
const night = ref(null)
const ferryDay = ref(null)
const ferryNight = ref(null)
const river = ref(null)
let stop

onMounted(async () => {
  const images = { day: day.value, night: night.value, ferryDay: ferryDay.value, ferryNight: ferryNight.value }
  try {
    await Promise.all(Object.values(images).map(image => image.decode()))
  } catch {
    return // Keep the original image layers if a texture cannot be decoded.
  }
  if (river.value) stop = animateRiver(river.value, images)
})
onBeforeUnmount(() => stop?.())
</script>

<style scoped>
/* All positions are relative to the 1080 × 630 composition. The cover owns the clock. */
.bund-scene {
  position: relative;
  aspect-ratio: 12 / 7;
  pointer-events: none;
  user-select: none;
}
img, .sky {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.night { opacity: var(--night); }

/* The transparent openings follow the rooftops, including the hole in the SWFC. */
.sky {
  --sun-x:calc(40% - 3.43% * var(--sunset));
  --sun-y:calc(31% + 28.44% * var(--sunset) * var(--sunset));
  mask: url('../assets/bund-scene/sky-mask.webp') center / 100% 100% no-repeat;
}
/* Keep the printed birds under the live sky until the daylight plate is gone. */
.sky::before {
  content:''; position:absolute; inset:0;
  background:url('../assets/bund-scene/night.webp') center / cover;
  mask-image:radial-gradient(ellipse 18% 21% at 14% 23%,#000 0% 54%,transparent);
}
.daybreak {
  position:absolute; inset:0; opacity:calc(1 - var(--night));
  background:
    radial-gradient(ellipse at var(--sun-x) var(--sun-y), #fff7aa 0%, #ffd8868c 23%, transparent 54%),
    repeating-conic-gradient(from -4deg at var(--sun-x) var(--sun-y), #fff1bc24 0 6deg, transparent 6deg 15deg),
    linear-gradient(#689fb6,#f5c399 27%,#f69260 50%,#ffdc99 66%);
}
.sky::after {
  content:'';
  position:absolute;
  inset:0;
  background:radial-gradient(ellipse at 36% 48%, #ffbc67 0%, transparent 38%),
    linear-gradient(#745087, #ff9773 36%, #ffd585 58%, transparent 67%);
  opacity:calc(.85 * var(--sunset) * (1 - var(--night)));
}
.wind { position:absolute; inset:0; width:100%; opacity:calc(1 - var(--night)); z-index:1; }
.cirrus { opacity:.53; }
.flock { fill:#3e3737; }
.beacon {
  position:absolute; left:24.45%; top:5.6%; width:4%; aspect-ratio:1;
  translate:-50% -50%; opacity:var(--lights);
  background:radial-gradient(closest-side,#fff7ce,#ff5350 13%,#ff173359 38%,transparent);
}
.sun, .moon { position:absolute; aspect-ratio:1; z-index:1; }
.sun {
  width:14.3%; left:var(--sun-x); top:var(--sun-y); border-radius:50%;
  background:
    radial-gradient(ellipse at 50% 23%,#fffef0 0%,#ffffd8a8 36%,transparent 77%),
    linear-gradient(#fffcca 15%,#ffe36d 54%,#ff9d38 78%,#f46636);
  transform:translate(-50%,-50%);
  opacity:clamp(0,calc(6 - 6 * var(--sunset)),1);
}
.sun::before, .sun::after, .moon::before {
  content:''; position:absolute; inset:-110%; border-radius:50%;
}
.sun::before {
  background:radial-gradient(closest-side,transparent 30%,#fff8a4c9 31.5%,#ffda59a1 36%,#ffac452b 64%,transparent);
}
.sun::after {
  inset:0;
  background:linear-gradient(#ffb64255, #ff592ac7 82%);
  opacity:var(--sunset);
  box-shadow:inset 0 0 8px #ffe791;
}
.moon {
  --below: calc(1 - var(--moonrise));
  width:37%; left:21%; top:-10.3%;
  transform:translate(calc(9% * var(--below)),calc(58% * var(--below) * var(--below)));
  opacity: clamp(0, calc(3 * var(--moonrise)), 1);
}
.moon::before {
  inset:-14%;
  background:radial-gradient(closest-side,#d7edff80 0%,#91ccff52 21%,#659fff1a 52%,transparent);
}
.moon img { filter:contrast(1.19) saturate(.62) brightness(.95); }
.stars { display:none; }
@media (prefers-reduced-motion:no-preference) {
  .cirrus { animation:breeze 26s ease-in-out infinite alternate; }
  .flock { animation:cross-sky 34s linear -6s infinite; }
  .gull { animation:wings 4.4s ease-in-out infinite; }
  .beacon { animation:signal 3.6s ease-in-out infinite; }
  .stars b {
    position:absolute; left:52%; top:6%; width:11%; height:1.5px;
    background:linear-gradient(90deg,#fffbe7,transparent);
    animation:meteor 16s linear -2s infinite;
  }
  .stars { display:block; opacity:var(--lights); }
  .stars i {
    position:absolute;
    width:2.6%; aspect-ratio:1;
    background:radial-gradient(closest-side, #fff, #abdfff60 32%, transparent),
      radial-gradient(ellipse 7% 50%, #fff, transparent),
      radial-gradient(ellipse 50% 7%, #fff, transparent);
    animation:twinkle 6.4s ease-in-out infinite;
  }
  .stars i:nth-child(1) { left:15%; top:9.7%; }
  .stars i:nth-child(2) { left:29.9%; top:26.3%; animation-delay:-3.2s; }
  .stars i:nth-child(3) { left:48%; top:16%; animation-delay:-1.5s; }
  .stars i:nth-child(4) { left:84.2%; top:21%; animation-delay:-4.6s; }
  .bund-scene:not(.running) :is(.beacon,.stars i,.stars b,.cirrus,.flock,.gull) { animation-play-state:paused; }
}
@keyframes breeze { from { translate:-6% 0; } to { translate:6% 1%; } }
@keyframes cross-sky {
  0% { transform:translate(-240px,30px); }
  39% { transform:translate(295px,-15px); }
  72% { transform:translate(745px,54px); }
  100% { transform:translate(1120px,12px); }
}
@keyframes wings {
  0%, 40%, 80%, 100% { d:path('M-23 -6 Q-10 -9 0 -1 Q10 -12 23 -10 Q9 -8 2 3 L-2 3 Q-9 -5 -23 -6Z'); }
  8%, 24%, 62% { d:path('M-17 -15 Q-7 -12 0 -1 Q6 -13 17 -17 Q8 -8 2 3 L-2 3 Q-9 -9 -17 -15Z'); }
  16%, 32%, 70% { d:path('M-18 9 Q-12 -1 0 -1 Q11 -2 18 7 Q10 2 2 3 L-2 3 Q-10 1 -18 9Z'); }
}
@keyframes signal { 0%, 12%, 100% { scale:.36; } 6% { scale:1.2; } }
@keyframes meteor {
  0%, 76% { opacity:0; transform:translate(0) rotate(-26deg) scaleX(0); }
  78% { opacity:1; transform:translate(-76%,30px) rotate(-26deg); }
  82%, 100% { opacity:0; transform:translate(-190%,80px) rotate(-26deg) scaleX(.3); }
}
@keyframes twinkle {
  0%, 40%, 100% { opacity:0; transform:scale(.35); }
  18% { opacity:.9; transform:scale(1); }
}

canvas {
  position: absolute;
  inset: auto 0 0;
  width: 100%;
  height: 45.079365%; /* 284 / 630 */
  visibility: hidden;
}
canvas.playing { visibility:visible; }
canvas.playing + .ferry { visibility: hidden; }

/* First paint and reduced motion use the same artwork as the animation. */
.ferry {
  position: absolute;
  width: 66.6667%;
  aspect-ratio: 720 / 284;
  left: 12.5%;
  bottom: 0;
}
.ferry .night { opacity: var(--lights); }
</style>
