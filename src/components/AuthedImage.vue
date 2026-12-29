<script setup>
import { onBeforeUnmount, ref, watch } from 'vue'
import { fileApi } from '../api'

const props = defineProps({
  fileId: { type: String, required: true },
  alt: { type: String, default: '图片' },
})

const src = ref('')
const loading = ref(false)
const failed = ref(false)

function release() {
  if (src.value) {
    URL.revokeObjectURL(src.value)
    src.value = ''
  }
}

async function load() {
  release()
  loading.value = true
  failed.value = false
  try {
    const blob = await fileApi.mediaBlob(props.fileId)
    src.value = URL.createObjectURL(blob)
  } catch (error) {
    failed.value = true
  } finally {
    loading.value = false
  }
}

watch(() => props.fileId, load, { immediate: true })
onBeforeUnmount(release)
</script>

<template>
  <span class="authed-image">
    <img v-if="src" :src="src" :alt="alt" />
    <span v-else-if="loading" class="authed-image-placeholder">图片加载中…</span>
    <span v-else-if="failed" class="authed-image-placeholder">图片不可用</span>
  </span>
</template>

<style scoped>
.authed-image {
  display: block;
  overflow: hidden;
  background: rgba(30, 77, 69, 0.06);
}
.authed-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.authed-image-placeholder {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  min-height: 70px;
  color: var(--muted);
  font-size: 11px;
}
</style>
