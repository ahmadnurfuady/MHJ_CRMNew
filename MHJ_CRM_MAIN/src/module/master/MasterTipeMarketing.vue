<template>
  <MasterErpCrud
    title="Master Tipe Marketing"
    entity-label="Tipe Marketing"
    jenis="tipe"
    key-field="KodeTipeMarketing"
    key-label="Kode Tipe"
    :key-max="20"
    flag-field="nonaktif"
    :fields="fields"
    :load="load"
    :can="canMasterTipeMarketing"
  />
</template>

<script setup lang="ts">
import MasterErpCrud, { type MasterErpField } from '@/module/master/MasterErpCrud.vue'
import { canMasterTipeMarketing } from '@/module/master/masterPermission'
import { masterDataService } from '@/services/masterDataService'

// Panjang maksimum mengikuti kolom dbo.dbtipemarketing.
const fields: MasterErpField[] = [
  { key: 'namaTipeMarketing', label: 'Nama Tipe Marketing', required: true, max: 200 },
  { key: 'Keterangan', label: 'Keterangan', max: 500, textarea: true },
]

const load = async () => (await masterDataService.getTipeMarketing(true)) as unknown as Record<string, unknown>[]
</script>
