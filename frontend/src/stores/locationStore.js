import { ref, computed } from 'vue'
import { usePlaceSubmitStore } from './locationSubmitStore'
import {
  HERITAGE_LOCATIONS,
  SHANGHAI_RED_CROSS_ROUTE
} from '../data/heritageLocations'

// era: history = 1949年前的历史地点，modern = 1949年后的红十字地点
export const ERAS = {
  history: {
    key: 'history',
    label: '红十字历史地点',
    short: '历史地点',
    icon: 'historic',
    color: '#ef5654'
  },
  modern: {
    key: 'modern',
    label: '现代红十字地点',
    short: '现代地点',
    icon: 'city',
    color: '#81021f'
  }
}

const baseLocationsRef = ref(HERITAGE_LOCATIONS)

export const useLocationStore = () => {
  const { approvedLocations } = usePlaceSubmitStore()

  // 内置展陈地点 + 用户上传且审核通过的地点
  const locations = computed(() => [
    ...baseLocationsRef.value,
    ...approvedLocations.value
  ])

  const getLocationById = (id) => {
    return locations.value.find(location => location.id === Number(id))
  }

  const getLocationsByEra = (era) => {
    if (!era || era === 'all') return locations.value
    return locations.value.filter(location => location.era === era)
  }

  const routeLocations = computed(() =>
    SHANGHAI_RED_CROSS_ROUTE.stopIds
      .map(id => locations.value.find(location => location.id === id))
      .filter(Boolean)
  )

  const historyCount = computed(
    () => locations.value.filter(location => location.era === 'history').length
  )
  const modernCount = computed(
    () => locations.value.filter(location => location.era === 'modern').length
  )

  return {
    locations,
    routeLocations,
    routeMeta: SHANGHAI_RED_CROSS_ROUTE,
    getLocationById,
    getLocationsByEra,
    historyCount,
    modernCount
  }
}
