<template>
  <MasterErpCrud
    title="Master Cabang"
    entity-label="Cabang"
    jenis="cabang"
    key-field="KodeCabang"
    key-label="Kode Cabang"
    :key-max="20"
    flag-field="Nonaktif"
    :fields="fields"
    :load="load"
    :can="canMasterCabang"
  />
</template>

<script setup lang="ts">
import MasterErpCrud, { type MasterErpField } from '@/module/master/MasterErpCrud.vue'
import { canMasterCabang } from '@/module/master/masterPermission'
import { masterDataService } from '@/services/masterDataService'

// Panjang maksimum mengikuti kolom dbo.dbCabang.
const fields: MasterErpField[] = [
  { key: 'NamaCabang', label: 'Nama Cabang', required: true, max: 100 },
  { key: 'NamaAlias', label: 'Nama Alias', max: 250 },
]

const load = async () => (await masterDataService.getCabang(true, true)) as unknown as Record<string, unknown>[]
</script>
