<script setup>
defineProps({ name: String })
</script>
<template>
  <svg viewBox="0 0 104 84" fill="#fff4dc" stroke="#563a2c" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
    <ellipse cx="54" cy="71" rx="39" ry="5" fill="#bc966e" opacity=".2" stroke="none"/>
    <g v-if="name === 'map'" transform="rotate(-8 52 42)">
      <path d="M15 27l23-9 28 11 21-8 4 44-24 7-29-12-26 8Z" fill="#f3ce8e"/>
      <path d="M38 18v42l29 12-1-43Z"/>
      <path d="M16 51q17-14 31-4t18-7l20-11" stroke="#789e94" stroke-width="5" fill="none"/>
      <path d="M22 57q4-20 20-18t16 14l20 6" stroke-dasharray="3 4" fill="none"/>
      <g class="pin">
        <path d="M62 46Q33 13 62 7Q91 12 62 46Z" fill="#c74b33"/>
        <circle cx="62" cy="21" r="6"/>
      </g>
    </g>
    <g v-else-if="name === 'sparkles'" transform="rotate(14 52 42)">
      <circle cx="52" cy="9" r="6" fill="none" stroke-width="3"/>
      <circle cx="52" cy="44" r="31" fill="#ca9151"/>
      <circle cx="52" cy="42" r="28" fill="#f3d398"/>
      <circle cx="52" cy="42" r="23"/>
      <circle cx="52" cy="42" r="19" stroke-dasharray="1 4" fill="none"/>
      <g class="needle">
        <path d="M62 21l-5 24-15 18 5-24Z" fill="#557f7b"/>
        <path d="M62 21l-5 24-10-6Z" fill="#c74b33"/>
      </g>
      <circle cx="52" cy="42" r="3"/>
      <path d="M84 5q0 8 7 9-7 1-7 9-2-8-8-9 7-1 8-9Z" fill="#e5ae57"/>
    </g>
    <g v-else-if="name === 'calendar'" transform="rotate(-9 52 42)">
      <path d="M19 20h62l10 50H23Z" fill="#9c553c"/>
      <rect x="15" y="17" width="66" height="52" rx="5"/>
      <path d="M15 33V22q0-5 5-5h56q5 0 5 5v11Z" fill="#c74b33"/>
      <path d="M29 12v11m18-11v11m19-11v11" stroke-width="5"/>
      <path d="M24 42h47M24 51h47M24 60h47" stroke-dasharray="4 6" stroke-width="4" stroke="#b3926b"/>
      <g class="badge">
        <circle cx="70" cy="57" r="15"/>
        <path d="M67 47h6v7h7v6h-7v7h-6v-7h-7v-6h7Z" fill="#c4422f" stroke="none"/>
      </g>
    </g>
    <g v-else transform="rotate(12 52 42)">
      <rect x="23" y="14" width="53" height="60" rx="4" fill="#efcd98"/>
      <rect x="20" y="10" width="53" height="60" rx="4" fill="#55817a"/>
      <path d="M28 11v58M35 20h31M35 59h31" stroke="#eacda4"/>
      <circle cx="50" cy="39" r="13" stroke="#f6d6a3" fill="none"/>
      <path class="check" d="M43 39l5 5 9-11" pathLength="1" fill="none" stroke="#f7deb6" stroke-width="3"/>
      <path d="M74 32h9v36l-4 8-5-8Z" fill="#edb560"/>
      <path d="M74 32v-6h9v6Z" fill="#c74b33"/>
    </g>
  </svg>
</template>

<style scoped>
@media (prefers-reduced-motion:no-preference) {
  .portal a:is(:hover,:focus-visible) .pin { animation:pin-hop .55s ease-out; }
  .portal a:is(:hover,:focus-visible) .needle { transform-origin:52px 42px; animation:compass .8s ease-in-out; }
  .portal a:is(:hover,:focus-visible) .badge { transform-origin:70px 57px; animation:pulse .55s ease-out; }
  .portal a:is(:hover,:focus-visible) .check { stroke-dasharray:1; animation:tick .45s ease-out; }
}
@keyframes pin-hop {
  32% { transform:translateY(-7px); }
  58% { transform:translateY(1px); }
  78% { transform:translateY(-2px); }
}
@keyframes compass {
  32% { transform:rotate(-72deg); }
  62% { transform:rotate(14deg); }
  84% { transform:rotate(-4deg); }
}
@keyframes pulse {
  32% { transform:scale(1.18); }
  60% { transform:scale(.95); }
}
@keyframes tick { from { stroke-dashoffset:1; } }
</style>
