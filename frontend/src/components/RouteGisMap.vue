<template>
  <section class="route-gis" aria-label="五站步行地图">
    <header class="route-gis-head">
      <h3>步行地图</h3>
      <div class="route-gis-summary">
        <span><AppIcon name="route" size="13" /> {{ formatDistance(distance) }}</span>
        <span><AppIcon name="clock" size="13" /> 步行约 {{ formatDuration(duration) }}</span>
      </div>
    </header>

    <div class="route-gis-layout">
      <div ref="mapEl" class="route-gis-map" role="application" aria-label="五站路线与步行道路"></div>

      <aside class="route-gis-directions">
        <div class="route-gis-directions-head">
          <strong>步行指引</strong>
          <small>{{ legs.length }} 段步行路线</small>
        </div>
        <ol>
          <li v-for="(leg, index) in legs" :key="`${leg.from}-${leg.to}`">
            <span class="route-gis-leg-number">{{ index + 1 }}</span>
            <span class="route-gis-leg-copy">
              <strong>{{ stopName(leg.from) }} → {{ stopName(leg.to) }}</strong>
              <span>{{ leg.streets }}</span>
              <small>{{ formatDistance(leg.distance) }} · 约 {{ formatDuration(leg.duration) }}</small>
              <p>{{ leg.instructions.join('；') }}</p>
            </span>
          </li>
        </ol>
      </aside>
    </div>

    <footer class="route-gis-legend">
      <span><i class="is-route"></i> 推荐步行道路</span>
      <span><i class="is-start"></i> 起点</span>
      <span><i class="is-end"></i> 终点</span>
      <small>路线仅供参考，请以现场道路通行情况为准</small>
    </footer>
  </section>
</template>

<script setup>
import { nextTick, onActivated, onBeforeUnmount, onMounted, ref } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import AppIcon from './AppIcon.vue'
import { wgs84ToGcj02 } from '../utils/coordTransform'

const props = defineProps({
  stops: {
    type: Array,
    required: true
  },
  geometry: {
    type: Array,
    required: true
  },
  legs: {
    type: Array,
    required: true
  },
  distance: {
    type: Number,
    required: true
  },
  duration: {
    type: Number,
    required: true
  }
})

const emit = defineEmits(['select'])
const mapEl = ref(null)
let map = null

const mapPoint = (lat, lng) => {
  const point = wgs84ToGcj02(lat, lng)
  return [point.lat, point.lng]
}

const formatDistance = (meters) => {
  if (meters < 1000) return `${Math.round(meters)} m`
  return `${(meters / 1000).toFixed(1)} km`
}

const formatDuration = (seconds) => {
  const minutes = Math.max(1, Math.round(seconds / 60))
  return `${minutes} 分钟`
}

const stopName = (id) => props.stops.find(stop => stop.id === id)?.name || `站点 ${id}`

const markerIcon = (index) =>
  L.divIcon({
    className: 'route-gis-marker-host',
    html: `<span class="route-gis-marker ${index === 0 ? 'is-start' : index === props.stops.length - 1 ? 'is-end' : ''}">${index + 1}</span>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17]
  })

const initMap = () => {
  if (!mapEl.value || map) return

  const routePoints = props.geometry.map(([lng, lat]) => mapPoint(lat, lng))
  const firstPoint = routePoints[0] || [31.2338, 121.4758]

  map = L.map(mapEl.value, {
    center: firstPoint,
    zoom: 15,
    zoomControl: true,
    attributionControl: false,
    scrollWheelZoom: false
  })

  L.tileLayer(
    'https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}',
    {
      subdomains: ['1', '2', '3', '4'],
      maxZoom: 19
    }
  ).addTo(map)

  L.polyline(routePoints, {
    color: '#fffaf3',
    weight: 9,
    opacity: 0.95,
    lineCap: 'round',
    lineJoin: 'round'
  }).addTo(map)

  const routeLine = L.polyline(routePoints, {
    color: '#7F2D2F',
    weight: 5,
    opacity: 0.96,
    lineCap: 'round',
    lineJoin: 'round'
  }).addTo(map)

  props.stops.forEach((stop, index) => {
    L.marker(mapPoint(stop.lat, stop.lng), {
      icon: markerIcon(index),
      title: `${index + 1}. ${stop.name}`
    })
      .addTo(map)
      .bindTooltip(`${index + 1}. ${stop.name}`, {
        direction: 'top',
        offset: [0, -16],
        className: 'route-gis-tooltip'
      })
      .on('click', () => emit('select', stop))
  })

  map.fitBounds(routeLine.getBounds(), {
    padding: [26, 26],
    maxZoom: 16
  })

  window.setTimeout(() => map?.invalidateSize(), 60)
}

onActivated(() => nextTick(() => map?.invalidateSize()))

onMounted(() => {
  nextTick(initMap)
})

onBeforeUnmount(() => {
  if (map) {
    map.remove()
    map = null
  }
})
</script>

<style scoped>
.route-gis { margin-top: 24px; }
.route-gis-head, .route-gis-summary, .route-gis-summary span {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.route-gis-head { justify-content: space-between; margin-bottom: 16px; }
#app .route-gis-head h3 { color: var(--ink); font-size: 18px; }
.route-gis-summary { gap: 16px; color: var(--muted); font-size: 14px; }
.route-gis-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(280px, 0.65fr);
  gap: 16px;
  align-items: stretch;
}

.route-gis-map {
  width: 100%;
  height: 480px;
  min-height: 480px;
  overflow: hidden;
  border: 1px solid rgba(129, 2, 31, 0.09);
  border-radius: 15px;
  background: var(--soft);
  z-index: 0;
}

.route-gis-directions {
  min-width: 0;
  max-height: 480px;
  overflow-y: auto;
  padding: 16px;
  border-radius: 16px;
  background: var(--paper);
}
.route-gis-directions-head { display: flex; align-items: center; justify-content: space-between; font-size: 16px; }
.route-gis-directions-head small, .route-gis-leg-copy small { color: var(--muted); font-size: 12px; }
.route-gis-directions li {
  display: flex; align-items: flex-start; gap: 8px; margin-top: 16px;
  padding: 16px 0 0; border-top: 1px solid var(--line);
}
.route-gis-leg-number {
  display: grid; place-items: center; flex: 0 0 24px; height: 24px;
  border-radius: 50%; background: var(--tint); color: var(--accent); font-size: 13px;
}
.route-gis-leg-copy { display: flex; flex-direction: column; gap: 4px; font-size: 14px; }
.route-gis-leg-copy > span { color: var(--accent); font-size: 13px; }
.route-gis-leg-copy p { font-size: 13px; line-height: 1.6; color: var(--muted); }
.route-gis-legend {
  display: flex;
  align-items: center;
  gap: 13px;
  flex-wrap: wrap;
  margin-top: 10px;
  color: var(--apple-secondary);
  font-size: 12px;
}

.route-gis-legend span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.route-gis-legend i {
  display: inline-block;
  width: 14px;
  height: 3px;
  border-radius: 9px;
  background: #7F2D2F;
}

:deep(.route-gis-marker.is-start) { background: #542122; }
:deep(.route-gis-marker.is-end) { background: #54575a; }

.route-gis-legend i.is-start {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #542122;
}

.route-gis-legend i.is-end {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #54575a;
}

.route-gis-legend small {
  margin-left: auto;
  color: var(--apple-tertiary);
  font-size: 12px;
}

:deep(.route-gis-marker-host) {
  background: transparent;
  border: 0;
}

:deep(.route-gis-marker) {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  color: #fff;
  font-size: 13px;
  font-weight: 700;
  border: 3px solid #fff;
  border-radius: 50%;
  background: var(--action);
  box-shadow: 0 5px 14px rgba(76, 7, 24, 0.32);
}

:deep(.route-gis-tooltip) {
  padding: 6px 8px;
  color: var(--apple-ink);
  font-family: inherit;
  font-size: 12px;
  font-weight: 650;
  border: 1px solid rgba(129, 2, 31, 0.1);
  border-radius: 7px;
  background: var(--paper);
  box-shadow: 0 5px 16px rgba(74, 2, 20, 0.13);
}

:deep(.route-gis-tooltip::before) {
  border-top-color: var(--paper);
}

@media (max-width: 900px) {
  .route-gis-layout {
    grid-template-columns: 1fr;
  }

  .route-gis-map {
    height: 390px;
    min-height: 390px;
  }

  .route-gis-directions {
    max-height: none;
    overflow-y: visible;
  }
}

@media (max-width: 768px) {


  .route-gis-head {
    gap: 8px;
  }

  .route-gis-summary {
    justify-content: flex-start;
  }

  .route-gis-map {
    height: 400px;
    min-height: 400px;
  }

  .route-gis-directions {
    padding: 11px;
  }

  .route-gis-legend small {
    width: 100%;
    margin-left: 0;
  }
}

@media (max-width: 480px) {
  .route-gis-map {
    height: clamp(320px,43dvh,420px);
    min-height: 320px;
  }
}

/* Retain the compact map framing on very wide layouts. */
@media (min-width: 1200px) {
  .route-gis-map {
    height: 500px;
    min-height: 500px;
  }

  .route-gis-directions {
    max-height: 500px;
  }
}

</style>
