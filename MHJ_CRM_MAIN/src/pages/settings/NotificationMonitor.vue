<template>
  <div class="container-fluid notif-mon">
    <div v-if="forbidden" class="notif-mon__card notif-mon__empty">
      Halaman ini hanya untuk admin.
    </div>

    <template v-else>
      <!-- Ringkasan -->
      <section class="notif-mon__stats">
        <div class="notif-mon__stat">
          <small>Total notifikasi</small>
          <strong>{{ fmt(summary?.notifications.total) }}</strong>
        </div>
        <div class="notif-mon__stat">
          <small>Belum dibaca</small>
          <strong class="is-warn">{{ fmt(summary?.notifications.unread) }}</strong>
        </div>
        <div class="notif-mon__stat">
          <small>Hari ini</small>
          <strong>{{ fmt(summary?.notifications.today) }}</strong>
        </div>
        <div class="notif-mon__stat">
          <small>7 hari terakhir</small>
          <strong>{{ fmt(summary?.notifications.week) }}</strong>
        </div>
        <div class="notif-mon__stat">
          <small>Perangkat push terdaftar</small>
          <strong>{{ fmt(summary?.devices.total) }}</strong>
          <span class="notif-mon__sub">
            <template v-for="(n, p) in summary?.devices.by_platform" :key="p">
              <span class="notif-mon__chip">{{ platformLabel(String(p)) }} {{ n }}</span>
            </template>
          </span>
        </div>
      </section>

      <div class="notif-mon__tabs" role="tablist">
        <button type="button" :class="{ active: tab === 'notif' }" @click="tab = 'notif'">Riwayat Notifikasi</button>
        <button type="button" :class="{ active: tab === 'device' }" @click="openDevices">Perangkat Terdaftar</button>
        <button type="button" class="notif-mon__refresh" :disabled="loading" @click="refresh">
          {{ loading ? 'Memuat…' : 'Muat ulang' }}
        </button>
      </div>

      <!-- Riwayat notifikasi -->
      <section v-if="tab === 'notif'" class="notif-mon__card">
        <form class="notif-mon__filters" @submit.prevent="applyFilter">
          <input v-model.trim="filter.search" type="search" placeholder="Cari penerima atau isi notifikasi…" />
          <select v-model="filter.status">
            <option value="all">Semua status</option>
            <option value="unread">Belum dibaca</option>
            <option value="read">Sudah dibaca</option>
          </select>
          <label>Dari <input v-model="filter.date_from" type="date" /></label>
          <label>Sampai <input v-model="filter.date_to" type="date" /></label>
          <button type="submit" class="notif-mon__btn">Terapkan</button>
        </form>

        <div class="table-responsive">
          <table class="notif-mon__table">
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Penerima</th>
                <th>Notifikasi</th>
                <th>Status</th>
                <th title="Jumlah perangkat push milik penerima">Perangkat</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="!list.data.length">
                <td colspan="5" class="notif-mon__empty">{{ loading ? 'Memuat…' : 'Tidak ada notifikasi.' }}</td>
              </tr>
              <tr v-for="n in list.data" :key="n.id">
                <td class="nowrap">{{ fmtDate(n.created_at) }}</td>
                <td>
                  <strong>{{ n.user_name || `User #${n.user_id}` }}</strong>
                  <small v-if="n.user_cabang" class="d-block text-muted">{{ n.user_cabang }}</small>
                </td>
                <td>
                  <strong v-if="n.title" class="d-block">{{ n.title }}</strong>
                  <span class="notif-mon__body">{{ n.body }}</span>
                </td>
                <td class="nowrap">
                  <span v-if="n.is_read" class="notif-mon__badge is-ok" :title="`Dibaca ${fmtDate(n.read_at)}`">Dibaca</span>
                  <span v-else class="notif-mon__badge is-warn">Belum dibaca</span>
                </td>
                <td class="nowrap">
                  <span v-if="n.device_count" class="notif-mon__badge">{{ n.device_count }}</span>
                  <span v-else class="notif-mon__badge is-bad" title="User tidak punya perangkat terdaftar, push tidak terkirim">0</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <footer class="notif-mon__pager">
          <span>{{ list.total }} notifikasi · halaman {{ list.current_page }} / {{ list.last_page || 1 }}</span>
          <div>
            <button type="button" :disabled="list.current_page <= 1 || loading" @click="goPage(list.current_page - 1)">‹ Sebelumnya</button>
            <button type="button" :disabled="list.current_page >= list.last_page || loading" @click="goPage(list.current_page + 1)">Berikutnya ›</button>
          </div>
        </footer>
      </section>

      <!-- Perangkat -->
      <section v-else class="notif-mon__card">
        <form class="notif-mon__filters" @submit.prevent="loadDevices">
          <input v-model.trim="deviceSearch" type="search" placeholder="Cari nama user…" />
          <button type="submit" class="notif-mon__btn">Cari</button>
        </form>
        <div class="table-responsive">
          <table class="notif-mon__table">
            <thead>
              <tr>
                <th>User</th>
                <th>Platform</th>
                <th>Terdaftar</th>
                <th>Terakhir diperbarui</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="!devices.length">
                <td colspan="4" class="notif-mon__empty">{{ loading ? 'Memuat…' : 'Tidak ada perangkat.' }}</td>
              </tr>
              <tr v-for="d in devices" :key="d.id">
                <td><strong>{{ d.user_name || `User #${d.user_id}` }}</strong></td>
                <td><span class="notif-mon__chip">{{ platformLabel(d.platform) }}</span></td>
                <td class="nowrap">{{ fmtDate(d.registered_at) }}</td>
                <td class="nowrap">{{ fmtDate(d.last_seen_at) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <p class="notif-mon__note">
        Catatan: hasil kirim push per perangkat (berhasil/gagal di Firebase) belum disimpan di database, hanya di log
        server. Kolom <b>Perangkat = 0</b> berarti penerima tidak punya perangkat terdaftar, sehingga notifikasi hanya
        muncul di lonceng web/aplikasi saat dibuka.
      </p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import {
  fetchNotifDevices,
  fetchNotifList,
  fetchNotifSummary,
  type NotifDevice,
  type NotifMonitorFilter,
  type NotifMonitorPage,
  type NotifMonitorSummary,
} from '@/services/notificationMonitorService'

const tab = ref<'notif' | 'device'>('notif')
const loading = ref(false)
const forbidden = ref(false)

const summary = ref<NotifMonitorSummary | null>(null)
const list = ref<NotifMonitorPage>({ data: [], current_page: 1, last_page: 1, per_page: 25, total: 0 })
const filter = reactive<NotifMonitorFilter>({ search: '', status: 'all', date_from: '', date_to: '', page: 1, per_page: 25 })

const devices = ref<NotifDevice[]>([])
const deviceSearch = ref('')
let devicesLoaded = false

const PLATFORM: Record<string, string> = { android: 'Android', ios: 'iOS', web: 'Web', unknown: 'Tidak diketahui' }
const platformLabel = (p: string) => PLATFORM[p] ?? p
const fmt = (n?: number) => (n == null ? '–' : n.toLocaleString('id-ID'))

function fmtDate(v?: string | null): string {
  if (!v) return '-'
  const d = new Date(v.replace(' ', 'T'))
  if (Number.isNaN(d.getTime())) return v
  return d.toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function handleError(e: unknown) {
  const status = (e as { response?: { status?: number } })?.response?.status
  if (status === 403) forbidden.value = true
  else console.error('Monitoring notifikasi gagal dimuat:', e)
}

async function loadSummary() {
  try {
    summary.value = await fetchNotifSummary()
  } catch (e) {
    handleError(e)
  }
}

async function loadList() {
  loading.value = true
  try {
    list.value = await fetchNotifList(filter)
  } catch (e) {
    handleError(e)
  } finally {
    loading.value = false
  }
}

async function loadDevices() {
  loading.value = true
  try {
    devices.value = await fetchNotifDevices(deviceSearch.value)
    devicesLoaded = true
  } catch (e) {
    handleError(e)
  } finally {
    loading.value = false
  }
}

function applyFilter() {
  filter.page = 1
  loadList()
}

function goPage(p: number) {
  filter.page = p
  loadList()
}

function openDevices() {
  tab.value = 'device'
  if (!devicesLoaded) loadDevices()
}

function refresh() {
  loadSummary()
  if (tab.value === 'notif') loadList()
  else loadDevices()
}

onMounted(() => {
  loadSummary()
  loadList()
})
</script>

<style scoped>
.notif-mon {
  display: grid;
  gap: 16px;
  padding-bottom: 24px;
}
.notif-mon__card {
  background: #fff;
  border: 1px solid var(--border-subtle, #e2e8f0);
  border-radius: 16px;
  padding: 18px;
}
.notif-mon__stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 12px;
}
.notif-mon__stat {
  display: grid;
  gap: 4px;
  background: #fff;
  border: 1px solid var(--border-subtle, #e2e8f0);
  border-radius: 14px;
  padding: 14px 16px;
}
.notif-mon__stat small {
  color: var(--text-muted, #64748b);
  font-size: 12px;
}
.notif-mon__stat strong {
  font-size: 24px;
  font-weight: 700;
  color: #0f172a;
}
.notif-mon__stat strong.is-warn {
  color: #d97706;
}
.notif-mon__sub {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.notif-mon__chip {
  display: inline-block;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 11px;
  color: #0369a1;
  background: #e0f2fe;
}
.notif-mon__tabs {
  display: flex;
  gap: 8px;
  align-items: center;
}
.notif-mon__tabs button {
  border: 1px solid var(--border-subtle, #e2e8f0);
  border-radius: 999px;
  padding: 7px 16px;
  font-weight: 600;
  color: #475569;
  background: #fff;
}
.notif-mon__tabs button.active {
  color: #fff;
  border-color: var(--app-primary, #18a6e4);
  background: var(--app-primary, #18a6e4);
}
.notif-mon__tabs .notif-mon__refresh {
  margin-left: auto;
}
.notif-mon__filters {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  margin-bottom: 14px;
}
.notif-mon__filters input,
.notif-mon__filters select {
  border: 1px solid var(--border-subtle, #e2e8f0);
  border-radius: 10px;
  padding: 7px 10px;
  font-size: 13px;
}
.notif-mon__filters input[type='search'] {
  flex: 1;
  min-width: 220px;
}
.notif-mon__filters label {
  display: flex;
  gap: 6px;
  align-items: center;
  margin: 0;
  font-size: 13px;
  color: #475569;
}
.notif-mon__btn {
  border: 0;
  border-radius: 999px;
  padding: 7px 16px;
  font-weight: 600;
  color: #fff;
  background: var(--app-primary, #18a6e4);
}
.notif-mon__table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
.notif-mon__table th {
  padding: 10px 8px;
  border-bottom: 1px solid var(--border-subtle, #e2e8f0);
  text-align: left;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted, #64748b);
}
.notif-mon__table td {
  padding: 10px 8px;
  border-bottom: 1px solid #f1f5f9;
  vertical-align: top;
  color: #0f172a;
}
.notif-mon__body {
  color: #475569;
}
.nowrap {
  white-space: nowrap;
}
.notif-mon__badge {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  color: #0369a1;
  background: #e0f2fe;
}
.notif-mon__badge.is-ok {
  color: #15803d;
  background: #dcfce7;
}
.notif-mon__badge.is-warn {
  color: #b45309;
  background: #fef3c7;
}
.notif-mon__badge.is-bad {
  color: #b91c1c;
  background: #fee2e2;
}
.notif-mon__empty {
  padding: 24px;
  text-align: center;
  color: var(--text-muted, #64748b);
}
.notif-mon__pager {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
  font-size: 13px;
  color: var(--text-muted, #64748b);
}
.notif-mon__pager button {
  margin-left: 6px;
  border: 1px solid var(--border-subtle, #e2e8f0);
  border-radius: 8px;
  padding: 5px 12px;
  background: #fff;
}
.notif-mon__note {
  margin: 0;
  font-size: 12px;
  color: var(--text-muted, #64748b);
}
</style>
