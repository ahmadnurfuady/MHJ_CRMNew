<template>
  <Loader v-if="!loaderHide" />
  <RouterView />
  <SessionExpiredModal />
</template>
<script setup lang="ts">
import { defineAsyncComponent, onMounted, onBeforeUnmount, ref } from 'vue'
import { RouterView } from 'vue-router'
import { useAuthStore } from '@/store/auth'
import { useLayout } from '@/store/layout'

const Loader = defineAsyncComponent(() => import('@/components/layout/loader/Loader.vue'))
const SessionExpiredModal = defineAsyncComponent(
  () => import('@/components/shared/SessionExpiredModal.vue'),
)

// Pasang variabel tema klien (warna, radius) di semua halaman, termasuk login.
useLayout()
const authStore = useAuthStore()
const loaderHide = ref(false)
let loaderTimer: number | null = null

onMounted(() => {
  authStore.initSession()

  loaderTimer = window.setTimeout(() => {
    loaderHide.value = true
    loaderTimer = null
  }, 300)
})

onBeforeUnmount(() => {
  if (loaderTimer) {
    clearTimeout(loaderTimer)
  }
})
</script>
