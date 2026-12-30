<script setup>
import { computed, ref, watch } from 'vue'
import { ArrowRight, ArrowUpRight } from 'lucide-vue-next'
import { aiToolTheme } from '../utils/aiTools'

const props = defineProps({
  tool: { type: Object, required: true },
})

const imageFailed = ref(false)
const initial = computed(() => Array.from(String(props.tool.name || 'AI').trim())[0]?.toUpperCase() || 'AI')
const theme = computed(() => aiToolTheme(props.tool.primaryCategory?.slug))
const categoryName = computed(() => props.tool.primaryCategory?.name || 'AI 工具')
const subLabels = computed(() =>
  (props.tool.categories || [])
    .filter((category) => category.parentId)
    .slice(0, 2),
)

watch(
  () => props.tool.logoUrl,
  () => {
    imageFailed.value = false
  },
)
</script>

<template>
  <RouterLink
    :to="`/ai-tools/${tool.slug}`"
    class="ai-tool-card"
    :style="{ '--theme-ink': theme.ink, '--theme-soft': theme.soft }"
    :aria-label="`查看 ${tool.name} 的详情`"
  >
    <div class="tool-card-top">
      <span class="tool-logo">
        <img
          v-if="tool.logoUrl && !imageFailed"
          :src="tool.logoUrl"
          :alt="`${tool.name} logo`"
          loading="lazy"
          decoding="async"
          referrerpolicy="no-referrer"
          @error="imageFailed = true"
        />
        <span v-else class="tool-logo-fallback">{{ initial }}</span>
      </span>
      <span class="tool-badge">{{ categoryName }}</span>
      <span class="tool-card-arrow"><ArrowUpRight :size="16" /></span>
    </div>

    <h3>{{ tool.name }}</h3>
    <p class="tool-summary">{{ tool.summary }}</p>

    <div class="tool-card-foot">
      <span v-if="subLabels.length" class="tool-subtags">
        <template v-for="(category, index) in subLabels" :key="category.id">
          <span v-if="index > 0" aria-hidden="true">·</span>
          #{{ category.name }}
        </template>
      </span>
      <span v-else class="tool-subtags">AI 工具</span>
      <span class="tool-more">查看详情 <ArrowRight :size="14" /></span>
    </div>
  </RouterLink>
</template>

<style scoped>
.ai-tool-card {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 226px;
  padding: 19px 19px 16px;
  overflow: hidden;
  border: 1px solid rgba(31, 43, 37, 0.08);
  border-radius: 20px;
  background:
    radial-gradient(circle at 100% 0%, var(--theme-soft), transparent 48%),
    #ffffff;
  color: var(--ink);
  box-shadow: 0 3px 14px rgba(31, 43, 37, 0.035);
  transition: transform 0.22s ease, box-shadow 0.22s ease, border-color 0.22s ease;
}

.ai-tool-card::after {
  content: '';
  position: absolute;
  left: 18px;
  right: 18px;
  bottom: 0;
  height: 3px;
  border-radius: 999px 999px 0 0;
  background: var(--theme-ink);
  opacity: 0;
  transition: opacity 0.22s ease;
}

.ai-tool-card:hover {
  transform: translateY(-4px);
  border-color: var(--theme-soft);
  box-shadow: 0 18px 38px rgba(23, 52, 44, 0.11);
}

.ai-tool-card:hover::after {
  opacity: 0.82;
}

.tool-card-top {
  display: flex;
  align-items: center;
  gap: 9px;
}

.tool-logo {
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  width: 54px;
  height: 54px;
  overflow: hidden;
  border: 1px solid rgba(31, 43, 37, 0.07);
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.95);
  box-shadow: 0 7px 18px rgba(31, 43, 37, 0.09);
}

.tool-logo img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.tool-logo-fallback {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  background: var(--theme-soft);
  color: var(--theme-ink);
  font-family: var(--serif);
  font-size: 24px;
  font-weight: 700;
}

.tool-badge {
  max-width: 112px;
  margin-left: auto;
  overflow: hidden;
  padding: 4px 9px;
  border-radius: 999px;
  background: var(--theme-soft);
  color: var(--theme-ink);
  font-size: 10px;
  font-weight: 700;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tool-card-arrow {
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.72);
  color: var(--theme-ink);
  transition: transform 0.22s ease, background 0.22s ease;
}

.ai-tool-card:hover .tool-card-arrow {
  transform: translate(2px, -2px);
  background: var(--theme-soft);
}

.ai-tool-card h3 {
  margin: 16px 0 5px;
  overflow: hidden;
  color: #1c2925;
  font-family: var(--sans);
  font-size: 18px;
  font-weight: 750;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tool-summary {
  display: -webkit-box;
  min-height: 43px;
  margin: 0;
  overflow: hidden;
  color: #5c6863;
  font-size: 12.5px;
  line-height: 1.72;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.tool-card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: auto;
  padding-top: 13px;
}

.tool-subtags {
  min-width: 0;
  overflow: hidden;
  color: #87928e;
  font-size: 10.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tool-subtags span {
  margin: 0 3px;
  opacity: 0.55;
}

.tool-more {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: var(--theme-ink);
  font-size: 11px;
  font-weight: 700;
  transition: gap 0.18s ease;
}

.ai-tool-card:hover .tool-more {
  gap: 6px;
}

@media (max-width: 420px) {
  .ai-tool-card {
    min-height: 214px;
  }
  .tool-badge {
    max-width: 95px;
  }
}
</style>
