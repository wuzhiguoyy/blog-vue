<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { ArrowRight, Hash, Layers, RefreshCw } from 'lucide-vue-next'
import { contentApi } from '../api'

const props = defineProps({
  kind: { type: String, default: 'categories' },
})

const items = ref([])
const loading = ref(true)
const error = ref('')

const isCategories = computed(() => props.kind === 'categories')

async function load() {
  loading.value = true
  error.value = ''
  try {
    items.value = isCategories.value ? await contentApi.categories() : await contentApi.tags()
  } catch (err) {
    error.value = err.message
  } finally {
    loading.value = false
  }
}

watch(() => props.kind, load)
onMounted(load)
</script>

<template>
  <div class="container page taxonomy-page">
    <header class="page-heading">
      <span class="eyebrow">{{ isCategories ? 'CATEGORIES' : 'TAGS' }}</span>
      <h1 class="page-title">{{ isCategories ? '按分类浏览' : '按标签浏览' }}</h1>
      <p class="page-lead">
        {{ isCategories ? '每个分类是一条小小的路径，沿着它读下去，会看到相近的思考。' : '标签像散落在文章里的线索，点一个词，看看它会把你带到哪里。' }}
      </p>
    </header>

    <div v-if="loading" class="taxonomy-skeleton">
      <div v-for="item in 6" :key="item" class="skeleton" style="height: 135px"></div>
    </div>

    <div v-else-if="error" class="state surface">
      <span class="state-icon"><RefreshCw :size="21" /></span>
      <strong>内容加载失败</strong>
      <p>{{ error }}</p>
      <button class="btn btn-outline btn-sm" @click="load">重试</button>
    </div>

    <div v-else-if="!items.length" class="state surface">
      <span class="state-icon"><Layers :size="22" /></span>
      <strong>{{ isCategories ? '还没有分类' : '还没有标签' }}</strong>
      <p>内容正在整理中，稍后再来看看。</p>
    </div>

    <template v-else-if="isCategories">
      <div class="category-grid">
        <RouterLink
          v-for="(category, index) in items"
          :key="category.id"
          :to="{ path: '/articles', query: { categorySlug: category.slug } }"
          class="category-card"
        >
          <span class="category-no">{{ String(index + 1).padStart(2, '0') }}</span>
          <div class="category-card-body">
            <h2>{{ category.name }}</h2>
            <p>{{ category.description || '一些与这个词有关的文章。' }}</p>
            <span class="category-count">{{ category.articleCount }} 篇文章</span>
          </div>
          <span class="category-arrow"><ArrowRight :size="18" /></span>
        </RouterLink>
      </div>
    </template>

    <template v-else>
      <div class="tag-board surface">
        <RouterLink
          v-for="tag in items"
          :key="tag.id"
          :to="{ path: '/articles', query: { tagSlug: tag.slug } }"
          class="tag-item"
        >
          <span class="tag-mark"><Hash :size="14" /></span>
          <span class="tag-name">{{ tag.name }}</span>
          <span class="tag-count">{{ tag.articleCount }}</span>
        </RouterLink>
      </div>
    </template>
  </div>
</template>

<style scoped>
.taxonomy-skeleton {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}
.category-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}
.category-card {
  position: relative;
  display: flex;
  gap: 18px;
  min-height: 170px;
  padding: 24px 24px 21px;
  border: 1px solid var(--line);
  border-radius: 18px;
  background: rgba(255, 253, 248, 0.7);
  overflow: hidden;
  transition: all 0.25s ease;
}
.category-card::after {
  content: '';
  position: absolute;
  right: -32px;
  bottom: -50px;
  width: 140px;
  height: 140px;
  border-radius: 50%;
  background: rgba(30, 77, 69, 0.045);
  transition: transform 0.3s ease;
}
.category-card:hover {
  border-color: rgba(30, 77, 69, 0.24);
  transform: translateY(-3px);
  box-shadow: var(--shadow);
}
.category-card:hover::after {
  transform: scale(1.25);
}
.category-no {
  color: var(--accent);
  font-family: Georgia, serif;
  font-size: 26px;
  line-height: 1.1;
  flex-shrink: 0;
}
.category-card-body {
  position: relative;
  z-index: 1;
  min-width: 0;
}
.category-card h2 {
  margin: 0 0 7px;
  font-family: var(--serif);
  font-size: 23px;
}
.category-card p {
  margin: 0 0 14px;
  max-width: 300px;
  color: var(--ink-soft);
  font-size: 12px;
  line-height: 1.8;
}
.category-count {
  color: var(--muted);
  font-size: 11px;
}
.category-arrow {
  position: absolute;
  right: 22px;
  bottom: 20px;
  color: var(--green);
  opacity: 0.55;
}
.tag-board {
  padding: 30px;
  display: flex;
  flex-wrap: wrap;
  gap: 11px;
}
.tag-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 9px 13px 9px 10px;
  border: 1px solid var(--line);
  border-radius: 11px;
  background: rgba(255, 255, 255, 0.3);
  transition: all 0.2s;
}
.tag-item:hover {
  border-color: var(--green);
  background: rgba(30, 77, 69, 0.06);
}
.tag-mark {
  color: var(--accent);
  display: inline-flex;
}
.tag-name {
  font-family: var(--serif);
  font-size: 17px;
}
.tag-count {
  display: inline-grid;
  place-items: center;
  min-width: 20px;
  height: 20px;
  padding: 0 5px;
  border-radius: 999px;
  background: rgba(30, 77, 69, 0.07);
  color: var(--green);
  font-family: Georgia, serif;
  font-size: 11px;
}
@media (max-width: 800px) {
  .category-grid,
  .taxonomy-skeleton {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 600px) {
  .category-card {
    padding: 20px 18px;
    min-height: 150px;
    gap: 12px;
  }
  .category-no {
    font-size: 22px;
  }
  .category-card h2 {
    font-size: 21px;
  }
  .tag-board {
    padding: 19px;
    gap: 8px;
  }
}
</style>
