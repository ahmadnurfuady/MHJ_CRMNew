<template>
  <MasterErpCrud
    title="Master Devisi"
    entity-label="Devisi"
    jenis="devisi"
    key-field="KodeDevisi"
    key-label="Kode Devisi"
    :key-max="5"
    flag-field="NonAktif"
    :fields="fields"
    :load="load"
    :can="canMasterDevisi"
  />
</template>

<script setup lang="ts">
import MasterErpCrud, { type MasterErpField } from '@/module/master/MasterErpCrud.vue'
import { canMasterDevisi } from '@/module/master/masterPermission'
import { masterDataService } from '@/services/masterDataService'

// Panjang maksimum mengikuti kolom dbo.dbdevisi.
const fields: MasterErpField[] = [
  { key: 'NamaDevisi', label: 'Nama Devisi', required: true, max: 50 },
  { key: 'NamaAlias', label: 'Nama Alias', max: 200 },
]

const load = async () => (await masterDataService.getDevisi(true, true)) as unknown as Record<string, unknown>[]
</script>
