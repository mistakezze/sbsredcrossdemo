<template>
  <!-- Foreground in the same coordinates as the bank, above the wake and the ferry. -->
  <svg class="quay" viewBox="0 0 1080 630" aria-hidden="true" fill="url(#bronze)">
    <defs>
      <linearGradient id="bronze">
        <stop stop-color="#222934"/><stop offset=".1" stop-color="#b7814e"/>
        <stop offset=".21" stop-color="#ffcf80"/><stop offset=".28" stop-color="#795237"/>
        <stop offset=".52" stop-color="#30353d"/><stop offset=".8" stop-color="#131f2c"/>
        <stop offset="1" stop-color="#37424c"/>
      </linearGradient>
      <radialGradient id="glass" cx=".32" cy=".29" r=".69">
        <stop stop-color="#fffde6"/><stop offset=".65" stop-color="#ffe8b4"/><stop offset="1" stop-color="#d9ae72"/>
      </radialGradient>
      <radialGradient id="lamplight">
        <stop stop-color="#fff"/><stop offset=".26" stop-color="#fff3ba"/>
        <stop offset=".34" stop-color="#ffc055" stop-opacity=".55"/>
        <stop offset="1" stop-color="#ff9d3d" stop-opacity="0"/>
      </radialGradient>
      <g id="lantern">
        <ellipse cy="-28" rx="25" ry="27" fill="url(#glass)" stroke="#77543a" stroke-width="2"/>
        <path d="M-14 -51Q0 -64 14 -51Q0 -55 -14 -51M-15 -6H15V0H11L5 13H-5L-11 0H-15Z" stroke="#202a36" stroke-width="2"/>
        <path d="M-5 -53Q-19 -28 -6 -5M5 -53Q19 -28 6 -5" fill="none" stroke="#956137" stroke-width="1.5"/>
        <path d="M0 -69L5 -56H-5Z"/>
        <circle class="light" cy="-28" r="81" fill="url(#lamplight)"/>
      </g>
      <g id="arm" stroke="#152532" fill="none">
        <path d="M0 14C16 6 50 -9 50 -44M5 33C42 1 54 30 61 8C66 -12 40 -13 44 4C45 9 51 8 51 5" stroke-width="7"/>
        <path d="M0 11C15 4 47 -10 48 -41M6 30C43 -2 55 26 60 6" stroke="#dba361" stroke-width="2"/>
      </g>
    </defs>
    <g transform="translate(980 333)" stroke-linejoin="round">
      <use href="#arm"/><use href="#arm" transform="scale(-1 1)"/>
      <path d="M-8 -96H8V-38L12 -17L9 0L12 16L8 52L12 198H-12L-8 52L-12 16L-9 0L-12 -17L-8 -38Z" stroke="#172731" stroke-width="2"/>
      <path d="M-14 -76H14L9 -67H-9ZM-15 32H15L12 40H-12ZM-17 184H17V204H-17Z" stroke="#212d36" stroke-width="3"/>
      <path d="M-13 -74H11M-14 32H12M-11 -18H9M-12 17H10M-14 185H14" stroke="#efbd6b" stroke-width="2"/>
      <use href="#lantern" transform="translate(0 -105) scale(1.17)"/>
      <use class="side-light" href="#lantern" transform="translate(50 -52) scale(.86)"/>
      <use class="side-light" href="#lantern" transform="translate(-50 -52) scale(.86)"/>
    </g>
    <g fill="#162836" stroke="#142632" stroke-linejoin="round">
      <path d="M689 638L1100 539V551L689 648Z"/>
      <path d="M719 630L1100 538" stroke="#ffc67a" stroke-width="3"/>
      <path d="M755 628L765 646L780 624L802 639L826 615L852 638L882 601L915 631L947 585M1060 630L1080 571" stroke-width="6" fill="none"/>
      <path d="M855 630V596L850 590H860V581H869V590H879L874 596V630M1055 630V556L1048 549H1061V537H1071V549H1084L1078 556V630"/>
      <path d="M941 630V559L930 552V543H945L954 526H1006L1015 543H1030V552L1019 559V630Z"/>
      <path d="M930 544L958 540H1030L1003 544ZM943 558L957 552H1025L1008 558ZM950 541L955 527H1005L966 531L962 541Z" stroke="none" fill="#e6aa60"/>
      <path d="M944 630V563H958V630M857 629V595M1058 630V553" stroke="#93643d" stroke-width="4"/>
      <path d="M969 630V565H1009V630M976 630V571H1002V630" fill="none" stroke="#44505a" stroke-width="3"/>
    </g>
  </svg>
</template>

<style scoped>
.quay { position:absolute; inset:0; width:100%; height:100%; }
.light { opacity:var(--bulb, var(--lights)); }
.side-light { --bulb:clamp(0,calc((var(--bund-time) - .62) * 4),1); }
</style>
