<template>
  <div class="card">
    <div class="card-header card-no-border d-flex justify-content-between align-items-center">
      <h4 class="mb-0">Master Devisi</h4>
    </div>

    <div class="card-body pt-0">
      <div class="row g-2 mb-3">
        <div class="col-md-4">
          <input
            v-model="searchTerm"
            type="search"
            class="form-control"
            placeholder="Cari kode / nama / alias devisi..."
          />
        </div>
      </div>

      <div class="table-responsive custom-scrollbar">
        <table class="table table-hover mhj-data-table align-middle">
          <thead>
            <tr>
              <th scope="col" style="width: 60px">No</th>
              <th scope="col" style="width: 160px">Kode Devisi</th>
              <th scope="col">Nama Devisi</th>
              <th scope="col">Nama Alias</th>
              <th v-if="canEdit" scope="col" class="text-end" style="width: 90px">Aksi</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading">
              <td :colspan="colCount" class="text-center py-5">
                <LoadingSpinner text="Memuat data devisi..." />
              </td>
            </tr>
            <tr v-else-if="errorMessage">
              <td :colspan="colCount" class="text-center text-danger py-4">{{ errorMessage }}</td>
            </tr>
            <tr v-else-if="filtered.length === 0">
              <td :colspan="colCount" class="text-center py-4">Tidak ada devisi yang cocok.</td>
            </tr>
            <tr v-for="(item, index) in filtered" :key="item.KodeDevisi">
              <td>{{ index + 1 }}</td>
              <td>{{ item.KodeDevisi }}</td>
              <td class="fw-semibold">{{ item.NamaDevisi }}</td>
              <td>{{ item.NamaAlias || '-' }}</td>
              <td v-if="canEdit" class="text-end text-nowrap">
                <div class="user-actions">
                  <a
                    class="user-action-button"
                    title="Edit devisi"
                    aria-label="Edit devisi"
                    href="#"
                    @click.prevent="openEdit(item)"
                  >
                    <SolarIcon
                      name="pen-new-square"
                      class="user-action-icon"
                      :size="28"
                      color="var(--theme-default, #18a6e4)"
                      secondary-color="var(--theme-default, #18a6e4)"
                      :secondary-opacity="0.4"
                    />
                  </a>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>

  <!-- Modal Edit Devisi -->
  <div
    v-if="showModal"
    class="modal fade show d-block"
    tabindex="-1"
    style="background: rgba(0, 0, 0, 0.5)"
  >
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">Edit Devisi</h5>
          <button type="button" class="btn-close" aria-label="Tutup" @click="closeModal"></button>
        </div>
        <form @submit.prevent="submitForm">
          <div class="modal-body">
            <div class="mb-3">
              <label class="form-label" for="kode_devisi">Kode Devisi</label>
              <input id="kode_devisi" :value="editingKode" type="text" class="form-control" disabled />
            </div>
            <div class="mb-3">
              <label class="form-label" for="nama_devisi">
                Nama Devisi <span class="txt-danger">*</span>
              </label>
              <input
                id="nama_devisi"
                v-model.trim="form.NamaDevisi"
                type="text"
                class="form-control"
                maxlength="100"
              />
            </div>
            <div class="mb-1">
              <label class="form-label" for="nama_alias">Nama Alias</label>
              <input
                id="nama_alias"
                v-model.trim="form.NamaAlias"
                type="text"
                class="form-control"
                maxlength="100"
                placeholder="Opsional"
              />
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-light" @click="closeModal">Batal</button>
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

import { masterDataService } from '@/services/masterDataService'
import { canMasterDevisi } from '@/module/master/masterPermission'
import { parseBackendError } from '@/utils/errorParser'
import LoadingSpinner from '@/components/ui/LoadingSpinner.vue'
import type { MasterDevisiItem } from '@/types/master'

const items = ref<MasterDevisiItem[]>([])
const loading = ref(false)
const errorMessage = ref('')
const searchTerm = ref('')

const canEdit = computed(() => canMasterDevisi('koreksi'))
const colCount = computed(() => (canEdit.value ? 5 : 4))

const showModal = ref(false)
const submitting = ref(false)
const editingKode = ref('')
const form = reactive<{ NamaDevisi: string; NamaAlias: string }>({ NamaDevisi: '', NamaAlias: '' })

const filtered = computed(() => {
  const term = searchTerm.value.trim().toLowerCase()
  if (!term) return items.value
  return items.value.filter(
    (item) =>
      item.KodeDevisi.toLowerCase().includes(term) ||
      item.NamaDevisi.toLowerCase().includes(term) ||
      (item.NamaAlias ?? '').toLowerCase().includes(term)
  )
})

async function fetchList() {
  loading.value = true
  errorMessage.value = ''
  try {
    items.value = await masterDataService.getDevisi(true)
  } catch (error) {
    console.error('Gagal memuat data devisi:', error)
    errorMessage.value = 'Gagal memuat data devisi. Periksa koneksi ke server.'
  } finally {
    loading.value = false
  }
}

function openEdit(item: MasterDevisiItem) {
  editingKode.value = item.KodeDevisi
  form.NamaDevisi = item.NamaDevisi ?? ''
  form.NamaAlias = item.NamaAlias ?? ''
  showModal.value = true
}

function closeModal() {
  showModal.value = false
}

async function submitForm() {
  if (!form.NamaDevisi) {
    await Swal.fire({
      icon: 'warning',
      title: 'Data Belum Lengkap',
      text: 'Nama devisi wajib diisi.',
      confirmButtonColor: 'var(--theme-default)',
    })
    return
  }
  submitting.value = true
  try {
    await masterDataService.updateDevisi(editingKode.value, form.NamaDevisi, form.NamaAlias || null)
    showModal.value = false
    await Swal.fire({
      icon: 'success',
      title: 'Devisi diperbarui',
      confirmButtonColor: 'var(--theme-default)',
    })
    await fetchList()
  } catch (error) {
    console.error('Gagal menyimpan devisi:', error)
    showModal.value = false
    const parsed = parseBackendError(error, 'Gagal Menyimpan Devisi')
    await Swal.fire({
      icon: 'error',
      title: parsed.title,
      text: parsed.message,
      confirmButtonColor: 'var(--theme-default)',
    })
  } finally {
    submitting.value = false
  }
}

onMounted(fetchList)
</script>

<style scoped>
.user-actions {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.user-action-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 1px solid color-mix(in srgb, var(--theme-default, #18a6e4) 18%, #edf1f5);
  border-radius: 8px;
  background-color: color-mix(in srgb, var(--theme-default, #18a6e4) 5%, #fff);
  box-shadow: 0 3px 12px color-mix(in srgb, var(--theme-default, #18a6e4) 10%, transparent);
  line-height: 1;
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease,
    transform 0.2s ease;
}

.user-action-button:hover {
  border-color: var(--theme-default, #18a6e4);
  background-color: var(--theme-default, #18a6e4);
  box-shadow: 0 5px 14px color-mix(in srgb, var(--theme-default, #18a6e4) 28%, transparent);
  transform: translateY(-1px);
}

.user-action-button:focus-visible {
  outline: 2px solid var(--theme-default, #18a6e4);
  outline-offset: 2px;
}

.user-action-icon {
  display: block;
  flex: 0 0 auto;
}

.user-action-button:hover :deep(.user-action-icon) {
  color: #fff !important;
  --solar-secondary-color: #fff !important;
  --solar-secondary-opacity: 0.5 !important;
}
</style>
