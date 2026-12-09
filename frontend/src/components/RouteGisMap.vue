<template>
  <section class="route-gis" aria-label="路线 1 步行地图">
    <header class="route-gis-head">
      <div>
        <span class="route-gis-kicker">
          <AppIcon name="map" size="14" />
          GIS WALKING ROUTE
        </span>
        <h3>五站步行路线图</h3>
      </div>
      <div class="route-gis-summary">
        <span><AppIcon name="route" size="13" /> {{ formatDistance(distance) }}</span>
        <span><AppIcon name="clock" size="13" /> 步行约 {{ formatDuration(duration) }}</span>
      </div>
    </header>

    <div class="route-gis-layout">
      <div ref="mapEl" class="route-gis-map" role="application" aria-label="五站路线与步行道路"></div>

      <aside class="route-gis-directions">
        <div class="route-gis-directions-head">
          <strong>沿途怎么走</strong>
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
      <small>路线几何来自公开步行路由数据，现场通行以道路实际管控为准</small>
    </footer>
  </section>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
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
    html: `<span class="route-gis-marker">${index + 1}</span>`,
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
    color: '#c62442',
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
.route-gis {
  position: relative;
  z-index: 1;
  margin-top: 20px;
  padding: 18px;
  border: 1px solid var(--apple-separator);
  border-radius: 20px;
  background:
    radial-gradient(circle at 100% 0%, rgba(239, 86, 84, 0.1), transparent 32%),
    rgba(255, 250, 244, 0.72);
}

.route-gis-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 18px;
  margin-bottom: 14px;
}

.route-gis-kicker {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--apple-red-deep);
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.08em;
}

#app .route-gis-head h3 {
  margin: 5px 0 0;
  color: var(--apple-ink);
  font-size: 20px;
}

.route-gis-summary {
  display: flex;
  gap: 7px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.route-gis-summary span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 8px;
  color: var(--apple-secondary);
  font-size: 11px;
  font-weight: 650;
  border: 1px solid rgba(129, 2, 31, 0.07);
  border-radius: 7px;
  background: rgba(255, 255, 255, 0.55);
}

.route-gis-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(280px, 0.65fr);
  gap: 12px;
  align-items: stretch;
}

.route-gis-map {
  width: 100%;
  height: 480px;
  min-height: 480px;
  overflow: hidden;
  border: 1px solid rgba(129, 2, 31, 0.09);
  border-radius: 15px;
  background: #f4eee7;
  z-index: 0;
}

.route-gis-directions {
  min-width: 0;
  max-height: 480px;
  overflow-y: auto;
  padding: 13px;
  border: 1px solid rgba(129, 2, 31, 0.07);
  border-radius: 15px;
  background: rgba(255, 255, 255, 0.52);
  scrollbar-width: thin;
  scrollbar-color: rgba(129, 2, 31, 0.2) transparent;
}

.route-gis-directions-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 9px;
  border-bottom: 1px solid rgba(129, 2, 31, 0.07);
}

.route-gis-directions-head strong {
  color: var(--apple-ink);
  font-size: 13px;
}

.route-gis-directions-head small {
  color: var(--apple-tertiary);
  font-size: 9.5px;
}

.route-gis-directions ol {
  display: grid;
  gap: 7px;
  margin-top: 9px;
  list-style: none;
}

.route-gis-directions li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px;
  border-radius: 9px;
  background: rgba(129, 2, 31, 0.035);
}

.route-gis-leg-number {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  color: #fff;
  font-size: 9px;
  font-weight: 800;
  flex-shrink: 0;
  border-radius: 50%;
  background: var(--apple-red-deep);
}

.route-gis-leg-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
}

.route-gis-leg-copy strong {
  color: var(--apple-ink);
  font-size: 11px;
  line-height: 1.45;
}

.route-gis-leg-copy > span {
  margin-top: 2px;
  color: var(--apple-red-deep);
  font-size: 10px;
  font-weight: 650;
  line-height: 1.4;
}

.route-gis-leg-copy small {
  margin-top: 2px;
  color: var(--apple-tertiary);
  font-size: 9.5px;
}

.route-gis-leg-copy p {
  margin-top: 4px;
  color: var(--apple-secondary);
  font-size: 10px;
  line-height: 1.55;
}

.route-gis-legend {
  display: flex;
  align-items: center;
  gap: 13px;
  flex-wrap: wrap;
  margin-top: 10px;
  color: var(--apple-secondary);
  font-size: 9px;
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
  background: #c62442;
}

.route-gis-legend i.is-start {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #81021f;
}

.route-gis-legend i.is-end {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #ef5654;
}

.route-gis-legend small {
  margin-left: auto;
  color: var(--apple-tertiary);
  font-size: 8.5px;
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
  font-size: 12px;
  font-weight: 800;
  border: 3px solid #fff;
  border-radius: 50%;
  background: linear-gradient(145deg, #ef5654, #81021f);
  box-shadow: 0 5px 14px rgba(76, 7, 24, 0.32);
}

:deep(.route-gis-tooltip) {
  padding: 6px 8px;
  color: var(--apple-ink);
  font-family: inherit;
  font-size: 9px;
  font-weight: 650;
  border: 1px solid rgba(129, 2, 31, 0.1);
  border-radius: 7px;
  background: rgba(255, 250, 244, 0.96);
  box-shadow: 0 5px 16px rgba(74, 2, 20, 0.13);
}

:deep(.route-gis-tooltip::before) {
  border-top-color: rgba(255, 250, 244, 0.96);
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
  .route-gis {
    margin-top: 14px;
    padding: 12px;
  }

  .route-gis-head {
    align-items: flex-start;
    flex-direction: column;
    gap: 9px;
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
    height: 420px;
    min-height: 420px;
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

:root[data-theme="dark"] .route-gis {
  border-color: rgba(255, 255, 255, 0.075);
  background:
    radial-gradient(circle at 100% 0%, rgba(239, 86, 84, 0.1), transparent 32%),
    rgba(255, 255, 255, 0.025);
}

:root[data-theme="dark"] .route-gis-summary span,
:root[data-theme="dark"] .route-gis-directions {
  border-color: rgba(255, 255, 255, 0.075);
  background: rgba(255, 255, 255, 0.035);
}

:root[data-theme="dark"] .route-gis-directions li {
  background: rgba(255, 255, 255, 0.035);
}

:root[data-theme="dark"] :deep(.route-gis-tooltip) {
  color: #feeee1;
  border-color: rgba(255, 255, 255, 0.1);
  background: rgba(29, 23, 26, 0.96);
}
</style>
