<template>
  <div
    v-if="isExpanded"
    class="hospital-map__backdrop"
    aria-hidden="true"
    @click="closeExpandedMap"
  ></div>

  <section
    ref="rootRef"
    class="hospital-map"
    :class="{ 'hospital-map--expanded': isExpanded }"
    aria-label="Peta cakupan faskes"
  >
    <div class="hospital-map__left-panels" :class="{ 'hospital-map__left-panels--obscured': showSearch || showLayers || showFilter }">
    <div class="hospital-map__legend">
      <button
        type="button"
        class="hospital-map__legend-toggle"
        :aria-expanded="legendOpen"
        aria-controls="hospital-map-legend-items"
        @click="legendOpen = !legendOpen"
      >
        <strong>{{ mode === 'sales' ? 'Usia Pembelian' : 'Urgensi Kunjungan' }}</strong>
        <SolarIcon :name="legendOpen ? 'alt-arrow-up' : 'alt-arrow-down'" :size="14" color="currentColor" secondary-color="currentColor" />
      </button>
      <div v-if="legendOpen" id="hospital-map-legend-items" class="hospital-map__legend-items">
        <span v-for="status in activeOptions" :key="status.id">
          <i class="urgency-dot" :style="{ backgroundColor: status.color }"></i>
          <span class="urgency-label">{{ status.label }}</span>
          <b class="urgency-count" :title="`${urgencyCounts[status.id]} faskes`">
            {{ urgencyCounts[status.id] }}
          </b>
        </span>
      </div>
    </div>

    <aside class="hospital-map__insights" aria-label="Ringkasan wilayah peta">
      <button
        type="button"
        class="hospital-map__insights-toggle"
        :aria-expanded="insightsOpen"
        aria-controls="hospital-map-insights-content"
        @click="insightsOpen = !insightsOpen"
      >
        <strong>Ringkasan Wilayah</strong>
        <SolarIcon :name="insightsOpen ? 'alt-arrow-up' : 'alt-arrow-down'" :size="14" color="currentColor" secondary-color="currentColor" />
      </button>
      <div v-if="insightsOpen" id="hospital-map-insights-content" class="hospital-map__insights-content">
        <label>
          Provinsi
          <select v-model="insightProvince">
            <option value="">Semua provinsi</option>
            <option v-for="province in insightProvinces" :key="province" :value="province">{{ province }}</option>
          </select>
        </label>
        <label>
          Kota
          <select v-model="insightCity">
            <option value="">Semua kota</option>
            <option v-for="city in insightCities" :key="city" :value="city">{{ city }}</option>
          </select>
        </label>
        <div class="hospital-map__insight-metric">
          <span>Area coverage</span>
          <strong>{{ insightPoints.length ? `${insightCoverage}%` : 'Belum ada data' }}</strong>
          <small v-if="insightPoints.length">{{ insightVisited }} dari {{ insightPoints.length }} faskes pernah dikunjungi</small>
          <small v-else>Faskes di wilayah ini belum tersedia.</small>
        </div>
        <div class="hospital-map__insight-metric">
          <span>Average sales cycle</span>
          <strong>Belum ada data</strong>
          <small>Riwayat penjualan belum tersedia.</small>
        </div>
      </div>
    </aside>
    </div>

    <div class="hospital-map__top-actions">
      <button
        type="button"
        class="map-action map-action--square"
        aria-label="Cari faskes atau wilayah"
        title="Cari faskes atau wilayah"
        :aria-expanded="showSearch"
        @click="toggleSearch"
      >
        <SolarIcon
          name="magnifier"
          :size="20"
          color="var(--app-primary-dark, #0e7490)"
          secondary-color="var(--app-primary, #18a6e4)"
          :secondary-opacity="0.75"
        />
      </button>
      <button
        type="button"
        class="map-action map-action--wide"
        :aria-expanded="showLayers"
        aria-controls="hospital-map-layers"
        @click="toggleLayerMenu"
      >
        <SolarIcon
          v-if="activeLayer.id === 'standard'"
          name="map"
          :size="19"
          color="var(--app-primary, #18a6e4)"
          secondary-color="var(--app-primary, #18a6e4)"
          :secondary-opacity="1"
        />
        <MhjIcon
          v-else-if="activeLayer.id === 'satellite'"
          name="map_satellite_bold"
          :size="20"
          class="map-layer-symbol map-layer-symbol--satellite"
          color="var(--app-primary, #18a6e4)"
          secondary-color="var(--app-primary, #18a6e4)"
          single-color
        />
        <SolarIcon
          v-else
          name="earth"
          class="map-layer-symbol"
          :size="20"
          color="var(--app-primary, #18a6e4)"
          secondary-color="var(--app-primary, #18a6e4)"
          :secondary-opacity="1"
        />
        <span>{{ activeLayer.label }}</span>
        <SolarIcon
          :name="showLayers ? 'alt-arrow-up' : 'alt-arrow-down'"
          :size="15"
          color="currentColor"
          secondary-color="var(--app-primary, #18a6e4)"
        />
      </button>
      <button
        type="button"
        class="map-action map-action--square"
        aria-label="Filter peta faskes"
        title="Filter peta"
        @click="openFilter"
      >
        <SolarIcon
          name="filter"
          :size="22"
          color="var(--app-primary, #18a6e4)"
          secondary-color="var(--app-primary, #18a6e4)"
          :secondary-opacity="1"
        />
        <b v-if="activeFilterCount">{{ activeFilterCount }}</b>
      </button>
    </div>

    <form v-if="showSearch" class="hospital-map__search" role="search" @submit.prevent="applySearch">
      <SolarIcon
        name="magnifier"
        :size="18"
        color="var(--app-primary-dark, #0e7490)"
        secondary-color="var(--app-primary, #18a6e4)"
        :secondary-opacity="0.75"
      />
      <input
        v-model.trim="searchQuery"
        type="search"
        placeholder="Cari nama faskes, kota, atau provinsi..."
        aria-label="Cari nama faskes, kota, atau provinsi"
      />
      <span>{{ filteredPoints.length }} faskes</span>
      <button type="button" aria-label="Tutup pencarian" @click="closeSearch">
        <SolarIcon name="close" :size="18" color="currentColor" secondary-color="currentColor" />
      </button>
    </form>

    <div
      v-if="showLayers"
      id="hospital-map-layers"
      class="hospital-map__layer-menu"
      role="radiogroup"
      aria-label="Pilihan tampilan peta"
    >
      <small>Pilihan Layer Peta</small>
      <button
        v-for="layer in layerOptions"
        :key="layer.id"
        type="button"
        role="radio"
        :aria-checked="selectedLayer === layer.id"
        :class="{ active: selectedLayer === layer.id }"
        @click="selectLayer(layer.id)"
      >
        <SolarIcon
          v-if="layer.id === 'standard'"
          :name="layer.icon"
          :size="23"
          color="currentColor"
          secondary-color="currentColor"
          :secondary-opacity="1"
        />
        <MhjIcon
          v-else-if="layer.id === 'satellite'"
          name="map_satellite_bold"
          :size="23"
          class="map-layer-symbol map-layer-symbol--satellite"
          color="currentColor"
          secondary-color="currentColor"
          single-color
        />
        <SolarIcon
          v-else
          name="earth"
          class="map-layer-symbol"
          :size="23"
          color="currentColor"
          secondary-color="currentColor"
          :secondary-opacity="1"
        />
        <span>
          <strong>{{ layer.label }}</strong>
          <small>{{ layer.description }}</small>
        </span>
        <SolarIcon
          v-if="selectedLayer === layer.id"
          name="check-circle"
          :size="19"
          color="var(--app-primary, #18a6e4)"
          secondary-color="var(--app-primary, #18a6e4)"
        />
      </button>
    </div>

    <div v-if="mapLoading && !hospitalPoints.length" class="hospital-map__state" role="status">
      <span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
      Memuat data dan koordinat faskes...
    </div>
    <div v-else-if="!hospitalPoints.length" class="hospital-map__state">
      Belum ada faskes dengan koordinat yang dapat ditampilkan.
    </div>

    <GoogleMapView
      ref="mapViewRef"
      :center="{ lat: initialCenter[0], lng: initialCenter[1] }"
      :zoom="initialZoom"
      :map-type-id="googleMapTypeId"
      :zoom-control="false"
      :markers="markerPoints"
      cluster
      :user-location="userLocation"
      @marker-click="handleMarkerClick"
      @ready="handleMapReady"
    />

    <div class="hospital-map__controls" aria-label="Kontrol peta">
      <button
        type="button"
        class="location-control"
        :class="{ locating }"
        :disabled="locating"
        :aria-label="locationControlLabel"
        @click="locateUser"
      >
        <MhjIcon
          name="action_location"
          :size="22"
          color="var(--app-primary-dark, #0e7490)"
          secondary-color="var(--app-primary, #18a6e4)"
        />
        <i v-if="userLocation"></i>
        <span class="map-control-tooltip" role="tooltip">{{ locationControlLabel }}</span>
      </button>
      <button
        type="button"
        class="map-expand-control"
        :aria-label="isExpanded ? 'Perkecil peta' : 'Perbesar peta'"
        :title="isExpanded ? 'Perkecil peta' : 'Perbesar peta'"
        @click="toggleExpandedMap"
      >
        <svg v-if="isExpanded" class="map-expand-icon" aria-hidden="true" viewBox="0 0 24 24">
          <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
        </svg>
        <svg v-else class="map-expand-icon" aria-hidden="true" viewBox="0 0 24 24">
          <path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" />
        </svg>
      </button>
      <button type="button" aria-label="Tampilkan semua faskes" title="Tampilkan semua faskes" @click="fitHospitals">
        <SolarIcon
          name="map"
          :size="21"
          color="var(--app-primary-dark, #0e7490)"
          secondary-color="var(--app-primary, #18a6e4)"
        />
      </button>
      <button type="button" class="primary" aria-label="Perbesar zoom" title="Perbesar zoom" @click="zoomIn">
        <svg class="map-zoom-icon" aria-hidden="true" viewBox="0 0 24 24">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>
      <button type="button" class="primary" aria-label="Perkecil zoom" title="Perkecil zoom" @click="zoomOut">
        <svg class="map-zoom-icon" aria-hidden="true" viewBox="0 0 24 24">
          <path d="M5 12h14" />
        </svg>
      </button>
    </div>

    <div v-if="mapMessage" class="hospital-map__message" role="status">{{ mapMessage }}</div>

    <aside v-if="showFilter" class="hospital-map__filter" aria-label="Filter peta faskes">
      <header>
        <div>
          <small>FILTER PETA</small>
          <strong>Peta Cakupan Faskes</strong>
        </div>
        <button type="button" class="filter-reset" @click="resetFilters">Reset</button>
        <button type="button" class="filter-close" aria-label="Tutup filter" @click="closeFilter">
          <SolarIcon name="close" :size="20" color="currentColor" secondary-color="currentColor" />
        </button>
      </header>

      <div class="filter-body">
        <fieldset v-for="group in serverGroupsBeforeUrgency" :key="group.key">
          <legend>{{ group.label }}</legend>
          <MultiSelectInput
            v-model="draftServerFilters[group.key]"
            :options="serverFilterOptions[group.key]"
            placeholder="Semua"
            checkbox-options
          />
        </fieldset>

        <fieldset>
          <legend>{{ mode === 'sales' ? 'Usia Pembelian' : 'Urgensi Kunjungan' }}</legend>
          <MultiSelectInput v-model="draftUrgencyFilter" :options="urgencySelectOptions" placeholder="Semua" checkbox-options />
        </fieldset>

        <fieldset v-for="group in serverGroupsAfterUrgency" :key="group.key">
          <legend>{{ group.label }}</legend>
          <MultiSelectInput
            v-model="draftServerFilters[group.key]"
            :options="serverFilterOptions[group.key]"
            placeholder="Semua"
            checkbox-options
          />
        </fieldset>

        <fieldset>
          <legend>Divisi</legend>
          <MultiSelectInput v-model="draftDivisionFilter" :options="divisionSelectOptions" placeholder="Semua" checkbox-options />
          <small v-if="divisionLoading">Memuat divisi...</small>
          <small v-else-if="divisionError">{{ divisionError }}</small>
        </fieldset>

        <fieldset v-if="teamUsers.length || teamLoading || teamError">
          <legend>Nama User Tim</legend>
          <MultiSelectInput v-model="draftUserFilter" :options="teamSelectOptions" placeholder="Semua anggota tim" checkbox-options />
          <small v-if="teamLoading">Memuat anggota tim...</small>
          <small v-else-if="teamError">{{ teamError }}</small>
        </fieldset>
        <small v-if="serverFilterLoading">Memuat pilihan filter...</small>
        <small v-else-if="serverFilterError">{{ serverFilterError }}</small>
      </div>

      <footer>
        <button type="button" :disabled="mapLoading" @click="applyFilters">{{ mapLoading ? 'Memuat faskes...' : 'Terapkan Filter' }}</button>
      </footer>
    </aside>

    <aside v-if="selectedPoint && !showFilter" class="hospital-map__detail">
      <button type="button" class="detail-close" aria-label="Tutup detail" @click="clearSelection">
        <SolarIcon name="close" :size="18" color="currentColor" secondary-color="currentColor" />
      </button>
      <div class="detail-heading">
        <span>
          <MhjIcon
            name="coverage_point_on_map"
            :size="28"
            color="var(--app-primary-dark, #0e7490)"
            secondary-color="var(--app-primary, #18a6e4)"
          />
        </span>
        <div>
          <strong>{{ selectedHospital?.name || selectedPoint.name }}</strong>
          <small>
            {{ selectedHospital?.city || selectedPoint.city || selectedHospital?.province || selectedPoint.province || 'Wilayah belum tersedia' }}
          </small>
        </div>
      </div>
      <div class="detail-badges">
        <span v-if="selectedHospital?.financeStatus" class="grade">{{ selectedHospital.financeStatus }}</span>
        <div class="detail-badges__status">
          <span :class="`urgency urgency--${getStatus(selectedPoint).id}`">
            <i class="urgency-dot" :style="{ backgroundColor: getStatus(selectedPoint).color }"></i>
            {{ getStatus(selectedPoint).label }}
          </span>
          <span class="distance" role="status">
            <template v-if="distanceToSelected">Jarak: {{ distanceToSelected }}</template>
            <template v-else-if="distanceLoading">Jarak: mencari lokasi...</template>
            <template v-else>Jarak: <button type="button" @click="requestDistanceLocation">Coba lagi</button></template>
          </span>
        </div>
      </div>
      <div class="detail-location">
        <MhjIcon
          name="action_location"
          :size="17"
          color="currentColor"
          secondary-color="var(--app-primary, #18a6e4)"
        />
        <span>{{ selectedHospital?.address || selectedHospital?.mapAddress || selectedCoordinates }}</span>
      </div>
      <div v-if="selectedDetailLoading && !selectedHospital" class="detail-location" role="status">
        <span>Memuat detail faskes...</span>
      </div>
      <div class="detail-metrics">
        <span><strong>{{ selectedHospital?.totalInstalledEquipment ?? 0 }}</strong><small>Total Alat</small></span>
        <span>
          <strong>{{ selectedHospital?.totalProjects ?? Number(selectedPoint.active_projects_count ?? 0) }}</strong>
          <small>Total Proyek</small>
        </span>
        <span><strong>{{ selectedHospital?.totalContacts ?? 0 }}</strong><small>Kontak</small></span>
      </div>
      <div class="detail-actions">
        <button type="button" class="detail-button" @click="openHospitalDetail">Lihat Detail</button>
        <button type="button" class="detail-route" aria-label="Buka rute kunjungan" @click="openRoute">
          <MhjIcon
            name="action_route"
            :size="20"
            color="currentColor"
            secondary-color="var(--app-primary, #18a6e4)"
          />
          <span>Buka Rute</span>
        </button>
      </div>
    </aside>

    <span v-if="missingCoordinateCount" class="hospital-map__coordinate-note">
      {{ missingCoordinateCount }} faskes belum memiliki koordinat
    </span>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import GoogleMapView from '@/components/GoogleMapView.vue'
import MultiSelectInput from '@/components/ui/MultiSelectInput.vue'
import type { GoogleMapMarker } from '@/components/GoogleMapView.vue'

import { api } from '@/api'
import { fetchHospitalMap, type HospitalMapFilters, type HospitalMapPoint } from '@/services/analyticsService'
import { masterDataService } from '@/services/masterDataService'
import { useHospitalStore } from '@/store/hospital'
import type { Hospital } from '@/types/hospital'
import type { HierarchyUser } from '@/types/user'

type MapLayer = 'standard' | 'satellite' | 'hybrid'
type UrgencyId = 'fresh' | 'attention' | 'overdue' | 'unvisited'

interface UrgencyOption {
  id: UrgencyId
  label: string
  color: string
}

const props = defineProps<{
  initialCenter: [number, number]
  initialZoom: number
  mode: 'visit' | 'sales'
}>()

const router = useRouter()
const hospitalStore = useHospitalStore()
const { items: storeHospitals } = storeToRefs(hospitalStore)

/**
 * Daftar titik faskes untuk peta diambil dari `/dashboard/hospital-map`
 * (`DashboardController@hospitalMap`). Response-nya sudah membawa koordinat
 * (lat/lng) sehingga marker dapat digambar dalam satu kali request, tanpa
 * menghidrasi koordinat per-id lewat `/company/fetchcompanybyid`.
 */
const mapPoints = ref<HospitalMapPoint[]>([])

const mapViewRef = ref<InstanceType<typeof GoogleMapView> | null>(null)
const mapLoading = ref(false)
const isExpanded = ref(false)
const legendOpen = ref(true)
const insightsOpen = ref(true)
const insightProvince = ref('')
const insightCity = ref('')
const showLayers = ref(false)
const showFilter = ref(false)
const showSearch = ref(false)
const searchQuery = ref('')
const selectedLayer = ref<MapLayer>('standard')
const selectedPoint = ref<HospitalMapPoint | null>(null)
const selectedHospital = ref<Hospital | null>(null)
const selectedDetailLoading = ref(false)
const userLocation = ref<{ lat: number; lng: number } | null>(null)
const autoLocationFocused = ref(false)
const locating = ref(false)
const distanceLoading = ref(false)
const mapMessage = ref('')
const urgencyFilter = ref<string[]>([])
const divisionFilter = ref<string[]>([])
const userFilter = ref<string[]>([])
const draftUrgencyFilter = ref<string[]>([])
const draftDivisionFilter = ref<string[]>([])
const draftUserFilter = ref<string[]>([])

/**
 * Filter yang disaring di server (/dashboard/hospital-map), SAMA dengan filter
 * daftar Faskes dan peta di APK. Opsi dari GET /dashboard/hospital-map/filters.
 * Urgensi, Divisi & User Tim tetap disaring di FE (warna dihitung per divisi).
 */
type ServerFilterKey = keyof HospitalMapFilters
const serverFilterGroups: { key: ServerFilterKey; label: string; optionKey: string }[] = [
  { key: 'status_peluang', label: 'Status Peluang', optionKey: 'status_peluang' },
  { key: 'installed_base', label: 'Status Kepemilikan Alat', optionKey: 'installed_base' },
  { key: 'tipe_marketing', label: 'Tipe Marketing', optionKey: 'tipe_marketing' },
  { key: 'jenis_rs', label: 'Jenis Faskes', optionKey: 'jenis_rs' },
  { key: 'tipe_rs', label: 'Tipe Rumah Sakit', optionKey: 'tipe_rs' },
  { key: 'penyelenggara', label: 'Penyelenggara', optionKey: 'penyelenggara' },
  { key: 'kode_cabang', label: 'Cabang', optionKey: 'cabang' },
  { key: 'provinsi', label: 'Provinsi', optionKey: 'provinsi' },
  { key: 'kota', label: 'Kota / Kabupaten', optionKey: 'kota' },
]
// Urutan panel = urutan filter Faskes (web & APK): Status Peluang, Kepemilikan
// Alat, lalu Urgensi, lalu sisa grup server; Divisi & User Tim di akhir.
const serverGroupsBeforeUrgency = serverFilterGroups.slice(0, 2)
const serverGroupsAfterUrgency = serverFilterGroups.slice(2)
function emptyServerFilters(): HospitalMapFilters {
  return {
    kode_cabang: [], provinsi: [], kota: [], jenis_rs: [], tipe_rs: [],
    tipe_marketing: [], penyelenggara: [], installed_base: [], status_peluang: [],
  }
}
function cloneServerFilters(filters: HospitalMapFilters): HospitalMapFilters {
  const copy = emptyServerFilters()
  serverFilterGroups.forEach(({ key }) => { copy[key] = [...filters[key]] })
  return copy
}
function serverFiltersKey(filters: HospitalMapFilters): string {
  return serverFilterGroups.map(({ key }) => [...filters[key]].sort().join(',')).join('|')
}
const serverFilters = ref<HospitalMapFilters>(emptyServerFilters())
const draftServerFilters = ref<HospitalMapFilters>(emptyServerFilters())
const serverFilterOptions = ref<Record<ServerFilterKey, { value: string; label: string }[]>>(
  Object.fromEntries(serverFilterGroups.map(({ key }) => [key, []])) as unknown as Record<ServerFilterKey, { value: string; label: string }[]>,
)
const serverFilterLoading = ref(false)
const serverFilterError = ref('')
let filterOptionsSequence = 0
const teamUsers = ref<HierarchyUser[]>([])
const teamLoading = ref(false)
const teamError = ref('')
const divisionOptions = ref<{ code: string; name: string; label: string }[]>([])
const divisionLoading = ref(false)
const divisionError = ref('')
let loadSequence = 0
let messageTimer: number | undefined
const detailHydrationAttempted = new Set<number>()

const urgencyOptions: UrgencyOption[] = [
  { id: 'fresh', label: '< 30 Hari', color: '#14b88a' },
  { id: 'attention', label: '30 - 90 Hari', color: '#f59e0b' },
  { id: 'overdue', label: '> 90 Hari', color: '#ef4444' },
  { id: 'unvisited', label: 'Belum pernah dikunjungi', color: '#111827' },
]
const salesOptions: UrgencyOption[] = [
  { id: 'fresh', label: '< 1 Tahun', color: '#14b88a' },
  { id: 'attention', label: '1 - 2 Tahun', color: '#f59e0b' },
  { id: 'overdue', label: '> 2 Tahun', color: '#ef4444' },
  { id: 'unvisited', label: 'Belum pernah beli', color: '#111827' },
]
const activeOptions = computed(() => props.mode === 'sales' ? salesOptions : urgencyOptions)
const urgencySelectOptions = computed(() => activeOptions.value.map(({ id, label }) => ({ value: id, label })))
const divisionSelectOptions = computed(() => divisionOptions.value.map(({ code, label }) => ({ value: code, label })))
const teamSelectOptions = computed(() => teamUsers.value.map(({ id, name }) => ({ value: String(id), label: name })))

const layerOptions: Array<{ id: MapLayer; label: string; description: string; icon: string }> = [
  { id: 'standard', label: 'Standar', description: 'Peta jalan & kota', icon: 'map' },
  { id: 'satellite', label: 'Citra Satelit', description: 'Foto udara resolusi tinggi', icon: 'satellite' },
  { id: 'hybrid', label: 'Satelit Hybrid', description: 'Satelit + label jalan', icon: 'global' },
]

const activeLayer = computed(() => layerOptions.find((layer) => layer.id === selectedLayer.value) ?? layerOptions[0]!)

const googleMapTypeId = computed<'roadmap' | 'satellite' | 'hybrid'>(() =>
  selectedLayer.value === 'standard' ? 'roadmap' : selectedLayer.value,
)

function toCoordinate(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function pointCoordinate(point: HospitalMapPoint): { lat: number; lng: number } | null {
  const lat = toCoordinate(point.lat ?? point.latitude)
  const lng = toCoordinate(point.lng ?? point.longitude)
  if (lat === null || lng === null) return null
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null
  return { lat, lng }
}

function pointIdNumber(point: HospitalMapPoint): number {
  return Number(point.id)
}

/** Merge data detail (bila sudah dihidrasi dari toko) ke titik peta. */
function hospitalForPoint(point: HospitalMapPoint): Hospital | null {
  const id = pointIdNumber(point)
  if (!Number.isFinite(id)) return null
  return storeHospitals.value.find((hospital) => hospital.id === id) ?? null
}

function pointLastVisit(point: HospitalMapPoint | null): string {
  if (!point) return ''
  return point.last_visit_at
    || point.lastVisitAt
    || point.last_visit
    || point.last_visited_at
    || point.latest_visit_at
    || ''
}

function divisionDate(dates: Record<string, string> | undefined): string {
  if (!dates) return ''
  const keys = divisionOptions.value.filter((item) => divisionFilter.value.includes(item.code))
    .flatMap((item) => [item.code, item.name, item.label].map((key) => key.toLocaleLowerCase('id-ID')))
  return Object.entries(dates).reduce((latest, [key, date]) =>
    keys.includes(key.trim().toLocaleLowerCase('id-ID')) && date > latest ? date : latest, '')
}

function getUrgency(point: HospitalMapPoint | null): UrgencyOption {
  const lastVisitAt = !divisionFilter.value.length
    ? pointLastVisit(point)
    : divisionDate(point?.division_visits)
  if (!lastVisitAt) return urgencyOptions[3]!
  const parsedDate = new Date(lastVisitAt.replace(' ', 'T'))
  if (Number.isNaN(parsedDate.getTime())) return urgencyOptions[3]!
  const elapsedDays = Math.floor((Date.now() - parsedDate.getTime()) / 86_400_000)
  if (elapsedDays < 30) return urgencyOptions[0]!
  if (elapsedDays <= 90) return urgencyOptions[1]!
  return urgencyOptions[2]!
}

function getStatus(point: HospitalMapPoint | null): UrgencyOption {
  if (props.mode === 'visit') return getUrgency(point)
  const raw = !divisionFilter.value.length ? point?.last_purchase_at : divisionDate(point?.division_sales)
  if (!raw) return salesOptions[3]!
  const date = new Date(raw.replace(' ', 'T'))
  if (Number.isNaN(date.getTime())) return salesOptions[3]!
  const now = new Date()
  const oneYearAgo = new Date(now)
  const twoYearsAgo = new Date(now)
  oneYearAgo.setFullYear(now.getFullYear() - 1)
  twoYearsAgo.setFullYear(now.getFullYear() - 2)
  if (date > oneYearAgo) return salesOptions[0]!
  if (date >= twoYearsAgo) return salesOptions[1]!
  return salesOptions[2]!
}

const hospitalPoints = computed(() => mapPoints.value
  .map((point) => {
    const coord = pointCoordinate(point)
    if (!coord) return null
    const hospital = hospitalForPoint(point)
    return {
      point,
      hospital,
      lat: coord.lat,
      lng: coord.lng,
      urgency: getStatus(point),
    }
  })
  .filter((entry): entry is {
    point: HospitalMapPoint
    hospital: Hospital | null
    lat: number
    lng: number
    urgency: UrgencyOption
  } => entry !== null))

const insightProvinces = computed(() => [...new Set(mapPoints.value
  .map((point) => point.province?.trim() || '')
  .filter(Boolean))].sort((a, b) => a.localeCompare(b, 'id-ID')))
const insightCities = computed(() => [...new Set(mapPoints.value
  .filter((point) => !insightProvince.value || point.province?.trim() === insightProvince.value)
  .map((point) => point.city?.trim() || '')
  .filter(Boolean))].sort((a, b) => a.localeCompare(b, 'id-ID')))
const insightPoints = computed(() => mapPoints.value.filter((point) =>
  (!insightProvince.value || point.province?.trim() === insightProvince.value)
  && (!insightCity.value || point.city?.trim() === insightCity.value)))
const insightVisited = computed(() => insightPoints.value.filter((point) => {
  const visit = pointLastVisit(point)
  return visit && !Number.isNaN(new Date(visit.replace(' ', 'T')).getTime())
}).length)
const insightCoverage = computed(() => insightPoints.value.length
  ? Math.round(insightVisited.value / insightPoints.value.length * 100)
  : 0)
watch(insightProvince, () => { insightCity.value = '' })

const filteredPoints = computed(() => hospitalPoints.value.filter((entry) => {
  const { point, hospital } = entry
  const query = searchQuery.value.toLocaleLowerCase('id-ID')
  if (query) {
    const haystack = [
      point.name,
      point.city ?? '',
      point.province ?? '',
      hospital?.address ?? '',
    ]
    if (!haystack.some((value) => value.toLocaleLowerCase('id-ID').includes(query))) return false
  }
  if (urgencyFilter.value.length && !urgencyFilter.value.includes(entry.urgency.id)) return false
  return true
}))

const markerPoints = computed<GoogleMapMarker[]>(() => filteredPoints.value.map((entry) => ({
  lat: entry.lat,
  lng: entry.lng,
  title: entry.point.name,
  color: entry.urgency.color,
  glyphText: '+',
})))

const missingCoordinateCount = computed(() =>
  mapPoints.value.filter((point) => !pointCoordinate(point)).length,
)
const urgencyCounts = computed(() => {
  const counts: Record<UrgencyId, number> = { fresh: 0, attention: 0, overdue: 0, unvisited: 0 }
  hospitalPoints.value.forEach((entry) => { counts[entry.urgency.id] += 1 })
  return counts
})
const activeFilterCount = computed(() => [
  urgencyFilter.value.length > 0,
  divisionFilter.value.length > 0,
  userFilter.value.length > 0,
  ...serverFilterGroups.map(({ key }) => serverFilters.value[key].length > 0),
].filter(Boolean).length)
const selectedCoordinates = computed(() => {
  const point = selectedPoint.value
  if (!point) return 'Koordinat belum tersedia'
  const coord = pointCoordinate(point)
  if (!coord) return 'Koordinat belum tersedia'
  return `${coord.lat.toFixed(5)}, ${coord.lng.toFixed(5)}`
})
const distanceToSelected = computed(() => {
  const destination = selectedPoint.value ? pointCoordinate(selectedPoint.value) : null
  const origin = userLocation.value
  if (!destination || !origin) return ''
  const radians = Math.PI / 180
  const latDifference = (destination.lat - origin.lat) * radians
  const lngDifference = (destination.lng - origin.lng) * radians
  const a = Math.sin(latDifference / 2) ** 2
    + Math.cos(origin.lat * radians) * Math.cos(destination.lat * radians) * Math.sin(lngDifference / 2) ** 2
  const kilometers = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return kilometers < 1
    ? `${Math.round(kilometers * 1000)} m`
    : `${kilometers.toLocaleString('id-ID', { maximumFractionDigits: 1 })} km`
})
const locationControlLabel = computed(() => {
  if (locating.value) return 'Mencari lokasi...'
  return userLocation.value ? 'Kembali ke lokasi saya' : 'Tampilkan lokasi saya'
})

function refreshMapSize(): void {
  void nextTick(() => window.requestAnimationFrame(() => mapViewRef.value?.refreshSize()))
}

function handleMapReady(): void {
  if (autoLocationFocused.value && userLocation.value) {
    mapViewRef.value?.panTo(userLocation.value, 16)
  } else if (hospitalPoints.value.length) fitHospitals()
}

function fitHospitals(): void {
  const points = filteredPoints.value
  if (!points.length) return
  mapViewRef.value?.fitToPoints(points.map((point) => ({ lat: point.lat, lng: point.lng })), { padding: 48, maxZoom: 12 })
}

function zoomIn(): void { mapViewRef.value?.zoomIn() }
function zoomOut(): void { mapViewRef.value?.zoomOut() }

function handleMarkerClick(index: number): void {
  const entry = filteredPoints.value[index]
  if (entry) selectPoint(entry.point)
}

function toggleExpandedMap(): void {
  isExpanded.value = !isExpanded.value
  showLayers.value = false
  refreshMapSize()
}

function closeExpandedMap(): void {
  isExpanded.value = false
  closeFilter()
  showLayers.value = false
  showSearch.value = false
  selectedPoint.value = null
  selectedHospital.value = null
  refreshMapSize()
}

function toggleLayerMenu(): void {
  showLayers.value = !showLayers.value
  closeFilter()
  showSearch.value = false
}

function selectLayer(layer: MapLayer): void {
  selectedLayer.value = layer
  showLayers.value = false
}

function openFilter(): void {
  if (!isExpanded.value) {
    isExpanded.value = true
    refreshMapSize()
  }
  showLayers.value = false
  showSearch.value = false
  selectedPoint.value = null
  selectedHospital.value = null
  draftUrgencyFilter.value = [...urgencyFilter.value]
  draftDivisionFilter.value = [...divisionFilter.value]
  draftUserFilter.value = [...userFilter.value]
  draftServerFilters.value = cloneServerFilters(serverFilters.value)
  showFilter.value = true
  void loadServerFilterOptions()
}

function closeFilter(): void {
  showFilter.value = false
}

function resetFilters(): void {
  draftUrgencyFilter.value = []
  draftDivisionFilter.value = []
  draftUserFilter.value = []
  draftServerFilters.value = emptyServerFilters()
}

async function applyFilters(): Promise<void> {
  const usersChanged = userFilter.value.join(',') !== draftUserFilter.value.join(',')
  const serverChanged = serverFiltersKey(serverFilters.value) !== serverFiltersKey(draftServerFilters.value)
  urgencyFilter.value = [...draftUrgencyFilter.value]
  divisionFilter.value = [...draftDivisionFilter.value]
  userFilter.value = [...draftUserFilter.value]
  serverFilters.value = cloneServerFilters(draftServerFilters.value)
  if (usersChanged || serverChanged) {
    mapPoints.value = []
    await loadHospitals()
  }
  closeFilter()
  selectedPoint.value = null
  selectedHospital.value = null
  void nextTick(fitHospitals)
}

async function selectPoint(point: HospitalMapPoint): Promise<void> {
  selectedPoint.value = point
  if (!userLocation.value) void requestDistanceLocation()
  showFilter.value = false
  showLayers.value = false
  showSearch.value = false
  if (!isExpanded.value) {
    isExpanded.value = true
    refreshMapSize()
  }

  // Detail panel butuh field tambahan (totalInstalledEquipment, dsb) yang
  // tidak dibawa oleh /dashboard/hospital-map. Hidrasi detail dilakukan sekali
  // per RS saat marker di-klik, bukan untuk seluruh daftar di awal.
  const id = pointIdNumber(point)
  if (!Number.isFinite(id)) {
    selectedHospital.value = null
    return
  }

  const existing = storeHospitals.value.find((hospital) => hospital.id === id)
  if (existing) {
    selectedHospital.value = existing
  } else {
    selectedHospital.value = null
  }

  if (detailHydrationAttempted.has(id) && existing) return
  detailHydrationAttempted.add(id)

  selectedDetailLoading.value = true
  try {
    const detail = await hospitalStore.fetchHospitalById(id)
    if (detail && selectedPoint.value && pointIdNumber(selectedPoint.value) === id) {
      selectedHospital.value = detail
    }
  } catch {
    // Marker tetap tampil; detail boleh gagal tanpa menggagalkan peta.
  } finally {
    selectedDetailLoading.value = false
  }
}

function openHospitalDetail(): void {
  const id = selectedHospital.value?.id ?? (selectedPoint.value ? pointIdNumber(selectedPoint.value) : null)
  if (id === null || !Number.isFinite(id)) return
  void router.push({ name: 'RumahSakit', query: { detail: String(id) } })
}

function clearSelection(): void {
  selectedPoint.value = null
  selectedHospital.value = null
}

function toggleSearch(): void {
  if (!isExpanded.value) {
    isExpanded.value = true
    refreshMapSize()
  }
  showSearch.value = !showSearch.value
  showLayers.value = false
  showFilter.value = false
  selectedPoint.value = null
  selectedHospital.value = null
}

function closeSearch(): void {
  showSearch.value = false
}

function applySearch(): void {
  void nextTick(fitHospitals)
}

function openRoute(): void {
  const point = selectedPoint.value
  const coord = point ? pointCoordinate(point) : null
  if (!coord) {
    showMapMessage('Koordinat faskes belum tersedia.')
    return
  }
  const destination = `${coord.lat},${coord.lng}`
  const routeUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`
  const routeWindow = window.open(routeUrl, '_blank', 'noopener,noreferrer')
  if (routeWindow) routeWindow.opener = null
}

function showMapMessage(message: string): void {
  mapMessage.value = message
  if (messageTimer) window.clearTimeout(messageTimer)
  messageTimer = window.setTimeout(() => { mapMessage.value = '' }, 3500)
}

function requestCurrentPosition(options: PositionOptions): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options)
  })
}

async function requestDistanceLocation(): Promise<void> {
  if (distanceLoading.value || userLocation.value || !navigator.geolocation || !window.isSecureContext) return
  distanceLoading.value = true
  try {
    const position = await requestCurrentPosition({ enableHighAccuracy: false, timeout: 15_000, maximumAge: 300_000 })
    userLocation.value = { lat: position.coords.latitude, lng: position.coords.longitude }
  } catch {
    // Panel tetap menyediakan tombol coba lagi bila izin lokasi ditolak atau timeout.
  } finally {
    distanceLoading.value = false
  }
}

async function locateAutomatically(): Promise<void> {
  if (!navigator.geolocation || !window.isSecureContext) return
  try {
    if (navigator.permissions?.query) {
      const permission = await navigator.permissions.query({ name: 'geolocation' })
      if (permission.state === 'denied') return
    }
    const position = await requestCurrentPosition({ enableHighAccuracy: false, timeout: 15_000, maximumAge: 300_000 })
    userLocation.value = { lat: position.coords.latitude, lng: position.coords.longitude }
    autoLocationFocused.value = true
    mapViewRef.value?.panTo(userLocation.value, 16)
  } catch {
    // Izin atau lokasi bisa berubah; tombol lokasi tetap dapat dicoba manual.
  }
}

function focusUserLocation(position: GeolocationPosition): void {
  const { latitude, longitude } = position.coords
  userLocation.value = { lat: latitude, lng: longitude }
  autoLocationFocused.value = true
  mapViewRef.value?.panTo(userLocation.value, 16)
  showMapMessage('Lokasi kamu berhasil ditemukan.')
}

function showLocationError(error: GeolocationPositionError): void {
  if (error.code === error.PERMISSION_DENIED) {
    showMapMessage('Izin lokasi diblokir. Buka Site settings lalu izinkan Location.')
  } else if (error.code === error.TIMEOUT) {
    showMapMessage('Lokasi belum ditemukan. Aktifkan Location Services Windows lalu coba lagi.')
  } else {
    showMapMessage('Lokasi tidak tersedia. Periksa Location Services pada perangkat.')
  }
}

async function locateUser(): Promise<void> {
  if (!navigator.geolocation) {
    showMapMessage('Browser ini tidak mendukung pencarian lokasi.')
    return
  }
  if (!window.isSecureContext) {
    showMapMessage('Akses lokasi memerlukan HTTPS atau localhost yang aman.')
    return
  }

  locating.value = true
  showLayers.value = false
  showFilter.value = false
  showSearch.value = false
  selectedHospital.value = null
  showMapMessage('Menunggu izin lokasi dari browser...')

  try {
    // Panggil geolocation langsung dari event klik agar prompt izin native
    // tetap dianggap sebagai tindakan pengguna oleh semua browser.
    const networkPosition = await requestCurrentPosition({
      enableHighAccuracy: false,
      timeout: 15_000,
      maximumAge: 300_000,
    })
    focusUserLocation(networkPosition)
  } catch (networkError) {
    const error = networkError as GeolocationPositionError
    if (error.code === error.PERMISSION_DENIED) {
      showLocationError(error)
      return
    }

    showMapMessage('Mencoba pencarian lokasi yang lebih akurat...')
    try {
      const precisePosition = await requestCurrentPosition({
        enableHighAccuracy: true,
        timeout: 12_000,
        maximumAge: 30_000,
      })
      focusUserLocation(precisePosition)
    } catch (preciseError) {
      showLocationError(preciseError as GeolocationPositionError)
    }
  } finally {
    locating.value = false
  }
}

/**
 * Marker peta sepenuhnya dibangun dari `/dashboard/hospital-map`. Response
 * tunggal itu sudah membawa koordinat + ringkasan tiap faskes, sehingga tidak
 * ada lagi N panggilan `/company/fetchcompanybyid` yang membanjiri network
 * saat halaman dashboard dibuka. Detail per-RS dihidrasi lazy pada
 * `selectPoint()` ketika marker-nya di-klik.
 */
async function loadHospitals(): Promise<void> {
  const sequence = ++loadSequence
  mapLoading.value = true
  try {
    const mode = props.mode
    const points = await fetchHospitalMap(mode, userFilter.value.map(Number), serverFilters.value)
    if (sequence !== loadSequence) return
    mapPoints.value = points
    await nextTick()
    if (!autoLocationFocused.value) fitHospitals()
  } catch (error) {
    console.error('Gagal memuat peta cakupan faskes.', error)
    showMapMessage('Data faskes gagal dimuat.')
  } finally {
    if (sequence === loadSequence) mapLoading.value = false
  }
}

/**
 * Opsi filter dari GET /dashboard/hospital-map/filters (dipakai juga APK). Berjenjang: provinsi mengikuti cabang, kota mengikuti provinsi.
 */
async function loadServerFilterOptions(): Promise<void> {
  const sequence = ++filterOptionsSequence
  const params: Record<string, string> = {}
  if (draftServerFilters.value.kode_cabang.length) params.cabang = draftServerFilters.value.kode_cabang.join(',')
  if (draftServerFilters.value.provinsi.length) params.provinsi = draftServerFilters.value.provinsi.join(',')
  const firstLoad = !serverFilterOptions.value.installed_base.length
  if (firstLoad) serverFilterLoading.value = true
  try {
    const response = await api.getbydata('dashboard/hospital-map/filters', params)
    if (sequence !== filterOptionsSequence) return
    const raw = response.data as Record<string, unknown>
    const payload = (raw && typeof raw.data === 'object' && raw.data !== null ? raw.data : raw) as Record<string, unknown>
    const next = { ...serverFilterOptions.value }
    serverFilterGroups.forEach(({ key, optionKey }) => {
      const items = Array.isArray(payload[optionKey]) ? payload[optionKey] as Record<string, unknown>[] : []
      const seen = new Set<string>()
      next[key] = items
        .map((item) => ({ value: String(item?.value ?? '').trim(), label: String(item?.label ?? item?.value ?? '').trim() }))
        // Sama dengan APK: buang 'all', kosong, dan value ganda.
        .filter((option) => option.value && option.label && option.value.toLowerCase() !== 'all' && !seen.has(option.value) && Boolean(seen.add(option.value)))
    })
    serverFilterOptions.value = next
    serverFilterError.value = ''
  } catch {
    if (sequence === filterOptionsSequence) serverFilterError.value = 'Pilihan filter gagal dimuat.'
  } finally {
    if (sequence === filterOptionsSequence) serverFilterLoading.value = false
  }
}

// Ganti cabang/provinsi di panel -> muat ulang daftar provinsi/kota.
watch(
  () => [draftServerFilters.value.kode_cabang.join(','), draftServerFilters.value.provinsi.join(',')],
  (next, prev) => {
    if (showFilter.value && next.join('|') !== prev.join('|')) void loadServerFilterOptions()
  },
)

async function loadDivisions(): Promise<void> {
  divisionLoading.value = true
  try {
    const divisions = await masterDataService.getDevisi()
    divisionOptions.value = divisions.map((item) => ({
      code: String(item.KodeDevisi ?? '').trim(),
      name: String(item.NamaDevisi ?? '').trim(),
      label: String(item.NamaAlias || item.NamaDevisi || item.KodeDevisi || '').trim(),
    }))
      // Sama dengan APK (getDivisions): buang kode '-' dan NamaDevisi "none".
      .filter((item) => item.code && item.code !== '-' && item.label && item.name.toLowerCase() !== 'none')
    divisionError.value = ''
  } catch {
    divisionError.value = 'Daftar divisi gagal dimuat.'
  } finally {
    divisionLoading.value = false
  }
}

/**
 * Daftar "Nama User Tim" = GET /project/ownercandidates, sumber yang SAMA
 * dengan peta APK (user login + staf sesuai hirarki jabatan & cabang; baris
 * tanpa nama sudah dibuang backend; urut level jabatan lalu nama).
 */
async function loadTeamUsers(): Promise<void> {
  teamLoading.value = true
  try {
    const response = await api.get('project/ownercandidates')
    const raw = response.data as unknown
    const rows = Array.isArray(raw)
      ? raw
      : (raw && typeof raw === 'object' && Array.isArray((raw as Record<string, unknown>).data)
          ? (raw as Record<string, unknown>).data as unknown[]
          : [])
    const seen = new Set<number>()
    teamUsers.value = rows.flatMap((item) => {
      if (!item || typeof item !== 'object') return []
      const r = item as Record<string, unknown>
      const id = Number(r.value ?? r.id)
      const name = String(r.label ?? r.name ?? '').trim()
      if (!Number.isInteger(id) || id <= 0 || !name || seen.has(id)) return []
      seen.add(id)
      return [{ id, name, nama_jabatan: (r.nama_jabatan as string | null | undefined) ?? null }]
    })
    teamError.value = ''
  } catch {
    teamError.value = 'Daftar anggota tim gagal dimuat.'
  } finally {
    teamLoading.value = false
  }
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && isExpanded.value) closeExpandedMap()
}

// Peta dimuat setelah dashboard selesai tampil (browser idle) DAN bagian peta
// terlihat di layar, agar login/dashboard tidak freeze oleh ribuan titik faskes.
const rootRef = ref<HTMLElement | null>(null)
let visibilityObserver: IntersectionObserver | null = null
let idleHandle: number | null = null
let deferredStarted = false

function startDeferredLoad(): void {
  if (deferredStarted) return
  deferredStarted = true
  visibilityObserver?.disconnect()
  visibilityObserver = null
  const run = () => {
    idleHandle = null
    void locateAutomatically()
    void loadDivisions()
    void loadTeamUsers()
    void loadHospitals()
  }
  if (typeof window.requestIdleCallback === 'function') {
    idleHandle = window.requestIdleCallback(run, { timeout: 1500 })
  } else {
    idleHandle = globalThis.setTimeout(run, 300) as unknown as number
  }
}

onMounted(() => {
  document.addEventListener('keydown', handleKeydown)
  if (window.matchMedia('(max-width: 640px)').matches) {
    legendOpen.value = false
    insightsOpen.value = false
  }
  mapLoading.value = true
  if (rootRef.value && 'IntersectionObserver' in window) {
    visibilityObserver = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) startDeferredLoad()
    }, { rootMargin: '200px' })
    visibilityObserver.observe(rootRef.value)
  } else {
    startDeferredLoad()
  }
})

watch(() => props.mode, () => {
  mapPoints.value = []
  urgencyFilter.value = []
  draftUrgencyFilter.value = []
  clearSelection()
  showFilter.value = false
  void loadHospitals()
})

onBeforeUnmount(() => {
  document.removeEventListener('keydown', handleKeydown)
  if (messageTimer) window.clearTimeout(messageTimer)
  visibilityObserver?.disconnect()
  if (idleHandle !== null) {
    if (typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idleHandle)
    globalThis.clearTimeout(idleHandle)
  }
})
</script>

<style scoped>
.hospital-map {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  height: 430px;
  border: 1px solid #e1e8ed;
  border-radius: 14px;
  background: #edf3f5;
}

.hospital-map--expanded {
  position: fixed;
  top: 50%;
  left: 50%;
  z-index: 1061;
  width: min(1120px, calc(100vw - 48px));
  height: min(680px, calc(100vh - 80px));
  transform: translate(-50%, -50%);
  box-shadow: 0 24px 70px rgba(15, 23, 42, 0.28);
}

.hospital-map__backdrop {
  position: fixed;
  inset: 0;
  z-index: 1060;
  background: rgba(15, 23, 42, 0.38);
  backdrop-filter: blur(2px);
}

.hospital-map :deep(.google-map-view) {
  width: 100%;
  height: 100%;
  font-family: inherit;
}

.hospital-map__legend,
.hospital-map__insights,
.hospital-map__layer-menu,
.hospital-map__filter,
.hospital-map__detail {
  color: #263442;
  background: rgba(255, 255, 255, 0.97);
  box-shadow: 0 8px 24px rgba(31, 41, 55, 0.16);
}

.hospital-map__left-panels {
  position: absolute;
  top: 12px;
  left: 12px;
  z-index: 500;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  width: min(244px, calc(100% - 24px));
  max-height: calc(100% - 24px);
}

.hospital-map__legend {
  display: grid;
  gap: 6px;
  flex: 0 0 auto;
  width: 100%;
  border-radius: 12px;
  padding: 11px 13px;
  font-size: 11px;
}

.hospital-map__legend-toggle { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; border: 0; padding: 0; color: #263442; background: transparent; text-align: left; cursor: pointer; }
.hospital-map__legend-toggle strong { font-size: 11.5px; }
.hospital-map__legend-toggle:focus-visible { outline: 2px solid var(--app-primary, #18a6e4); outline-offset: 3px; }
.hospital-map__legend-items { display: grid; gap: 6px; }
.hospital-map__legend-items > span { display: flex; align-items: center; gap: 7px; color: #52606d; }
.hospital-map__legend .urgency-label { flex: 1 1 auto; min-width: 0; }
.urgency-dot { display: inline-block; flex: 0 0 auto; width: 9px; height: 9px; border-radius: 50%; }
.urgency-count {
  display: inline-grid;
  place-items: center;
  min-width: 22px;
  height: 17px;
  flex: 0 0 auto;
  padding: 0 6px;
  border-radius: 9px;
  color: #334155;
  background: #eef2f6;
  font-size: 10px;
  font-weight: 700;
  font-style: normal;
  line-height: 1;
}

.hospital-map__insights {
  width: 100%;
  min-height: 0;
  overflow-y: auto;
  border-radius: 12px;
  padding: 11px 13px;
}
.hospital-map__insights-toggle { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; border: 0; padding: 0; color: #263442; background: transparent; text-align: left; cursor: pointer; }
.hospital-map__insights-toggle strong { font-size: 11.5px; }
.hospital-map__insights-toggle:focus-visible { outline: 2px solid var(--app-primary, #18a6e4); outline-offset: 3px; }
.hospital-map__insights-content { display: grid; gap: 9px; margin-top: 12px; }
.hospital-map__insights-content label { display: grid; gap: 4px; color: #52606d; font-size: 10px; font-weight: 600; }
.hospital-map__insights-content select { width: 100%; min-width: 0; border: 1px solid #dfe7ec; border-radius: 7px; padding: 5px 7px; color: #263442; background: #fff; font-size: 11px; }
.hospital-map__insights-content select:focus-visible { outline: 2px solid var(--app-primary, #18a6e4); }
.hospital-map__insight-metric { display: grid; gap: 3px; border-top: 1px solid #edf1f4; padding-top: 8px; }
.hospital-map__insight-metric > span { color: #52606d; font-size: 10px; font-weight: 600; }
.hospital-map__insight-metric strong { color: #1c2a36; font-size: 17px; line-height: 1.2; }
.hospital-map__insight-metric small { color: #71808c; font-size: 9px; line-height: 1.35; }
.hospital-map__insight-metric em { margin-left: 4px; border-radius: 4px; padding: 2px 4px; color: #0e7490; background: #e5f6fb; font-size: 9px; font-style: normal; }

.hospital-map__top-actions {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 501;
  display: flex;
  gap: 8px;
}

.map-action,
.hospital-map__controls button {
  border: 1px solid rgba(220, 228, 234, 0.9);
  color: #304250;
  background: rgba(255, 255, 255, 0.97);
  box-shadow: 0 4px 14px rgba(31, 41, 55, 0.16);
  cursor: pointer;
}

.map-action { display: flex; align-items: center; justify-content: center; gap: 8px; height: 38px; border-radius: 12px; }
.map-action--wide { min-width: 132px; padding: 0 12px; font-size: 11.5px; font-weight: 700; }
.map-action--square { position: relative; width: 38px; padding: 0; }
.map-action--square b { position: absolute; top: -5px; right: -5px; display: grid; place-items: center; min-width: 17px; height: 17px; border-radius: 9px; padding: 0 4px; color: #fff; background: #ef4444; font-size: 9px; }

.hospital-map__search {
  position: absolute;
  top: 58px;
  right: 12px;
  z-index: 504;
  display: grid;
  grid-template-columns: auto minmax(180px, 1fr) auto auto;
  align-items: center;
  gap: 9px;
  width: min(440px, calc(100% - 24px));
  min-height: 44px;
  border: 1px solid #dfe7ec;
  border-radius: 13px;
  padding: 7px 8px 7px 12px;
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 8px 24px rgba(31, 41, 55, 0.18);
}

.hospital-map__search input {
  min-width: 0;
  border: 0;
  outline: 0;
  color: #263442;
  background: transparent;
  font-size: 12px;
}

.hospital-map__search input::placeholder { color: #9aa6af; }
.hospital-map__search > span { color: #71808c; font-size: 10px; font-weight: 700; white-space: nowrap; }
.hospital-map__search button { display: grid; place-items: center; width: 30px; height: 30px; border: 0; border-radius: 8px; padding: 0; color: #7d8994; background: #f4f6f8; cursor: pointer; }

.hospital-map__layer-menu {
  position: absolute;
  top: 58px;
  right: 58px;
  z-index: 502;
  width: 250px;
  border-radius: 14px;
  padding: 12px;
}

.hospital-map__layer-menu > small { display: block; margin: 0 4px 7px; color: #82909c; font-size: 10px; font-weight: 700; }
.hospital-map__layer-menu button { display: grid; grid-template-columns: 28px 1fr 20px; align-items: center; width: 100%; border: 1px solid transparent; border-radius: 10px; padding: 9px; color: #647480; background: transparent; text-align: left; cursor: pointer; }
.hospital-map__layer-menu button:hover { color: var(--app-primary, #18a6e4); background: rgba(var(--app-primary-rgb, 24, 166, 228), 0.08); }
.hospital-map__layer-menu button.active { border-color: var(--app-primary, #18a6e4); color: var(--app-primary, #18a6e4); background: rgba(var(--app-primary-rgb, 24, 166, 228), 0.16); }
.hospital-map__layer-menu button > span { display: grid; gap: 1px; }
.hospital-map__layer-menu button strong { font-size: 11.5px; }
.hospital-map__layer-menu button small { color: #9ba6af; font-size: 9.5px; }
.map-layer-symbol { display: grid; place-items: center; flex: 0 0 auto; width: 23px; height: 23px; color: inherit; object-fit: contain; }
.map-action--wide .map-layer-symbol { width: 20px; height: 20px; color: var(--app-primary, #18a6e4); }
.map-layer-symbol--satellite { padding: 1px; }

.hospital-map__controls { position: absolute; right: 12px; bottom: 32px; z-index: 500; display: grid; gap: 7px; }
.hospital-map__controls button { position: relative; display: grid; place-items: center; width: 38px; height: 38px; border-radius: 11px; padding: 0; }
.hospital-map__controls button:hover { color: var(--app-primary, #18a6e4); }
.hospital-map__controls button:disabled { cursor: wait; opacity: .82; }
.hospital-map__controls button.primary { border-color: var(--app-primary, #18a6e4); color: #fff; background: var(--app-primary, #18a6e4); }
.map-zoom-icon { width: 24px; height: 24px; fill: none; stroke: #fff; stroke-width: 3.4; stroke-linecap: round; }
.map-expand-icon { width: 22px; height: 22px; fill: none; stroke: var(--app-primary-dark, #0e7490); stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; }
.hospital-map__controls button.locating :deep(svg) { animation: map-spin 1s linear infinite; }
.hospital-map__controls button i { position: absolute; top: 5px; right: 5px; width: 7px; height: 7px; border: 2px solid #fff; border-radius: 50%; background: #14b88a; }
.map-control-tooltip { position: absolute; top: 50%; right: calc(100% + 10px); z-index: 3; width: max-content; max-width: 160px; border-radius: 7px; padding: 6px 9px; color: #fff; background: rgba(31, 49, 64, .94); box-shadow: 0 4px 12px rgba(15,23,42,.18); font-size: 9.5px; font-weight: 650; line-height: 1.25; opacity: 0; pointer-events: none; transform: translate(5px,-50%); transition: opacity .16s ease, transform .16s ease; }
.map-control-tooltip::after { position: absolute; top: 50%; left: 100%; border-width: 5px 0 5px 5px; border-style: solid; border-color: transparent transparent transparent rgba(31,49,64,.94); content: ''; transform: translateY(-50%); }
.location-control:hover .map-control-tooltip,.location-control:focus-visible .map-control-tooltip { opacity: 1; transform: translate(0,-50%); }
.hospital-map:not(.hospital-map--expanded) .hospital-map__controls button:nth-child(n + 3) { display: none; }

.hospital-map__state { position: absolute; inset: 0; z-index: 490; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 24px; color: #6b7a86; background: rgba(247, 250, 252, 0.88); font-size: 12px; text-align: center; }
.hospital-map__message { position: absolute; left: 50%; bottom: 14px; z-index: 510; max-width: calc(100% - 130px); border-radius: 9px; padding: 8px 12px; color: #fff; background: rgba(30, 41, 59, 0.9); font-size: 11px; transform: translateX(-50%); }

.hospital-map__filter {
  position: absolute;
  top: 58px;
  right: 58px;
  bottom: 12px;
  z-index: 505;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  width: min(420px, calc(100% - 82px));
  overflow: hidden;
  border-radius: 16px;
}

.hospital-map__filter header { display: grid; grid-template-columns: 1fr auto auto; align-items: center; gap: 10px; border-bottom: 1px solid #edf1f4; padding: 14px 16px; }
.hospital-map__filter header > div { display: grid; gap: 2px; }
.hospital-map__filter header small { color: var(--app-primary, #18a6e4); font-size: 9px; font-weight: 800; letter-spacing: 0.08em; }
.hospital-map__filter header strong { font-size: 15px; }
.filter-reset,.filter-close { border: 0; background: transparent; cursor: pointer; }
.filter-reset { color: #e15b64; font-size: 11px; font-weight: 700; }
.filter-close { display: grid; place-items: center; width: 28px; height: 28px; padding: 0; color: #82909c; }
.filter-body { display: grid; align-content: start; gap: 16px; overflow-y: auto; padding: 14px 16px; }
.filter-body fieldset { min-width: 0; margin: 0; border: 0; padding: 0; }
.filter-body legend { margin-bottom: 8px; color: #334155; font-size: 11.5px; font-weight: 700; }
.filter-body :deep(.select-wrapper) { width: 100%; }
.hospital-map__filter footer { border-top: 1px solid #edf1f4; padding: 12px 16px; }
.hospital-map__filter footer button,.detail-button { width: 100%; border: 0; border-radius: 10px; padding: 10px 14px; color: #fff; background: var(--app-primary, #18a6e4); font-size: 11.5px; font-weight: 700; cursor: pointer; }
.detail-button { font-size: 12.5px; line-height: 1.25; }

.hospital-map__detail { position: absolute; left: 16px; bottom: 16px; z-index: 503; width: min(600px, calc(100% - 94px)); min-height: 232px; border-radius: 17px; padding: 18px; }
.detail-close { position: absolute; top: 10px; right: 10px; display: grid; place-items: center; width: 28px; height: 28px; border: 0; color: #8b98a3; background: transparent; cursor: pointer; }
.detail-heading { display: flex; align-items: center; gap: 13px; padding-right: 30px; }
.detail-heading > span { display: grid; place-items: center; width: 46px; height: 46px; border-radius: 12px; color: var(--app-primary-dark, #0e7490); background: rgba(var(--app-primary-rgb, 24, 166, 228), 0.16); }
.detail-heading > div { display: grid; gap: 3px; min-width: 0; }
.detail-heading strong { overflow: hidden; color: #243240; font-size: 15.5px; font-weight: 700; line-height: 1.25; text-overflow: ellipsis; white-space: nowrap; }
.detail-heading small { color: #768591; font-size: 11px; font-weight: 500; line-height: 1.3; }
.detail-badges { display: flex; align-items: flex-start; flex-wrap: wrap; gap: 8px; margin: 12px 0; }
.detail-badges__status { display: flex; flex-wrap: wrap; gap: 8px; }
.detail-badges .grade,.detail-badges__status > span { display: inline-flex; align-items: center; gap: 5px; border-radius: 12px; padding: 4px 8px; font-size: 10px; font-weight: 650; line-height: 1.2; }
.detail-badges .grade { color: #15966e; background: #e3f8f0; }
.detail-badges .urgency { color: #6d7882; background: #f3f5f7; }
.detail-badges .distance { color: #52606d; background: #eef2f6; }
.detail-badges .distance button { border: 0; padding: 0; color: var(--app-primary-dark, #0e7490); background: transparent; font: inherit; cursor: pointer; }
.detail-location { display: flex; align-items: center; gap: 7px; min-width: 0; margin: -2px 0 12px; color: #71808c; }
.detail-location span { overflow: hidden; font-size: 10.5px; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
.detail-metrics { display: grid; grid-template-columns: repeat(3, 1fr); gap: 9px; margin-bottom: 12px; }
.detail-metrics span { display: grid; gap: 3px; border: 1px solid #e7ebef; border-radius: 10px; padding: 10px 8px; text-align: center; }
.detail-metrics strong { color: var(--app-primary, #18a6e4); font-size: 16px; font-weight: 800; line-height: 1.2; }
.detail-metrics small { color: #667887; font-size: 10.5px; font-weight: 650; line-height: 1.25; }
.detail-actions { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 9px; }
.detail-route { display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-width: 126px; border: 1px solid var(--app-primary, #18a6e4); border-radius: 10px; padding: 9px 12px; color: var(--app-primary-dark, #0e7490); background: rgba(var(--app-primary-rgb, 24, 166, 228), 0.16); font-size: 11px; font-weight: 700; cursor: pointer; }

.hospital-map__coordinate-note { position: absolute; left: 12px; bottom: 12px; z-index: 499; border-radius: 8px; padding: 6px 9px; color: var(--text-muted, #64748b); background: rgba(255,255,255,.92); font-size: 9px; box-shadow: 0 3px 10px rgba(15,23,42,.12); }
.hospital-map__detail ~ .hospital-map__coordinate-note { display: none; }

/* Overlay peta tetap memakai palet terang, termasuk saat halaman beralih ke dark mode. */
:global(body.dark-only .hospital-map .hospital-map__legend span) { color: #52606d !important; }
:global(body.dark-only .hospital-map .map-action--wide span) { color: #304250 !important; }
:global(body.dark-only .hospital-map .hospital-map__layer-menu > small) { color: #82909c !important; }
:global(body.dark-only .hospital-map .hospital-map__layer-menu button > span) { color: inherit !important; }
:global(body.dark-only .hospital-map .hospital-map__layer-menu button small) { color: #9ba6af !important; }
:global(body.dark-only .hospital-map .hospital-map__search > span),
:global(body.dark-only .hospital-map .detail-location span) { color: #71808c !important; }
:global(body.dark-only .hospital-map .hospital-map__filter header small) { color: var(--app-primary, #18a6e4) !important; }
:global(body.dark-only .hospital-map .detail-heading > span),
:global(body.dark-only .hospital-map .detail-route span) { color: var(--app-primary-dark, #0e7490) !important; }
:global(body.dark-only .hospital-map .detail-heading small) { color: #768591 !important; }
:global(body.dark-only .hospital-map .detail-badges .grade) { color: #15966e !important; }
:global(body.dark-only .hospital-map .detail-badges .urgency) { color: #6d7882 !important; }
:global(body.dark-only .hospital-map .detail-metrics > span) { color: #263442 !important; }
:global(body.dark-only .hospital-map .detail-metrics small) { color: #667887 !important; }
:global(body.dark-only .hospital-map .hospital-map__coordinate-note) { color: var(--text-muted, #64748b) !important; }
:global(body.dark-only .hospital-map .map-control-tooltip) { color: #fff !important; }

@keyframes map-spin { to { transform: rotate(360deg); } }

@media (max-width: 640px) {
  .hospital-map--expanded { width: calc(100vw - 24px); height: min(680px, calc(100vh - 48px)); }
  .hospital-map__left-panels { top: 58px; left: auto; right: 10px; width: min(230px, calc(100% - 20px)); max-height: min(55%, 320px); }
  .hospital-map__left-panels--obscured { visibility: hidden; pointer-events: none; }
  .hospital-map__legend { padding: 9px 10px; }
  .hospital-map__insights { flex: 0 1 auto; }
  .hospital-map__top-actions { top: 10px; right: 10px; }
  .hospital-map__layer-menu { top: 58px; right: 10px; width: min(250px, calc(100% - 20px)); z-index: 504; }
  .hospital-map__search { top: 58px; left: 10px; right: 10px; width: auto; }
  .hospital-map__filter { top: 58px; left: 10px; right: 10px; bottom: 10px; width: auto; }
  .hospital-map__detail { left: 10px; bottom: 10px; width: calc(100% - 66px); }
}

@media (max-width: 480px) {
  .detail-actions { grid-template-columns: 1fr; }
  .detail-route { min-width: 0; }
}
</style>
