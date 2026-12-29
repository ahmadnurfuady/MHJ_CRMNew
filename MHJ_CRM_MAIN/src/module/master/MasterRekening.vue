<template>
  <MasterErpCrud
    title="Rekening Perusahaan"
    entity-label="Rekening"
    jenis="rekening"
    key-field="KodeRekening"
    key-label="Kode Rekening"
    :key-max="20"
    flag-field="NonAktif"
    :fields="fields"
    :load="load"
    :can="canMasterRekening"
  >
    <template #status-extra="{ item }">
      <span v-if="isUtama(item)" class="badge badge-light-primary ms-1">Utama</span>
    </template>
    <template #row-actions="{ item, reload, active }">
      <button
        v-if="active && !isUtama(item) && canMasterRekening('koreksi')"
        type="button"
        class="btn btn-sm btn-outline-primary"
        title="Rekening utama dipakai di Surat Pesanan & dokumen proyek"
        @click="jadikanUtama(item, reload)"
      >
        Jadikan Utama
      </button>
    </template>
  </MasterErpCrud>
</template>

<script setup lang="ts">
import Swal from 'sweetalert2'
import MasterErpCrud, { type MasterErpField } from '@/module/master/MasterErpCrud.vue'
import { canMasterRekening } from '@/module/master/masterPermission'
import { masterDataService } from '@/services/masterDataService'
import { parseBackendError } from '@/utils/errorParser'

// Panjang maksimum mengikuti kolom dbo.dbRekeningPerusahaan.
const fields: MasterErpField[] = [
  { key: 'NamaBank', label: 'Nama Bank / Cabang', required: true, max: 100 },
  { key: 'NoRekening', label: 'No. Rekening', required: true, max: 50 },
  { key: 'AtasNama', label: 'Atas Nama', required: true, max: 150 },
  { key: 'Keterangan', label: 'Keterangan', max: 250 },
]

const load = async () =>
  (await masterDataService.getRekening(true)) as unknown as Record<string, unknown>[]

function isUtama(item: Record<string, unknown>): boolean {
  const v = item.Utama
  return v === true || v === 1 || v === '1'
}

async function jadikanUtama(item: Record<string, unknown>, reload: () => Promise<void>) {
  try {
    await masterDataService.setRekeningUtama(String(item.KodeRekening))
    await reload()
    await Swal.fire({ icon: 'success', title: 'Rekening utama diatur', timer: 1500, showConfirmButton: false })
  } catch (error) {
    const parsed = parseBackendError(error, 'Gagal Mengatur Rekening Utama')
    await Swal.fire({ icon: 'error', title: parsed.title, text: parsed.message, confirmButtonColor: 'var(--theme-default)' })
  }
}
</script>
