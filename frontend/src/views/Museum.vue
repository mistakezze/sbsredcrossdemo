<template>
  <div class="museum-page">
    <header class="museum-hero">
      <div class="museum-hero-glow" aria-hidden="true"></div>
      <div class="museum-hero-copy">
        <span class="museum-eyebrow">
          <AppIcon name="book" size="14" />
          红十字历史馆
        </span>
        <h1>{{ activeHall.name }}</h1>
        <p class="museum-english">{{ activeHall.englishName }}</p>
        <p class="museum-intro">{{ activeHall.intro }}</p>
      </div>
      <div class="museum-hero-mark" aria-hidden="true">
        <AppIcon :name="activeHall.key === 'china' ? 'globe' : 'building'" size="39" />
      </div>
      <div class="museum-stats">
        <div v-for="stat in activeHall.stats" :key="stat.label" class="museum-stat">
          <strong>{{ stat.value }}</strong>
          <span>{{ stat.label }}</span>
        </div>
      </div>
    </header>

    <nav class="museum-hall-switch" aria-label="选择历史馆">
      <button
        v-for="hall in MUSEUM_HALLS"
        :key="hall.key"
        class="museum-hall-button"
        :class="{ active: activeHallKey === hall.key }"
        @click="selectHall(hall.key)"
      >
        <span class="museum-hall-icon">
          <AppIcon :name="hall.key === 'china' ? 'globe' : 'building'" size="19" />
        </span>
        <span class="museum-hall-copy">
          <strong>{{ hall.shortName }}</strong>
          <small>{{ hall.period }}</small>
        </span>
        <AppIcon name="chevronRight" size="15" />
      </button>
    </nav>

    <nav class="museum-topic-nav" aria-label="展馆主题分类">
      <button
        v-for="section in activeHall.sections"
        :key="section.key"
        class="museum-topic-button"
        :class="{ active: activeSectionKey === section.key }"
        @click="activeSectionKey = section.key"
      >
        <AppIcon :name="section.icon" size="15" />
        {{ section.label }}
      </button>
    </nav>

    <section class="museum-content">
      <header class="museum-section-head">
        <span class="museum-section-kicker">{{ activeSection.kicker }}</span>
        <h2>{{ activeSection.title }}</h2>
        <p>{{ activeSection.summary }}</p>
      </header>

      <div v-if="activeSection.timeline" class="museum-timeline">
        <article
          v-for="(item, index) in activeSection.timeline"
          :key="`${activeSection.key}-${index}`"
          class="museum-timeline-item"
        >
          <time class="museum-timeline-year">{{ item.year }}</time>
          <span class="museum-timeline-axis">
            <i></i>
          </span>
          <div class="museum-timeline-card">
            <h3>{{ item.title }}</h3>
            <p>{{ item.text }}</p>
          </div>
        </article>
      </div>

      <div v-if="activeSection.metrics" class="museum-metrics">
        <div v-for="metric in activeSection.metrics" :key="metric.label" class="museum-metric">
          <strong>{{ metric.value }}</strong>
          <span>{{ metric.label }}</span>
        </div>
      </div>

      <details v-if="activeSection.directory" class="museum-directory">
        <summary>
          <span>
            <AppIcon name="route" size="15" />
            {{ activeSection.directory.title }}
          </span>
          <small>{{ activeSection.directory.rows.length }} 条记录</small>
        </summary>
        <div class="museum-table-scroll">
          <table>
            <thead>
              <tr>
                <th v-for="column in activeSection.directory.columns" :key="column">{{ column }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(row, rowIndex) in activeSection.directory.rows"
                :key="`${activeHallKey}-branch-${rowIndex}`"
              >
                <td v-for="(cell, cellIndex) in row" :key="cellIndex">{{ cell }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </details>

      <div v-if="activeSection.people" class="museum-people">
        <article v-for="person in activeSection.people" :key="person.name" class="museum-person-card">
          <span class="museum-person-avatar">
            <AppIcon name="userHeart" size="21" />
          </span>
          <div>
            <div class="museum-person-head">
              <h3>{{ person.name }}</h3>
              <span>{{ person.years }}</span>
            </div>
            <p class="museum-person-role">{{ person.role }}</p>
            <p class="museum-person-text">{{ person.text }}</p>
          </div>
        </article>
      </div>

      <div v-if="activeSection.artifacts" class="museum-artifacts">
        <article v-for="artifact in activeSection.artifacts" :key="artifact.title" class="museum-artifact-card">
          <span class="museum-artifact-icon">
            <AppIcon :name="artifact.icon" size="21" />
          </span>
          <div>
            <span class="museum-artifact-period">{{ artifact.period }}</span>
            <h3>{{ artifact.title }}</h3>
            <p>{{ artifact.text }}</p>
          </div>
        </article>
      </div>

      <p v-if="activeSection.note" class="museum-note">
        <AppIcon name="note" size="14" />
        {{ activeSection.note }}
      </p>
    </section>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { MUSEUM_HALLS } from '../data/museumContent'

const route = useRoute()
const initialHall =
  MUSEUM_HALLS.find(hall => hall.key === route.query.hall) || MUSEUM_HALLS[0]
const activeHallKey = ref(initialHall.key)
const activeSectionKey = ref(initialHall.sections[0].key)

const activeHall = computed(
  () => MUSEUM_HALLS.find(hall => hall.key === activeHallKey.value) || MUSEUM_HALLS[0]
)
const activeSection = computed(
  () =>
    activeHall.value.sections.find(section => section.key === activeSectionKey.value) ||
    activeHall.value.sections[0]
)

const selectHall = (key) => {
  const hall = MUSEUM_HALLS.find(item => item.key === key)
  if (!hall) return
  activeHallKey.value = hall.key
  activeSectionKey.value = hall.sections[0].key
}

watch(
  () => route.query.hall,
  key => {
    if (key) selectHall(String(key))
  }
)
</script>

<style scoped>
.museum-page {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 8px 0 36px;
}

.museum-hero {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 24px;
  padding: 30px;
  border: 1px solid rgba(254, 238, 225, 0.15);
  border-radius: 29px;
  background:
    radial-gradient(circle at 87% 8%, rgba(239, 86, 84, 0.38), transparent 32%),
    radial-gradient(circle at 10% 120%, rgba(129, 2, 31, 0.5), transparent 42%),
    linear-gradient(125deg, #34000c 0%, #680019 58%, var(--palette-burgundy) 100%);
  color: var(--palette-lotus-white);
  box-shadow: 0 20px 48px rgba(71, 0, 18, 0.2);
}

.museum-hero-glow {
  position: absolute;
  top: -160px;
  right: 100px;
  z-index: -1;
  width: 380px;
  height: 380px;
  border: 1px solid rgba(254, 238, 225, 0.08);
  border-radius: 50%;
}

.museum-hero-glow::after {
  content: "";
  position: absolute;
  inset: 54px;
  border: 1px solid rgba(254, 238, 225, 0.06);
  border-radius: inherit;
}

.museum-hero-copy {
  max-width: 760px;
}

.museum-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 14px;
  padding: 6px 10px;
  border: 1px solid rgba(254, 238, 225, 0.16);
  border-radius: 999px;
  background: rgba(254, 238, 225, 0.08);
  color: rgba(254, 238, 225, 0.84);
  font-size: 10px;
  font-weight: 680;
  letter-spacing: 0.04em;
}

#app .museum-hero h1 {
  margin: 0;
  color: var(--palette-lotus-white);
  font-size: clamp(34px, 4.6vw, 54px);
  font-weight: 770;
  letter-spacing: -0.055em;
}

.museum-english {
  margin-top: 3px;
  color: rgba(254, 238, 225, 0.46);
  font-size: 10px;
  font-weight: 650;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.museum-intro {
  max-width: 650px;
  margin-top: 13px;
  color: rgba(254, 238, 225, 0.7);
  font-size: 12.5px;
  line-height: 1.8;
}

.museum-hero-mark {
  width: 76px;
  height: 76px;
  display: grid;
  place-items: center;
  align-self: start;
  border: 1px solid rgba(254, 238, 225, 0.15);
  border-radius: 23px;
  background: rgba(254, 238, 225, 0.09);
  color: rgba(254, 238, 225, 0.82);
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.1) inset;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}

.museum-stats {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 7px;
  padding: 5px;
  border: 1px solid rgba(254, 238, 225, 0.1);
  border-radius: 17px;
  background: rgba(22, 0, 7, 0.2);
}

.museum-stat {
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(254, 238, 225, 0.075);
}

.museum-stat strong {
  display: block;
  color: #ffb0ac;
  font-size: 19px;
  font-weight: 750;
  line-height: 1.2;
  letter-spacing: -0.02em;
}

.museum-stat span {
  display: block;
  margin-top: 3px;
  color: rgba(254, 238, 225, 0.58);
  font-size: 8.5px;
  line-height: 1.4;
}

.museum-hall-switch {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.museum-hall-button {
  display: flex;
  align-items: center;
  gap: 11px;
  width: 100%;
  padding: 11px 13px;
  border: 1px solid var(--apple-separator);
  border-radius: 16px;
  background: var(--apple-surface);
  color: var(--apple-secondary);
  text-align: left;
  font-family: inherit;
  cursor: pointer;
  box-shadow: var(--apple-shadow);
  transition:
    transform 0.2s ease,
    border-color 0.2s ease,
    background 0.2s ease;
}

.museum-hall-button:hover {
  transform: translateY(-1px);
  border-color: rgba(239, 86, 84, 0.23);
}

.museum-hall-button.active {
  border-color: rgba(239, 86, 84, 0.33);
  background: linear-gradient(135deg, rgba(239, 86, 84, 0.12), rgba(129, 2, 31, 0.035));
  color: var(--palette-burgundy);
}

.museum-hall-icon {
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  border-radius: 12px;
  background: rgba(239, 86, 84, 0.12);
  color: var(--palette-silver-red);
}

.museum-hall-copy {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.museum-hall-copy strong {
  color: var(--apple-ink);
  font-size: 13px;
  font-weight: 700;
}

.museum-hall-copy small {
  color: var(--apple-tertiary);
  font-size: 9px;
}

.museum-topic-nav {
  display: flex;
  gap: 5px;
  overflow-x: auto;
  padding: 5px;
  border: 1px solid var(--apple-separator);
  border-radius: 16px;
  background: var(--apple-fill);
  scrollbar-width: none;
}

.museum-topic-nav::-webkit-scrollbar {
  display: none;
}

.museum-topic-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex: 1;
  min-width: max-content;
  padding: 9px 13px;
  border: 0;
  border-radius: 11px;
  background: transparent;
  color: var(--apple-secondary);
  font-family: inherit;
  font-size: 10.5px;
  font-weight: 620;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background 0.2s ease,
    color 0.2s ease;
}

.museum-topic-button:hover {
  color: var(--palette-burgundy);
}

.museum-topic-button.active {
  background: linear-gradient(180deg, #f66c68, var(--palette-silver-red));
  color: var(--palette-burgundy-deep);
  box-shadow: 0 7px 17px rgba(129, 2, 31, 0.12);
}

.museum-content {
  padding: 25px;
  border: 1px solid var(--apple-separator);
  border-radius: 25px;
  background: var(--apple-surface);
  box-shadow: var(--apple-shadow);
  backdrop-filter: blur(18px) saturate(120%);
  -webkit-backdrop-filter: blur(18px) saturate(120%);
}

.museum-section-head {
  max-width: 780px;
  margin-bottom: 22px;
}

.museum-section-kicker {
  color: var(--palette-silver-red);
  font-size: 9px;
  font-weight: 760;
  letter-spacing: 0.14em;
}

#app .museum-section-head h2 {
  margin-top: 5px;
  color: var(--apple-ink);
  font-size: clamp(23px, 3vw, 31px);
  font-weight: 740;
  letter-spacing: -0.035em;
}

.museum-section-head p {
  margin-top: 8px;
  color: var(--apple-secondary);
  font-size: 11.5px;
  line-height: 1.8;
}

.museum-timeline {
  display: grid;
  gap: 0;
}

.museum-timeline-item {
  display: grid;
  grid-template-columns: 112px 24px minmax(0, 1fr);
  align-items: stretch;
}

.museum-timeline-year {
  padding: 17px 13px 17px 0;
  color: var(--palette-burgundy);
  font-size: 11px;
  font-weight: 720;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.museum-timeline-axis {
  position: relative;
  display: flex;
  justify-content: center;
}

.museum-timeline-axis::before {
  content: "";
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  background: rgba(129, 2, 31, 0.12);
}

.museum-timeline-item:first-child .museum-timeline-axis::before {
  top: 21px;
}

.museum-timeline-item:last-child .museum-timeline-axis::before {
  bottom: calc(100% - 21px);
}

.museum-timeline-axis i {
  position: relative;
  z-index: 1;
  width: 9px;
  height: 9px;
  margin-top: 17px;
  border: 2px solid var(--apple-surface-solid);
  border-radius: 50%;
  background: var(--palette-silver-red);
  box-shadow: 0 0 0 3px rgba(239, 86, 84, 0.12);
}

.museum-timeline-card {
  margin: 7px 0 7px 13px;
  padding: 13px 15px;
  border: 1px solid rgba(129, 2, 31, 0.075);
  border-radius: 14px;
  background: rgba(129, 2, 31, 0.028);
}

.museum-timeline-card h3 {
  color: var(--apple-ink);
  font-size: 13px;
  font-weight: 700;
}

.museum-timeline-card p {
  margin-top: 4px;
  color: var(--apple-secondary);
  font-size: 10.5px;
  line-height: 1.72;
}

.museum-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin-top: 20px;
}

.museum-metric {
  padding: 14px;
  border: 1px solid rgba(129, 2, 31, 0.075);
  border-radius: 14px;
  background: linear-gradient(145deg, rgba(239, 86, 84, 0.08), rgba(129, 2, 31, 0.025));
}

.museum-metric strong {
  display: block;
  color: var(--palette-burgundy);
  font-size: 20px;
  font-weight: 750;
  font-variant-numeric: tabular-nums;
}

.museum-metric span {
  display: block;
  margin-top: 3px;
  color: var(--apple-secondary);
  font-size: 9px;
}

.museum-directory {
  margin-top: 20px;
  border: 1px solid var(--apple-separator);
  border-radius: 15px;
  background: rgba(129, 2, 31, 0.025);
}

.museum-directory summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 13px 15px;
  color: var(--apple-ink);
  font-size: 11px;
  font-weight: 680;
  cursor: pointer;
  list-style: none;
}

.museum-directory summary::-webkit-details-marker {
  display: none;
}

.museum-directory summary span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.museum-directory summary small {
  color: var(--apple-tertiary);
  font-size: 9px;
  font-weight: 500;
}

.museum-table-scroll {
  overflow-x: auto;
  padding: 0 12px 12px;
}

.museum-table-scroll table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  overflow: hidden;
  border: 1px solid rgba(129, 2, 31, 0.09);
  border-radius: 11px;
  font-size: 9.5px;
}

.museum-table-scroll th,
.museum-table-scroll td {
  padding: 8px 10px;
  border-bottom: 1px solid rgba(129, 2, 31, 0.07);
  text-align: left;
}

.museum-table-scroll th {
  background: rgba(129, 2, 31, 0.075);
  color: var(--apple-secondary);
  font-weight: 700;
}

.museum-table-scroll td {
  color: var(--apple-secondary);
}

.museum-table-scroll tr:last-child td {
  border-bottom: 0;
}

.museum-people,
.museum-artifacts {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 9px;
}

.museum-person-card,
.museum-artifact-card {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  padding: 15px;
  border: 1px solid rgba(129, 2, 31, 0.08);
  border-radius: 16px;
  background: rgba(129, 2, 31, 0.03);
}

.museum-person-avatar,
.museum-artifact-icon {
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  border-radius: 12px;
  background: rgba(239, 86, 84, 0.12);
  color: var(--palette-silver-red);
}

.museum-person-card > div,
.museum-artifact-card > div {
  min-width: 0;
}

.museum-person-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.museum-person-head h3,
.museum-artifact-card h3 {
  color: var(--apple-ink);
  font-size: 13px;
  font-weight: 700;
}

.museum-person-head span,
.museum-artifact-period {
  color: var(--palette-silver-red);
  font-size: 8px;
  font-weight: 650;
}

.museum-person-role {
  margin-top: 2px;
  color: var(--palette-burgundy);
  font-size: 9px;
  font-weight: 650;
}

.museum-person-text,
.museum-artifact-card p {
  margin-top: 6px;
  color: var(--apple-secondary);
  font-size: 9.5px;
  line-height: 1.65;
}

.museum-artifact-period {
  display: block;
  margin-bottom: 3px;
  letter-spacing: 0.05em;
}

.museum-note {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  margin-top: 20px;
  padding: 11px 13px;
  border-left: 3px solid var(--palette-silver-red);
  border-radius: 10px;
  background: rgba(239, 86, 84, 0.06);
  color: var(--apple-secondary);
  font-size: 9.5px;
  line-height: 1.65;
}

:root[data-theme="dark"] .museum-hall-button {
  border-color: rgba(254, 238, 225, 0.09);
}

:root[data-theme="dark"] .museum-hall-button.active {
  background: linear-gradient(135deg, rgba(239, 86, 84, 0.13), rgba(129, 2, 31, 0.08));
}

:root[data-theme="dark"] .museum-topic-nav,
:root[data-theme="dark"] .museum-directory {
  border-color: rgba(254, 238, 225, 0.09);
}

:root[data-theme="dark"] .museum-timeline-axis::before,
:root[data-theme="dark"] .museum-table-scroll th,
:root[data-theme="dark"] .museum-table-scroll td {
  border-color: rgba(254, 238, 225, 0.08);
}

:root[data-theme="dark"] .museum-timeline-axis i {
  border-color: #1d171a;
}

:root[data-theme="dark"] .museum-timeline-card,
:root[data-theme="dark"] .museum-person-card,
:root[data-theme="dark"] .museum-artifact-card {
  border-color: rgba(254, 238, 225, 0.08);
  background: rgba(239, 86, 84, 0.055);
}

:root[data-theme="dark"] .museum-metric {
  background: linear-gradient(145deg, rgba(239, 86, 84, 0.1), rgba(255, 255, 255, 0.025));
}

:root[data-theme="dark"] .museum-table-scroll th {
  background: rgba(239, 86, 84, 0.09);
}

:root[data-theme="dark"] .museum-person-role,
:root[data-theme="dark"] .museum-timeline-year,
:root[data-theme="dark"] .museum-metric strong {
  color: #ffaaa7;
}

@media (max-width: 900px) {
  .museum-people,
  .museum-artifacts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 768px) {
  .museum-page {
    gap: 13px;
    padding: 3px 0 12px;
  }

  .museum-hero {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 14px;
    padding: 21px 18px 18px;
    border-radius: 24px;
  }

  #app .museum-hero h1 {
    font-size: 30px;
  }

  .museum-intro {
    font-size: 11px;
  }

  .museum-hero-mark {
    width: 48px;
    height: 48px;
    border-radius: 15px;
  }

  .museum-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .museum-stat strong {
    font-size: 17px;
  }

  .museum-hall-switch {
    gap: 6px;
  }

  .museum-hall-button {
    padding: 9px;
  }

  .museum-hall-icon {
    width: 34px;
    height: 34px;
  }

  .museum-topic-nav {
    margin-inline: -1px;
  }

  .museum-topic-button {
    flex: 0 0 auto;
    padding-inline: 11px;
  }

  .museum-content {
    padding: 17px 14px;
    border-radius: 21px;
  }

  .museum-section-head {
    margin-bottom: 16px;
  }

  #app .museum-section-head h2 {
    font-size: 23px;
  }

  .museum-timeline-item {
    grid-template-columns: 1fr;
    gap: 0;
    padding-bottom: 9px;
  }

  .museum-timeline-year {
    padding: 0 0 4px 19px;
    text-align: left;
  }

  .museum-timeline-axis {
    position: absolute;
    visibility: hidden;
  }

  .museum-timeline-card {
    margin: 0;
    border-left: 3px solid rgba(239, 86, 84, 0.42);
  }

  .museum-metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .museum-people,
  .museum-artifacts {
    grid-template-columns: 1fr;
  }
}
</style>
