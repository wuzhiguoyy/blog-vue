<script setup>
import { computed } from 'vue'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'

const props = defineProps({
  page: { type: String, default: '1' },
  totalPages: { type: String, default: '0' },
})
const emit = defineEmits(['change'])

const current = computed(() => Math.max(1, Number(props.page) || 1))
const total = computed(() => Math.max(0, Number(props.totalPages) || 0))
const pages = computed(() => {
  const result = []
  if (total.value <= 0) return result
  const start = Math.max(1, current.value - 2)
  const end = Math.min(total.value, current.value + 2)
  for (let i = start; i <= end; i++) result.push(i)
  return result
})

function go(page) {
  if (page < 1 || page > total.value || page === current.value) return
  emit('change', page)
}
</script>

<template>
  <div v-if="total > 1" class="pagination">
    <button class="page-btn" :disabled="current <= 1" @click="go(current - 1)" aria-label="上一页">
      <ChevronLeft :size="16" />
    </button>
    <button
      v-for="item in pages"
      :key="item"
      class="page-btn"
      :class="{ active: item === current }"
      @click="go(item)"
    >
      {{ item }}
    </button>
    <button class="page-btn" :disabled="current >= total" @click="go(current + 1)" aria-label="下一页">
      <ChevronRight :size="16" />
    </button>
    <span class="page-total">共 {{ total }} 页</span>
  </div>
</template>

<style scoped>
.pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 7px;
  margin: 36px 0 0;
  flex-wrap: wrap;
}
.page-btn {
  min-width: 34px;
  height: 34px;
  padding: 0 8px;
  display: inline-grid;
  place-items: center;
  border: 1px solid var(--line);
  border-radius: 9px;
  background: transparent;
  color: var(--ink-soft);
  transition: all 0.18s;
}
.page-btn:hover:not(:disabled) {
  border-color: var(--green);
  color: var(--green);
}
.page-btn.active {
  background: var(--green);
  border-color: var(--green);
  color: #f8f4ea;
}
.page-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}
.page-total {
  margin-left: 5px;
  font-size: 12px;
  color: var(--muted);
}
</style>
