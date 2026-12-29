<template>
  <div class="container-fluid app-release">
    <section class="app-release__hero">
      <div class="app-release__hero-icon" aria-hidden="true">
        <SolarIcon name="phone" :size="34" color="var(--app-primary, #18A6E4)" />
      </div>
      <div class="app-release__hero-copy">
        <span class="app-release__eyebrow">APLIKASI MOBILE</span>
        <h1>Unduh Aplikasi SiapCRM</h1>
        <p>Pasang versi Android terbaru dan lihat apa saja yang berubah di setiap update.</p>
      </div>
      <button
        v-if="canManage"
        type="button"
        class="app-release__btn app-release__btn--ghost"
        @click="showForm = !showForm"
      >
        {{ showForm ? 'Tutup Form' : '+ Unggah Versi Baru' }}
      </button>
    </section>

    <!-- Form unggah (admin) -->
    <section v-if="canManage && showForm" class="app-release__card">
      <h2 class="app-release__title">Unggah Versi Baru</h2>
      <form class="app-release__form" @submit.prevent="submit">
        <div class="app-release__row">
          <label>
            <span>Versi <b>*</b></span>
            <input v-model.trim="form.version" type="text" placeholder="mis. 1.0.1" required />
          </label>
          <label>
            <span>Build number</span>
            <input v-model.number="form.build_number" type="number" min="0" placeholder="mis. 68" />
          </label>
        </div>
        <label>
          <span>Keterangan update / changelog <b>*</b></span>
          <textarea
            v-model="form.changelog"
            rows="6"
            placeholder="Satu perubahan per baris, mis.&#10;- Tambah kolom Cabang di Profil Faskes&#10;- Perbaikan filter tugas"
            required
          />
        </label>
        <label>
          <span>File APK <b>*</b></span>
          <input ref="fileInput" type="file" accept=".apk" required @change="onFile" />
        </label>

        <div v-if="uploading" class="app-release__progress">
          <div class="app-release__progress-bar" :style="{ width: `${progress}%` }" />
          <small>Mengunggah… {{ progress }}%</small>
        </div>

        <div class="app-release__actions">
          <button type="submit" class="app-release__btn" :disabled="uploading">
            {{ uploading ? 'Mengunggah…' : 'Simpan & Terbitkan' }}
          </button>
        </div>
      </form>
    </section>

    <div v-if="loading" class="app-release__card app-release__empty">Memuat daftar versi…</div>
    <div v-else-if="loadError" class="app-release__card app-release__empty">
      {{ loadError }}
      <button type="button" class="app-release__btn app-release__btn--ghost" @click="load">Coba lagi</button>
    </div>
    <div v-else-if="!latest" class="app-release__card app-release__empty">
      Belum ada file APK yang diunggah.
    </div>

    <template v-else>
      <!-- Versi terbaru -->
      <section class="app-release__card app-release__latest">
        <div class="app-release__latest-head">
          <div>
            <span class="app-release__badge">Terbaru</span>
            <h2>Versi {{ latest.version }}<small v-if="latest.build_number"> (build {{ latest.build_number }})</small></h2>
            <p class="app-release__meta">
              {{ formatDate(latest.uploaded_at) }} · {{ formatFileSize(latest.file_size) }}
              <template v-if="latest.uploaded_by"> · oleh {{ latest.uploaded_by }}</template>
            </p>
          </div>
          <a class="app-release__btn app-release__btn--lg" :href="latest.file_url" :download="latest.file_name">
            <SolarIcon name="download" :size="20" color="#fff" aria-hidden="true" />
            Unduh APK
          </a>
        </div>
        <h3>Yang baru di versi ini</h3>
        <p class="app-release__changelog">{{ latest.changelog }}</p>
        <p class="app-release__hint">
          Setelah unduhan selesai, buka file APK di HP Android lalu pilih <b>Pasang</b>. Bila diminta,
          izinkan "Instal dari sumber tidak dikenal" untuk browser/file manager yang dipakai.
        </p>
      </section>

      <!-- Riwayat versi -->
      <section v-if="older.length" class="app-release__card">
        <h2 class="app-release__title">Riwayat Versi</h2>
        <ul class="app-release__history">
          <li v-for="r in older" :key="r.id">
            <div class="app-release__history-head">
              <div>
                <strong>Versi {{ r.version }}<small v-if="r.build_number"> (build {{ r.build_number }})</small></strong>
                <span class="app-release__meta">{{ formatDate(r.uploaded_at) }} · {{ formatFileSize(r.file_size) }}</span>
              </div>
              <div class="app-release__history-actions">
                <a :href="r.file_url" :download="r.file_name">Unduh</a>
                <button v-if="canManage" type="button" class="is-danger" @click="remove(r)">Hapus</button>
              </div>
            </div>
            <p class="app-release__changelog">{{ r.changelog }}</p>
          </li>
        </ul>
      </section>

      <div v-if="canManage" class="app-release__admin-note">
        <button type="button" class="is-danger" @click="remove(latest)">Hapus versi terbaru ({{ latest.version }})</button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import Swal from 'sweetalert2'
import {
  deleteAppRelease,
  fetchAppReleases,
  formatFileSize,
  uploadAppRelease,
  type AppRelease,
} from '@/services/appReleaseService'

const releases = ref<AppRelease[]>([])
const canManage = ref(false)
const loading = ref(true)
const loadError = ref('')

const showForm = ref(false)
const uploading = ref(false)
const progress = ref(0)
const fileInput = ref<HTMLInputElement | null>(null)
const form = reactive<{ version: string; build_number: number | null; changelog: string; apk: File | null }>({
  version: '',
  build_number: null,
  changelog: '',
  apk: null,
})

const latest = computed(() => releases.value[0] ?? null)
const older = computed(() => releases.value.slice(1))

function errorMessage(e: unknown, fallback: string): string {
  const data = (e as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } })?.response?.data
  const firstError = data?.errors ? Object.values(data.errors)[0]?.[0] : undefined
  return firstError || data?.message || fallback
}

function formatDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '-'
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    const res = await fetchAppReleases()
    releases.value = res.data
    canManage.value = res.can_manage
  } catch (e) {
    loadError.value = errorMessage(e, 'Gagal memuat daftar versi aplikasi.')
  } finally {
    loading.value = false
  }
}

function onFile(ev: Event) {
  form.apk = (ev.target as HTMLInputElement).files?.[0] ?? null
}

async function submit() {
  if (!form.apk) return
  if (!form.apk.name.toLowerCase().endsWith('.apk')) {
    Swal.fire({ icon: 'warning', title: 'File tidak valid', text: 'Pilih file berekstensi .apk.' })
    return
  }
  uploading.value = true
  progress.value = 0
  try {
    await uploadAppRelease(
      { version: form.version, build_number: form.build_number, changelog: form.changelog, apk: form.apk },
      (p) => (progress.value = p),
    )
    Swal.fire({ icon: 'success', title: 'Berhasil', text: `Versi ${form.version} sudah diterbitkan.`, timer: 2500 })
    form.version = ''
    form.build_number = null
    form.changelog = ''
    form.apk = null
    if (fileInput.value) fileInput.value.value = ''
    showForm.value = false
    await load()
  } catch (e) {
    Swal.fire({ icon: 'error', title: 'Gagal mengunggah', text: errorMessage(e, 'Terjadi kesalahan saat mengunggah APK.') })
  } finally {
    uploading.value = false
  }
}

async function remove(r: AppRelease) {
  const ok = await Swal.fire({
    icon: 'warning',
    title: `Hapus versi ${r.version}?`,
    text: 'File APK dan keterangan update versi ini akan dihapus.',
    showCancelButton: true,
    confirmButtonText: 'Hapus',
    cancelButtonText: 'Batal',
    confirmButtonColor: '#dc3545',
  })
  if (!ok.isConfirmed) return
  try {
    await deleteAppRelease(r.id)
    await load()
  } catch (e) {
    Swal.fire({ icon: 'error', title: 'Gagal menghapus', text: errorMessage(e, 'Terjadi kesalahan.') })
  }
}

onMounted(load)
</script>

<style scoped>
.app-release {
  display: grid;
  gap: 16px;
  padding-bottom: 24px;
}
.app-release__hero,
.app-release__card {
  background: #fff;
  border: 1px solid var(--border-subtle, #e2e8f0);
  border-radius: 16px;
  padding: 20px;
}
.app-release__hero {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}
.app-release__hero-icon {
  display: grid;
  place-items: center;
  width: 60px;
  height: 60px;
  border-radius: 16px;
  background: var(--app-primary-wash, #eaf7fd);
}
.app-release__hero-copy {
  flex: 1;
  min-width: 220px;
}
.app-release__eyebrow {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--app-primary, #18a6e4);
}
.app-release__hero h1 {
  margin: 2px 0 4px;
  font-size: 22px;
  font-weight: 700;
  color: #0f172a;
}
.app-release__hero p {
  margin: 0;
  color: var(--text-muted, #64748b);
}
.app-release__title {
  margin: 0 0 14px;
  font-size: 16px;
  font-weight: 700;
  color: #0f172a;
}
.app-release__btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border: 0;
  border-radius: 999px;
  padding: 9px 18px;
  font-weight: 600;
  color: #fff;
  background: var(--app-primary, #18a6e4);
  text-decoration: none;
  cursor: pointer;
}
.app-release__btn:hover {
  color: #fff;
  filter: brightness(0.95);
}
.app-release__btn:disabled {
  opacity: 0.6;
  cursor: wait;
}
.app-release__btn--ghost {
  color: var(--app-primary, #18a6e4);
  background: var(--app-primary-wash, #eaf7fd);
}
.app-release__btn--ghost:hover {
  color: var(--app-primary, #18a6e4);
}
.app-release__btn--lg {
  padding: 12px 24px;
  font-size: 15px;
}
.app-release__empty {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: var(--text-muted, #64748b);
}
.app-release__latest-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}
.app-release__latest h2 {
  margin: 6px 0 2px;
  font-size: 20px;
  font-weight: 700;
  color: #0f172a;
}
.app-release__latest h2 small,
.app-release__history strong small {
  font-weight: 500;
  color: var(--text-muted, #64748b);
}
.app-release__latest h3 {
  margin: 0 0 6px;
  font-size: 14px;
  font-weight: 700;
  color: #0f172a;
}
.app-release__badge {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  color: #15803d;
  background: #dcfce7;
}
.app-release__meta {
  margin: 0;
  font-size: 12px;
  color: var(--text-muted, #64748b);
}
.app-release__changelog {
  margin: 0;
  white-space: pre-line;
  line-height: 1.55;
  color: #334155;
}
.app-release__hint {
  margin: 16px 0 0;
  padding: 10px 14px;
  border-radius: 12px;
  font-size: 12px;
  color: #475569;
  background: #f8fafc;
}
.app-release__history {
  list-style: none;
  margin: 0;
  padding: 0;
}
.app-release__history li {
  padding: 14px 0;
  border-top: 1px solid #eef2f6;
}
.app-release__history li:first-child {
  border-top: 0;
  padding-top: 0;
}
.app-release__history-head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 6px;
}
.app-release__history-head strong {
  display: block;
  color: #0f172a;
}
.app-release__history-actions {
  display: flex;
  gap: 12px;
  align-items: center;
}
.app-release__history-actions a {
  font-weight: 600;
  color: var(--app-primary, #18a6e4);
}
.is-danger {
  border: 0;
  padding: 0;
  background: none;
  font-weight: 600;
  color: #dc3545;
  cursor: pointer;
}
.app-release__admin-note {
  text-align: right;
}
.app-release__form {
  display: grid;
  gap: 14px;
}
.app-release__row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 14px;
}
.app-release__form label {
  display: grid;
  gap: 6px;
  margin: 0;
}
.app-release__form label > span {
  font-size: 13px;
  font-weight: 600;
  color: #0f172a;
}
.app-release__form label b {
  color: #dc3545;
}
.app-release__form input,
.app-release__form textarea {
  width: 100%;
  border: 1px solid var(--border-subtle, #e2e8f0);
  border-radius: 10px;
  padding: 9px 12px;
  font-size: 14px;
}
.app-release__progress {
  position: relative;
  height: 22px;
  border-radius: 999px;
  overflow: hidden;
  background: #eef2f6;
}
.app-release__progress-bar {
  height: 100%;
  background: var(--app-primary, #18a6e4);
  transition: width 0.2s;
}
.app-release__progress small {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-size: 11px;
  font-weight: 600;
  color: #0f172a;
}
.app-release__actions {
  display: flex;
  justify-content: flex-end;
}
</style>
