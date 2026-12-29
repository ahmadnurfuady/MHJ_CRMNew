<!--
  Tabel + form CRUD untuk master ERP (dbdevisi, dbCabang, dbtipemarketing).
  Izin tombol mengikuti dbFlMenuWebcrm lewat prop `can`; backend menegakkan
  izin yang sama. Hapus = nonaktifkan (data ERP direferensikan banyak tabel),
  dan data nonaktif bisa diaktifkan kembali lewat izin koreksi.
-->
<template>
  <div class="card">
    <div class="card-header card-no-border d-flex justify-content-between align-items-center">
      <h4 class="mb-0">{{ title }}</h4>
      <button
        v-if="can('tambah')"
        type="button"
        class="btn btn-primary master-add-button mhj-add-button"
        @click="openCreate"
      >
        <SolarIcon name="add" :size="19" color="#fff" secondary-color="#fff" :secondary-opacity="1" aria-hidden="true" />
        <span>Tambah {{ entityLabel }}</span>
      </button>
    </div>

    <div class="card-body pt-0">
      <div class="row g-2 mb-3">
        <div class="col-md-4">
          <input
            v-model="searchTerm"
            type="search"
            class="form-control"
            :placeholder="`Cari kode / nama ${entityLabel.toLowerCase()}...`"
          />
        </div>
        <div class="col-md-3">
          <select v-model="statusFilter" class="form-select">
            <option value="all">Semua status</option>
            <option value="aktif">Aktif</option>
            <option value="nonaktif">Nonaktif</option>
          </select>
        </div>
      </div>

      <div class="table-responsive custom-scrollbar">
        <table class="table table-hover mhj-data-table align-middle">
          <thead>
            <tr>
              <th scope="col" style="width: 60px">No</th>
              <th scope="col" style="width: 150px">{{ keyLabel }}</th>
              <th v-for="field in fields" :key="field.key" scope="col">{{ field.label }}</th>
              <th scope="col" class="text-center" style="width: 110px">Status</th>
              <th v-if="hasActions" scope="col" class="text-end" style="width: 110px">Aksi</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading">
              <td :colspan="colCount" class="text-center py-5">
                <LoadingSpinner :text="`Memuat data ${entityLabel.toLowerCase()}...`" />
              </td>
            </tr>
            <tr v-else-if="errorMessage">
              <td :colspan="colCount" class="text-center text-danger py-4">{{ errorMessage }}</td>
            </tr>
            <tr v-else-if="filtered.length === 0">
              <td :colspan="colCount" class="text-center py-4">Tidak ada data yang cocok.</td>
            </tr>
            <tr v-for="(item, index) in filtered" :key="rowKey(item)">
              <td>{{ index + 1 }}</td>
              <td>{{ rowKey(item) }}</td>
              <td v-for="(field, fIndex) in fields" :key="field.key" :class="{ 'fw-semibold': fIndex === 0 }">
                {{ text(item, field.key) || '-' }}
              </td>
              <td class="text-center">
                <span v-if="isActive(item)" class="badge badge-light-success">Aktif</span>
                <span v-else class="badge badge-light-danger">Nonaktif</span>
                <slot name="status-extra" :item="item" />
              </td>
              <td v-if="hasActions" class="text-end text-nowrap">
                <div class="master-actions">
                  <slot name="row-actions" :item="item" :reload="fetchList" :active="isActive(item)" />
                  <a
                    v-if="can('koreksi')"
                    class="master-action-button"
                    :title="`Edit ${entityLabel.toLowerCase()}`"
                    href="#"
                    @click.prevent="openEdit(item)"
                  >
                    <SolarIcon
                      name="pen-new-square"
                      :size="28"
                      color="var(--theme-default, #18a6e4)"
                      secondary-color="var(--theme-default, #18a6e4)"
                      :secondary-opacity="0.4"
                    />
                  </a>
                  <a
                    v-if="isActive(item) && can('hapus')"
                    class="master-action-button master-action-button--delete"
                    :title="`Nonaktifkan ${entityLabel.toLowerCase()}`"
                    href="#"
                    @click.prevent="confirmDeactivate(item)"
                  >
                    <SolarIcon
                      name="trash"
                      :size="28"
                      color="var(--theme-default, #18a6e4)"
                      secondary-color="var(--theme-default, #18a6e4)"
                      :secondary-opacity="0.4"
                    />
                  </a>
                  <button
                    v-if="!isActive(item) && can('koreksi')"
                    type="button"
                    class="btn btn-sm btn-outline-success"
                    @click="activate(item)"
                  >
                    Aktifkan
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>

  <div v-if="showModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(0, 0, 0, 0.5)">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">{{ editingKode ? `Edit ${entityLabel}` : `Tambah ${entityLabel}` }}</h5>
          <button type="button" class="btn-close" aria-label="Tutup" @click="showModal = false"></button>
        </div>
        <form @submit.prevent="submitForm">
          <div class="modal-body">
            <div class="mb-3">
              <label class="form-label" for="master-kode">
                {{ keyLabel }} <span v-if="!editingKode" class="txt-danger">*</span>
              </label>
              <input
                id="master-kode"
                v-model.trim="formKode"
                type="text"
                class="form-control text-uppercase"
                :maxlength="keyMax"
                :disabled="Boolean(editingKode)"
              />
              <small v-if="editingKode" class="text-muted">Kode tidak dapat diubah karena dipakai data lain.</small>
              <small v-else class="text-muted">Maks. {{ keyMax }} karakter: huruf, angka, _ atau -.</small>
            </div>
            <div v-for="field in fields" :key="field.key" class="mb-3">
              <label class="form-label" :for="`master-${field.key}`">
                {{ field.label }} <span v-if="field.required" class="txt-danger">*</span>
              </label>
              <textarea
                v-if="field.textarea"
                :id="`master-${field.key}`"
                v-model.trim="form[field.key]"
                class="form-control"
                rows="3"
                :maxlength="field.max"
              ></textarea>
              <input
                v-else
                :id="`master-${field.key}`"
                v-model.trim="form[field.key]"
                type="text"
                class="form-control"
                :maxlength="field.max"
              />
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-light" @click="showModal = false">Batal</button>
            <button type="submit" class="btn btn-primary" :disabled="submitting">
              {{ submitting ? 'Menyimpan...' : 'Simpan' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import Swal from 'sweetalert2'

import LoadingSpinner from '@/components/ui/LoadingSpinner.vue'
import { masterDataService } from '@/services/masterDataService'
import { parseBackendError } from '@/utils/errorParser'
import type { PermissionAction } from '@/types/menu'
import type { MasterErpJenis } from '@/types/master'

export interface MasterErpField {
  key: string
  label: string
  required?: boolean
  max: number
  textarea?: boolean
}

type Row = Record<string, unknown>

const props = defineProps<{
  title: string
  entityLabel: string
  jenis: MasterErpJenis
  keyField: string
  keyLabel: string
  keyMax: number
  /** Kolom flag nonaktif di tabel (NonAktif / Nonaktif / nonaktif). */
  flagField: string
  fields: MasterErpField[]
  load: () => Promise<Row[]>
  can: (action: PermissionAction) => boolean
}>()

const items = ref<Row[]>([])
const loading = ref(false)
const errorMessage = ref('')
const searchTerm = ref('')
const statusFilter = ref<'all' | 'aktif' | 'nonaktif'>('all')

const showModal = ref(false)
const submitting = ref(false)
const editingKode = ref('')
const formKode = ref('')
const form = reactive<Record<string, string>>({})

const hasActions = computed(() => props.can('koreksi') || props.can('hapus'))
const colCount = computed(() => props.fields.length + 3 + (hasActions.value ? 1 : 0))

function text(item: Row, key: string): string {
  return String(item[key] ?? '').trim()
}
function rowKey(item: Row): string {
  return text(item, props.keyField)
}
/** Nonaktif bila flag bernilai 1 / true / '1'. */
function isActive(item: Row): boolean {
  const v = item[props.flagField]
  return !(v === true || v === 1 || String(v ?? '').trim() === '1')
}

const filtered = computed(() => {
  const term = searchTerm.value.trim().toLowerCase()
  return items.value.filter((item) => {
    if (statusFilter.value === 'aktif' && !isActive(item)) return false
    if (statusFilter.value === 'nonaktif' && isActive(item)) return false
    if (!term) return true
    return [props.keyField, ...props.fields.map((f) => f.key)].some((k) =>
      text(item, k).toLowerCase().includes(term)
    )
  })
})

async function fetchList() {
  loading.value = true
  errorMessage.value = ''
  try {
    items.value = await props.load()
  } catch (error) {
    console.error(`Gagal memuat data ${props.entityLabel}:`, error)
    errorMessage.value = `Gagal memuat data ${props.entityLabel.toLowerCase()}. Periksa koneksi ke server.`
  } finally {
    loading.value = false
  }
}

function openCreate() {
  editingKode.value = ''
  formKode.value = ''
  for (const f of props.fields) form[f.key] = ''
  showModal.value = true
}

function openEdit(item: Row) {
  editingKode.value = rowKey(item)
  formKode.value = rowKey(item)
  for (const f of props.fields) form[f.key] = text(item, f.key)
  showModal.value = true
}

async function notifyError(error: unknown, fallbackTitle: string) {
  const parsed = parseBackendError(error, fallbackTitle)
  await Swal.fire({ icon: 'error', title: parsed.title, text: parsed.message, confirmButtonColor: 'var(--theme-default)' })
}

async function submitForm() {
  const missing = props.fields.filter((f) => f.required && !form[f.key]).map((f) => f.label)
  if (!editingKode.value && !formKode.value) missing.unshift(props.keyLabel)
  if (missing.length) {
    await Swal.fire({
      icon: 'warning',
      title: 'Data Belum Lengkap',
      text: `${missing.join(', ')} wajib diisi.`,
      confirmButtonColor: 'var(--theme-default)',
    })
    return
  }

  const payload: Record<string, unknown> = {}
  for (const f of props.fields) payload[f.key] = form[f.key] || null

  submitting.value = true
  try {
    if (editingKode.value) {
      await masterDataService.updateMaster(props.jenis, editingKode.value, payload)
    } else {
      await masterDataService.createMaster(props.jenis, { kode: formKode.value.toUpperCase(), ...payload })
    }
    const wasEdit = Boolean(editingKode.value)
    showModal.value = false
    await Swal.fire({
      icon: 'success',
      title: `${props.entityLabel} ${wasEdit ? 'diperbarui' : 'ditambahkan'}`,
      confirmButtonColor: 'var(--theme-default)',
    })
    await fetchList()
  } catch (error) {
    console.error(`Gagal menyimpan ${props.entityLabel}:`, error)
    await notifyError(error, `Gagal Menyimpan ${props.entityLabel}`)
  } finally {
    submitting.value = false
  }
}

async function confirmDeactivate(item: Row) {
  const nama = text(item, props.fields[0]?.key ?? props.keyField) || rowKey(item)
  const confirmation = await Swal.fire({
    icon: 'warning',
    title: `Nonaktifkan ${props.entityLabel.toLowerCase()} ini?`,
    text: `"${nama}" tidak akan muncul lagi di pilihan, tetapi data lama yang memakainya tetap utuh. Bisa diaktifkan kembali kapan saja.`,
    showCancelButton: true,
    confirmButtonText: 'Ya, nonaktifkan',
    cancelButtonText: 'Batal',
    confirmButtonColor: 'var(--theme-default)',
  })
  if (!confirmation.isConfirmed) return
  try {
    await masterDataService.deactivateMaster(props.jenis, rowKey(item))
    await fetchList()
  } catch (error) {
    await notifyError(error, `Gagal Menonaktifkan ${props.entityLabel}`)
  }
}

async function activate(item: Row) {
  try {
    await masterDataService.updateMaster(props.jenis, rowKey(item), { aktif: true })
    await fetchList()
  } catch (error) {
    await notifyError(error, `Gagal Mengaktifkan ${props.entityLabel}`)
  }
}

onMounted(fetchList)
</script>

<style scoped>
.master-add-button {
  display: inline-flex;
  height: 44px !important;
  align-items: center;
  gap: 8px;
  border-radius: 8px;
  margin: 0 !important;
  padding: 0 18px;
  font-weight: 700;
  white-space: nowrap;
}
.master-add-button span,
.master-add-button svg {
  color: #fff !important;
}
.master-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.master-action-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: 1px solid color-mix(in srgb, var(--theme-default, #18a6e4) 18%, #edf1f5);
  border-radius: 8px;
  background-color: color-mix(in srgb, var(--theme-default, #18a6e4) 5%, #fff);
  transition: background-color 0.2s ease, border-color 0.2s ease;
}
.master-action-button:hover {
  border-color: var(--theme-default, #18a6e4);
  background-color: var(--theme-default, #18a6e4);
}
.master-action-button--delete:hover {
  border-color: var(--bs-danger, #dc3545);
  background-color: var(--bs-danger, #dc3545);
}
.master-action-button:hover :deep(svg) {
  color: #fff !important;
  --solar-secondary-color: #fff !important;
}
</style>
