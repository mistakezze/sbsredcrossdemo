<template>
  <div class="account-card" :class="{ passport: $slots.shortcuts }">
    <aside aria-label="上海红十字文化之旅">
      <div class="inscription">
        <div class="dateline">上海 · 1904 <i></i> SHANGHAI</div>
        <div class="title">{{ title }}<b>申城</b></div>
        <p>{{ caption }}</p>
      </div>
      <BundScene class="river" />
    </aside>
    <section class="sheet"><slot /></section>
    <slot name="shortcuts" />
    <slot name="actions" />
  </div>
</template>

<script setup>
import BundScene from './BundScene.vue'
defineProps({ title: String, caption: String })
</script>

<style scoped>
.account-card {
  display:grid; grid-template-columns: 46% 54%; max-width:984px; margin:clamp(12px,5vh,60px) auto;
  border:1px solid var(--line); border-radius:22px; overflow:hidden;
  background:var(--paper); color:var(--ink); box-shadow:0 18px 54px #49230d0d, var(--shadow);
}
aside {
  --bund-time:0; --sunset:0; --night:0; --moonrise:0; --lights:0;
  display:flex; flex-direction:column; justify-content:space-between; position:relative;
  background:linear-gradient(130deg,#fff2d9,#efd6ae 68%,#bbd3d7); color:#36281e;
  overflow:hidden; isolation:isolate;
}
:root[data-theme="dark"] aside {
  --bund-time:1; --sunset:1; --night:1; --moonrise:1; --lights:1;
  background:linear-gradient(140deg,#111b30,#253c5c 74%,#674557); color:#ffeed4;
}
aside::after {
  content:''; position:absolute; inset:10px; border:1px solid #b4814b77; border-radius:13px;
  
  opacity:.45; pointer-events:none;
}
.inscription {padding:clamp(36px,5vw,60px) 9% 0; position:relative; z-index:1;}
.dateline,.title {display:flex; align-items:center; gap:12px;}
.dateline {font-size:12px; font-weight:700; color:var(--accent); letter-spacing:2px}
.dateline i {width:38px; border-top:1px solid}
.title {font:800 clamp(30px,3.7vw,42px)/1.3 var(--serif); margin:18px 0 12px; letter-spacing:.04em}
.title b {writing-mode:vertical-rl; border:2px solid; color:var(--accent); border-radius:5px; font:700 15px/1 var(--serif); padding:3px 2px; transform:rotate(7deg)}
p {font-size:15px; line-height:1.8; margin:0}
.river {width:124%; margin:-8px -12% 0; mask-image:linear-gradient(transparent,#000 23%)}
.sheet {padding:44px clamp(26px,4vw,54px); min-width:0; align-self:center}
.sheet :deep(h1) {margin:0; font:800 29px/1.4 var(--serif); color:var(--ink)}
.account-card :deep(.primary),.account-card :deep(.exit) {
  display:flex; align-items:center; justify-content:center; gap:9px; width:100%; min-height:46px;
  border:1px solid transparent; border-radius:10px; background:var(--jujube); color:white;
  font-size:16px; font-weight:700; cursor:pointer; transition:filter .2s,background .2s;
}
.sheet :deep(.primary:hover) {filter:brightness(1.12)}
.account-card :deep(.exit) {background:transparent; color:var(--accent); border-color:var(--line)}
.account-card :deep(.exit:hover) {background:var(--tint)}
.passport {
  --gutter:clamp(26px,3.4vw,44px);
  max-width:1060px; grid-template-columns:40% 60%; margin:10px auto;
  grid-template-rows:1fr auto auto;
}
.passport .sheet {grid-area:1 / 2 / 3 / 3; padding:32px var(--gutter) 24px}
.passport .inscription {padding-top:40px}
.passport :deep(.shortcuts) {grid-area:2 / 1 / 4 / 2; border-right:1px solid var(--line)}
.passport :deep(.actions) {grid-area:3 / 2; padding:0 var(--gutter) 28px}
@media(max-width:760px){
  .account-card {display:block; max-width:510px; margin:0 auto; border-radius:16px}
  aside {height:clamp(155px,44vw,204px)}
  .inscription {padding:20px 24px}
  .dateline {font-size:10px}
  .title {font-size:27px; margin:6px 0}
  .title b {font-size:11px}
  .inscription p {display:none}
  .river {position:absolute; width:100%; bottom:-10%; margin:0; mask-image:none}
  aside::before {
    content:''; position:absolute; inset:0; z-index:1;
    background:linear-gradient(145deg,#fff2d9,#efd6ae);
    mask-image:linear-gradient(#000 22%,#000e 40%,transparent 70%),linear-gradient(90deg,#000 54%,transparent 89%);
    mask-composite:intersect;
  }
  :root[data-theme="dark"] aside::before {background:linear-gradient(145deg,#111b30,#253c5c)}
  .sheet,.passport .sheet {padding:22px clamp(16px,5vw,28px) 26px}
  .passport .inscription {padding-top:20px}
  .passport :deep(.shortcuts) {border-right:0; border-top:1px solid var(--line)}
  .passport :deep(.actions) {padding:0 clamp(16px,5vw,28px) 22px}
  .sheet :deep(h1) {font-size:24px}
}
</style>
