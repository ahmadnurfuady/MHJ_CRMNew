<template>
  <span class="product-image" role="img" :aria-label="`Gambar ${name}`">
    <img v-if="imageUrl && !failed" :src="imageUrl" :alt="name" @error="failed = true" />
    <svg v-else viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect x="9" y="16" width="30" height="24" rx="3" stroke="currentColor" stroke-width="2" />
      <path d="M18 16v-5a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v5M9 26h30M21 23v6h6v-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
    </svg>
  </span>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'

const props = defineProps<{ name: string; imageUrl?: string | null }>()
const failed = ref(false)
watch(() => props.imageUrl, () => { failed.value = false })
</script>

<style scoped>
.product-image {
  display: inline-flex;
  width: 48px;
  height: 48px;
  flex: 0 0 48px;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 1px solid #dce7ef;
  border-radius: 9px;
  color: #7b9ab0;
  background: #f1f7fa;
}
.product-image img { width: 100%; height: 100%; object-fit: contain; }
.product-image svg { width: 32px; height: 32px; }
</style>
