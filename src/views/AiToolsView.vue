<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowRight,
  Bot,
  BrainCircuit,
  Briefcase,
  Clapperboard,
  Code2,
  GraduationCap,
  Grid2X2,
  Image,
  Layers3,
  MessageCircle,
  Music2,
  Palette,
  PenLine,
  RefreshCw,
  ScanLine,
  Search,
  SearchX,
  Sparkles,
  X,
} from 'lucide-vue-next'
import { aiToolApi } from '../api'
import AiToolCard from '../components/AiToolCard.vue'
import AppPagination from '../components/AppPagination.vue'
import { aiToolTheme, formatToolCount } from '../utils/aiTools'
import { setPageSeo } from '../utils/seo'

const PAGE_SIZE = 24
const QUICK_TERMS = ['AI写作', 'AI视频', 'PPT', '论文', 'AI面试', 'AI设计']

const CATEGORY_ICONS = {
  'ai-writing': PenLine,
  'ai-image': Image,
  'ai-video': Clapperboard,
  'ai-office': Briefcase,
  'ai-developer': Code2,
  'ai-agent': Bot,
  'ai-chat': MessageCircle,
  'ai-audio': Music2,
  'ai-design': Palette,
  'ai-model': BrainCircuit,
  'ai-learning': GraduationCap,
  'ai-search': Search,
  'ai-content-check': ScanLine,
  'ai-apps': Grid2X2,
}

const route = useRoute()
const router = useRouter()

const categories = ref([])
const metaLoading = ref(true)
const metaError = ref('')
const libraryTotal = ref(0)
const result = ref({ records: [], total: '0', page: '1', pageSize: String(PAGE_SIZE), totalPages: '0' })
const loading = ref(true)
const error = ref('')
const loginRequired = ref(false)
const loginMessage = ref('')
const keywordInput = ref('')
const keyword = ref('')
const selectedCategorySlug = ref('')
const brokenLogos = reactive(new Set())

const categoryMap = computed(() => {
  const map = new Map()
  for (const top of categories.value) {
    map.set(top.slug, { ...top, topSlug: top.slug })
    for (const child of top.children || []) map.set(child.slug, { ...child, topSlug: top.slug })
  }
  return map
})
const selectedCategory = computed(() => categoryMap.value.get(selectedCategorySlug.value) || null)
const activeTop = computed(() => {
  const node = selectedCategory.value
  if (!node) return null
  return categories.value.find((item) => item.slug === node.topSlug) || null
})
const selectedChild = computed(() =>
  selectedCategory.value?.parentId ? selectedCategory.value : null,
)
const subCategoryCount = computed(() =>
  categories.value.reduce((sum, item) => sum + (item.children?.length || 0), 0),
)
const unknownCategory = computed(
  () => Boolean(selectedCategorySlug.value) && !metaLoading.value && !selectedCategory.value && categories.value.length > 0,
)
const resultsTitle = computed(() => {
  if (unknownCategory.value) return '未找到这个分类'
  if (keyword.value) {
    return selectedCategory.value
      ? `${selectedCategory.value.name} · 搜索“${keyword.value}”`
      : `搜索“${keyword.value}”`
  }
  return selectedCategory.value?.name || '全部 AI 工具'
})
const resultsDescription = computed(() => {
  if (unknownCategory.value) return '这个分类可能已经调整或下线，试试清除筛选，从全部工具重新开始。'
  if (keyword.value) return '结合工具名称、简介与使用场景为你匹配，结果会随着关键词变化。'
  if (activeTop.value) {
    return activeTop.value.description || '按使用场景挑选这一类的 AI 工具，找到适合你的那一款。'
  }
  return '按使用场景浏览精选工具，或直接搜索你正在寻找的能力。'
})

function queryValue(name) {
  return typeof route.query[name] === 'string' ? route.query[name] : ''
}

function categoryIcon(slug) {
  return CATEGORY_ICONS[slug] || Sparkles
}

function categoryTheme(slug) {
  return aiToolTheme(slug)
}

function markLogoFailed(id) {
  brokenLogos.add(id)
}

function updateQuery(patch) {
  const next = { ...route.query, ...patch }
  const clean = {}
  for (const [key, value] of Object.entries(next)) {
    if (value === undefined || value === null || value === '') continue
    if (key === 'page' && String(value) === '1') continue
    clean[key] = String(value)
  }
  router.replace({ path: '/ai-tools', query: clean })
}

function submitSearch() {
  const value = keywordInput.value.trim()
  updateQuery({ q: value || undefined, page: '1' })
}

function quickSearch(term) {
  keywordInput.value = term
  updateQuery({ q: term, page: '1' })
}

function clearKeyword() {
  keywordInput.value = ''
  updateQuery({ q: undefined, page: '1' })
}

function selectCategory(slug) {
  updateQuery({ category: slug || undefined, page: '1' })
}

function clearFilters() {
  keywordInput.value = ''
  router.replace({ path: '/ai-tools' })
}

function changePage(page) {
  updateQuery({ page: String(page) })
}

function applyListSeo() {
  const currentCategory = selectedCategory.value
  const currentKeyword = keyword.value
  const page = Math.max(1, Number(route.query.page) || 1)
  let titleCore = 'AI 工具库'
  let description =
    '浏览吴哥博客 AI 工具库，按 AI 写作、AI 图像、AI 视频、AI 办公、AI 开发等场景发现实用工具，提供简介、分类与官网入口。'

  if (currentKeyword) {
    titleCore = `搜索“${currentKeyword}”的 AI 工具`
    description = `在吴哥博客 AI 工具库中搜索“${currentKeyword}”，按名称、简介与使用场景快速找到相关工具，查看分类和官网入口。`
  } else if (currentCategory) {
    titleCore = `${currentCategory.name} AI 工具`
    description = `浏览吴哥博客 AI 工具库中的“${currentCategory.name}”分类，查找相关 AI 工具，查看简介、细分方向和官网入口。`
  } else if (unknownCategory.value) {
    titleCore = '未找到匹配的 AI 工具分类'
    description = '这个 AI 工具分类可能已经调整或下线，返回吴哥博客 AI 工具库，从全部工具重新开始探索。'
  }
  if (page > 1) description += ` 当前为第 ${page} 页。`

  let path = '/ai-tools'
  if (currentCategory && !currentKeyword && !unknownCategory.value) {
    path += `?category=${encodeURIComponent(currentCategory.slug)}`
  }
  setPageSeo({
    title: `${titleCore} - 吴哥博客 | 实用 AI 工具导航`,
    description,
    path,
    noindex: Boolean(currentKeyword || unknownCategory.value),
  })
}

async function loadTools() {
  loading.value = true
  error.value = ''
  loginRequired.value = false
  loginMessage.value = ''
  brokenLogos.clear()
  try {
    const data = await aiToolApi.list({
      page: queryValue('page') || '1',
      pageSize: String(PAGE_SIZE),
      categorySlug: selectedCategorySlug.value || undefined,
      keyword: keyword.value || undefined,
    })
    result.value = data
  } catch (err) {
    if (err.status === 403 && String(err.message || '').includes('登录')) {
      loginRequired.value = true
      loginMessage.value = err.message
    } else {
      error.value = err.message
    }
  } finally {
    loading.value = false
    applyListSeo()
  }
}

async function loadMeta() {
  metaLoading.value = true
  metaError.value = ''
  try {
    const [categoryData, summary] = await Promise.all([
      aiToolApi.categories(),
      aiToolApi.list({ page: '1', pageSize: '1' }),
    ])
    categories.value = categoryData || []
    libraryTotal.value = Number(summary.total) || 0
  } catch (err) {
    metaError.value = err.message
  } finally {
    metaLoading.value = false
    applyListSeo()
  }
}

watch(
  () => route.query,
  () => {
    keyword.value = queryValue('q').trim()
    keywordInput.value = keyword.value
    selectedCategorySlug.value = queryValue('category')
    loadTools()
  },
  { immediate: true, deep: true },
)

onMounted(loadMeta)
</script>

<template>
  <div class="ai-directory-page">
    <section class="ai-directory-hero">
      <span class="hero-orb hero-orb-one" aria-hidden="true"></span>
      <span class="hero-orb hero-orb-two" aria-hidden="true"></span>
      <div class="container hero-inner">
        <div class="hero-top">
          <div class="hero-copy">
            <span class="hero-kicker"><Sparkles :size="13" /> AI TOOLS DIRECTORY</span>
            <h1>让好想法，遇到<br /><em>趁手的 AI 工具。</em></h1>
            <p>从写作、图像到编程与办公，帮你整理值得尝试的工具。少一点选择焦虑，多一点高效创造。</p>
          </div>
          <div class="hero-stats" aria-label="AI 工具库数据">
            <div class="hero-stat">
              <strong>{{ metaLoading ? '—' : formatToolCount(libraryTotal) }}</strong>
              <span>收录工具</span>
            </div>
            <div class="hero-stat">
              <strong>{{ metaLoading ? '—' : categories.length }}</strong>
              <span>一级分类</span>
            </div>
            <div class="hero-stat">
              <strong>{{ metaLoading ? '—' : formatToolCount(subCategoryCount) }}</strong>
              <span>细分方向</span>
            </div>
          </div>
        </div>

        <form class="hero-search" role="search" @submit.prevent="submitSearch">
          <Search :size="21" aria-hidden="true" />
          <input
            v-model="keywordInput"
            type="search"
            maxlength="60"
            placeholder="搜索工具名称、用途或场景，例如：论文、PPT、视频…"
            aria-label="搜索 AI 工具"
          />
          <button
            v-if="keywordInput"
            type="button"
            class="hero-search-clear"
            aria-label="清除搜索关键词"
            @click="clearKeyword"
          >
            <X :size="17" />
          </button>
          <button type="submit" class="hero-search-submit">搜索工具 <ArrowRight :size="16" /></button>
        </form>

        <div class="hero-suggestions">
          <span>试试搜索</span>
          <button
            v-for="term in QUICK_TERMS"
            :key="term"
            type="button"
            :class="{ active: keyword === term }"
            @click="quickSearch(term)"
          >
            {{ term }}
          </button>
        </div>
      </div>
    </section>

    <div id="ai-tool-results" class="container directory-layout">
      <aside class="ai-category-panel" aria-label="AI 工具分类">
        <div class="sidebar-heading">
          <span class="sidebar-kicker">EXPLORE</span>
          <h2>探索分类</h2>
        </div>

        <div v-if="metaLoading" class="category-loading" aria-hidden="true">
          <div v-for="index in 8" :key="index" class="skeleton category-skeleton"></div>
        </div>

        <div v-else-if="metaError && !categories.length" class="sidebar-error">
          <p>分类暂时没有加载出来</p>
          <button type="button" class="btn btn-outline btn-sm" @click="loadMeta">
            <RefreshCw :size="13" /> 重新加载
          </button>
        </div>

        <template v-else>
          <nav class="category-nav">
            <button
              type="button"
              class="category-link category-link-all"
              :class="{ active: !selectedCategorySlug }"
              :aria-pressed="!selectedCategorySlug"
              @click="selectCategory('')"
            >
              <span class="category-icon"><Layers3 :size="17" /></span>
              <span class="category-label">全部工具</span>
              <span class="category-count">{{ formatToolCount(libraryTotal) }}</span>
            </button>
            <button
              v-for="category in categories"
              :key="category.id"
              type="button"
              class="category-link"
              :class="{ active: activeTop?.slug === category.slug }"
              :style="{
                '--cat-ink': categoryTheme(category.slug).ink,
                '--cat-soft': categoryTheme(category.slug).soft,
              }"
              :aria-pressed="activeTop?.slug === category.slug"
              @click="selectCategory(category.slug)"
            >
              <span class="category-icon">
                <component :is="categoryIcon(category.slug)" :size="17" />
              </span>
              <span class="category-label">{{ category.name }}</span>
              <span class="category-count">{{ category.toolCount }}</span>
            </button>
          </nav>

          <div class="sidebar-tip">
            <span class="sidebar-tip-icon"><Sparkles :size="16" /></span>
            <div>
              <strong>每天发现一点新工具</strong>
              <p>按场景逛逛，或直接搜索你的需求。</p>
            </div>
          </div>
        </template>
      </aside>

      <main class="ai-results">
        <header class="results-header">
          <div>
            <span class="results-kicker">
              {{ activeTop ? (selectedChild ? '细分方向' : 'AI 分类') : keyword ? 'SEARCH RESULT' : 'ALL AI TOOLS' }}
            </span>
            <h2>{{ resultsTitle }}</h2>
            <p>{{ resultsDescription }}</p>
          </div>
          <div class="result-count" aria-live="polite">
            <strong>{{ loading ? '···' : formatToolCount(result.total) }}</strong>
            <span>款工具</span>
          </div>
        </header>

        <div v-if="activeTop?.children?.length" class="sub-filters" aria-label="细分方向筛选">
          <span class="sub-filters-label">细分方向</span>
          <button
            type="button"
            class="sub-chip"
            :class="{ active: !selectedChild }"
            :aria-pressed="!selectedChild"
            @click="selectCategory(activeTop.slug)"
          >
            全部 <small>{{ activeTop.toolCount }}</small>
          </button>
          <button
            v-for="child in activeTop.children"
            :key="child.id"
            type="button"
            class="sub-chip"
            :class="{ active: selectedChild?.slug === child.slug }"
            :aria-pressed="selectedChild?.slug === child.slug"
            @click="selectCategory(child.slug)"
          >
            {{ child.name }} <small>{{ child.toolCount }}</small>
          </button>
        </div>

        <div v-if="loading" class="tools-grid" aria-busy="true" aria-label="正在加载工具">
          <div v-for="index in 9" :key="index" class="tool-skeleton">
            <div class="skeleton skeleton-logo"></div>
            <div class="skeleton skeleton-title"></div>
            <div class="skeleton skeleton-line"></div>
            <div class="skeleton skeleton-line short"></div>
            <div class="skeleton skeleton-foot"></div>
          </div>
        </div>

        <div v-else-if="loginRequired" class="state surface directory-state">
          <span class="state-icon"><SearchX :size="22" /></span>
          <strong>登录后继续查看</strong>
          <p>{{ loginMessage }}</p>
          <RouterLink :to="{ path: '/login', query: { redirect: route.fullPath } }" class="btn btn-primary btn-sm">去登录</RouterLink>
        </div>

        <div v-else-if="error" class="state surface directory-state">
          <span class="state-icon"><RefreshCw :size="22" /></span>
          <strong>工具列表暂时没有加载出来</strong>
          <p>{{ error }}</p>
          <button type="button" class="btn btn-outline btn-sm" @click="loadTools">重新加载</button>
        </div>

        <div v-else-if="!result.records?.length" class="state surface directory-state">
          <span class="state-icon"><SearchX :size="22" /></span>
          <strong>{{ unknownCategory ? '没有找到这个分类' : '没有找到匹配的工具' }}</strong>
          <p>换个关键词，或者回到全部工具，继续发现适合你的那一款。</p>
          <button type="button" class="btn btn-outline btn-sm" @click="clearFilters">清除筛选，查看全部</button>
        </div>

        <template v-else>
          <div class="tools-grid">
            <AiToolCard v-for="tool in result.records" :key="tool.id" :tool="tool" />
          </div>
          <AppPagination :page="result.page" :total-pages="result.totalPages" @change="changePage" />
        </template>

        <p class="directory-footnote">
          工具信息来自公开目录整理，功能、价格与可用地区以各自官网的最新说明为准。
        </p>
      </main>
    </div>
  </div>
</template>

<style scoped>
.ai-directory-page {
  min-height: 70vh;
  padding-bottom: 56px;
  background: linear-gradient(180deg, #eef3f0 0, #f5f6f8 480px, var(--paper) 100%);
}

.ai-directory-hero {
  position: relative;
  overflow: hidden;
  padding: 52px 0 43px;
  color: #f8f5ed;
  background:
    radial-gradient(circle at 87% 4%, rgba(246, 154, 105, 0.31), transparent 29%),
    radial-gradient(circle at 5% 100%, rgba(61, 189, 159, 0.25), transparent 31%),
    linear-gradient(132deg, #102d29 0%, #143e36 47%, #1c5448 100%);
}

.ai-directory-hero::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0.1;
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.45) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.45) 1px, transparent 1px);
  background-size: 62px 62px;
  mask-image: linear-gradient(90deg, #000 0, transparent 73%);
}

.hero-orb {
  position: absolute;
  pointer-events: none;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 50%;
}

.hero-orb-one {
  width: 480px;
  height: 480px;
  top: -260px;
  right: -80px;
}

.hero-orb-two {
  width: 280px;
  height: 280px;
  top: -150px;
  right: 2px;
}

.hero-inner {
  position: relative;
  z-index: 1;
}

.hero-top {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 36px;
}

.hero-copy {
  max-width: 710px;
}

.hero-kicker {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: #f6c99d;
  font-size: 10.5px;
  font-weight: 750;
  letter-spacing: 0.19em;
}

.hero-copy h1 {
  margin: 15px 0 16px;
  font-family: var(--serif);
  font-size: clamp(34px, 4.6vw, 54px);
  font-weight: 700;
  line-height: 1.25;
  letter-spacing: -0.005em;
  text-wrap: balance;
}

.hero-copy h1 em {
  position: relative;
  color: #ffd0a5;
  font-style: normal;
}

.hero-copy h1 em::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 1px;
  height: 7px;
  border-radius: 99px;
  background: rgba(244, 153, 98, 0.28);
  z-index: -1;
}

.hero-copy p {
  max-width: 590px;
  margin: 0;
  color: rgba(238, 247, 241, 0.74);
  font-size: 14px;
  line-height: 1.9;
}

.hero-stats {
  flex: 0 0 auto;
  display: flex;
  padding: 8px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 22px;
  background: rgba(255, 255, 255, 0.075);
  box-shadow: 0 16px 36px rgba(2, 16, 13, 0.13);
  backdrop-filter: blur(12px);
}

.hero-stat {
  min-width: 95px;
  padding: 12px 17px;
  text-align: left;
}

.hero-stat + .hero-stat {
  border-left: 1px solid rgba(255, 255, 255, 0.13);
}

.hero-stat strong {
  display: block;
  color: #fffdf6;
  font-family: var(--serif);
  font-size: 26px;
  font-weight: 700;
  line-height: 1.25;
  letter-spacing: -0.02em;
}

.hero-stat span {
  display: block;
  margin-top: 5px;
  color: rgba(232, 246, 239, 0.67);
  font-size: 10.5px;
  letter-spacing: 0.04em;
  white-space: nowrap;
}

.hero-search {
  display: flex;
  align-items: center;
  gap: 11px;
  width: min(820px, 100%);
  margin-top: 29px;
  padding: 8px 9px 8px 19px;
  border: 1px solid rgba(255, 255, 255, 0.52);
  border-radius: 18px;
  background: #fffdf8;
  color: #788983;
  box-shadow: 0 20px 38px rgba(4, 19, 16, 0.24);
}

.hero-search:focus-within {
  box-shadow: 0 20px 38px rgba(4, 19, 16, 0.24), 0 0 0 4px rgba(255, 204, 158, 0.24);
}

.hero-search input {
  flex: 1;
  min-width: 0;
  height: 43px;
  border: 0;
  outline: 0;
  background: transparent;
  color: #1c332d;
  font-size: 14.5px;
}

.hero-search input::placeholder {
  color: #97a59f;
}

.hero-search input::-webkit-search-cancel-button {
  display: none;
}

.hero-search-clear {
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  width: 29px;
  height: 29px;
  border: 0;
  border-radius: 50%;
  background: #edf2ef;
  color: #6f817a;
}

.hero-search-clear:hover {
  background: #e3ece7;
  color: var(--green);
}

.hero-search-submit {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 43px;
  padding: 0 20px;
  border: 0;
  border-radius: 12px;
  background: var(--green);
  color: #fffdf5;
  font-size: 12.5px;
  font-weight: 700;
  white-space: nowrap;
  box-shadow: 0 8px 18px rgba(30, 107, 89, 0.22);
  transition: background 0.18s ease, transform 0.18s ease;
}

.hero-search-submit:hover {
  background: #164e43;
  transform: translateY(-1px);
}

.hero-suggestions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px 14px;
  margin-top: 14px;
  color: rgba(233, 245, 239, 0.61);
  font-size: 11.5px;
}

.hero-suggestions > span {
  margin-right: 1px;
  color: rgba(233, 245, 239, 0.45);
}

.hero-suggestions button {
  padding: 1px 0;
  border: 0;
  border-bottom: 1px dashed rgba(255, 213, 174, 0.42);
  background: transparent;
  color: #f5d0ab;
  font-size: 11.5px;
  transition: color 0.18s ease, border-color 0.18s ease;
}

.hero-suggestions button:hover,
.hero-suggestions button.active {
  color: #fff3de;
  border-color: #fff3de;
}

.directory-layout {
  display: grid;
  grid-template-columns: 236px minmax(0, 1fr);
  align-items: start;
  gap: 24px;
  padding-top: 31px;
}

.ai-category-panel {
  position: sticky;
  top: 96px;
  min-width: 0;
  max-height: calc(100vh - 112px);
  padding: 19px 13px 14px;
  overflow: auto;
  border: 1px solid var(--line);
  border-radius: 22px;
  background: #fff;
  box-shadow: 0 12px 32px rgba(25, 45, 40, 0.05);
  scrollbar-width: thin;
}

.sidebar-heading {
  padding: 0 8px;
}

.sidebar-kicker {
  display: block;
  color: var(--accent-dark);
  font-size: 9px;
  font-weight: 750;
  letter-spacing: 0.18em;
}

.sidebar-heading h2 {
  margin: 2px 0 14px;
  font-family: var(--serif);
  font-size: 21px;
  line-height: 1.4;
}

.category-nav {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.category-link {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 7px 8px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: #43514c;
  font-size: 12.5px;
  text-align: left;
  transition: background 0.18s ease, color 0.18s ease, box-shadow 0.18s ease;
}

.category-link-all {
  --cat-ink: var(--green);
  --cat-soft: var(--green-soft);
}

.category-link:hover {
  background: var(--cat-soft);
  color: var(--cat-ink);
}

.category-link.active {
  background: var(--green);
  color: #f9f7ef;
  box-shadow: 0 8px 18px rgba(20, 68, 58, 0.2);
}

.category-icon {
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 10px;
  background: var(--cat-soft);
  color: var(--cat-ink);
}

.category-link.active .category-icon {
  background: rgba(255, 255, 255, 0.15);
  color: #fff;
}

.category-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.category-count {
  flex: 0 0 auto;
  color: #909d96;
  font-size: 10.5px;
  font-variant-numeric: tabular-nums;
}

.category-link.active .category-count {
  color: rgba(255, 255, 255, 0.72);
}

.sidebar-tip {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  margin-top: 15px;
  padding: 13px 12px;
  border-radius: 14px;
  background: linear-gradient(135deg, #f8f2e8, #edf5ef);
}

.sidebar-tip-icon {
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.68);
  color: var(--accent-dark);
}

.sidebar-tip strong {
  display: block;
  color: #43544d;
  font-size: 11px;
  line-height: 1.5;
}

.sidebar-tip p {
  margin: 3px 0 0;
  color: #86958e;
  font-size: 10px;
  line-height: 1.6;
}

.category-loading {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 0 3px;
}

.category-skeleton {
  width: 100%;
  height: 44px;
  border-radius: 12px;
}

.sidebar-error {
  padding: 16px 8px;
  color: #8a6654;
  font-size: 12px;
  text-align: center;
}

.sidebar-error p {
  margin: 0 0 12px;
}

.ai-results {
  min-width: 0;
}

.results-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 18px;
  padding: 1px 3px 0;
}

.results-kicker {
  display: block;
  margin-bottom: 6px;
  color: var(--accent-dark);
  font-size: 9.5px;
  font-weight: 750;
  letter-spacing: 0.17em;
}

.results-header h2 {
  margin: 0 0 7px;
  font-family: var(--serif);
  font-size: clamp(25px, 3vw, 33px);
  line-height: 1.32;
}

.results-header p {
  max-width: 660px;
  margin: 0;
  color: var(--ink-soft);
  font-size: 12.5px;
  line-height: 1.75;
}

.result-count {
  flex: 0 0 auto;
  display: flex;
  align-items: baseline;
  gap: 4px;
  padding: 8px 13px 8px 14px;
  border: 1px solid var(--line);
  border-radius: 13px;
  background: rgba(255, 255, 255, 0.74);
  color: #7a8982;
  white-space: nowrap;
}

.result-count strong {
  color: var(--green);
  font-family: var(--serif);
  font-size: 24px;
  line-height: 1;
}

.result-count span {
  font-size: 10.5px;
}

.sub-filters {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 20px;
}

.sub-filters-label {
  margin-right: 2px;
  color: #8c9992;
  font-size: 10.5px;
  white-space: nowrap;
}

.sub-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 10px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.7);
  color: #52615a;
  font-size: 11.5px;
  line-height: 1.4;
  transition: background 0.18s ease, border-color 0.18s ease, color 0.18s ease;
}

.sub-chip small {
  color: #94a099;
  font-size: 9.5px;
}

.sub-chip:hover {
  border-color: rgba(30, 107, 89, 0.32);
  background: #fff;
  color: var(--green);
}

.sub-chip.active {
  border-color: var(--green);
  background: var(--green);
  color: #fffdf5;
  box-shadow: 0 7px 16px rgba(30, 107, 89, 0.17);
}

.sub-chip.active small {
  color: rgba(255, 255, 255, 0.75);
}

.tools-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: stretch;
  gap: 16px;
}

.tool-skeleton {
  min-height: 226px;
  padding: 19px;
  border: 1px solid rgba(31, 43, 37, 0.06);
  border-radius: 20px;
  background: #fff;
}

.skeleton-logo {
  width: 54px;
  height: 54px;
  border-radius: 16px;
}

.skeleton-title {
  width: 57%;
  height: 19px;
  margin-top: 19px;
}

.skeleton-line {
  width: 94%;
  height: 10px;
  margin-top: 12px;
}

.skeleton-line.short {
  width: 70%;
  margin-top: 7px;
}

.skeleton-foot {
  width: 82%;
  height: 12px;
  margin-top: 25px;
}

.directory-state {
  min-height: 340px;
  margin: 3px 0 0;
  border-radius: 22px;
}

.directory-footnote {
  margin: 27px 3px 0;
  color: #8d9a93;
  font-size: 10.5px;
  line-height: 1.7;
  text-align: center;
}

@media (max-width: 1060px) {
  .tools-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 900px) {
  .ai-directory-hero {
    padding: 38px 0 34px;
  }
  .hero-top {
    align-items: flex-start;
    flex-direction: column;
    gap: 24px;
  }
  .hero-stats {
    padding: 5px;
    border-radius: 18px;
  }
  .hero-stat {
    min-width: 88px;
    padding: 9px 14px;
  }
  .hero-stat strong {
    font-size: 22px;
  }
  .directory-layout {
    grid-template-columns: 1fr;
    gap: 24px;
    padding-top: 23px;
  }
  .ai-category-panel {
    position: static;
    max-height: none;
    padding: 15px 15px 13px;
    overflow: visible;
    border-radius: 19px;
  }
  .sidebar-heading {
    display: flex;
    align-items: baseline;
    gap: 9px;
    padding: 0 2px;
  }
  .sidebar-heading h2 {
    margin: 0 0 10px;
    font-size: 18px;
  }
  .category-nav {
    width: 100%;
    max-width: 100%;
    flex-direction: row;
    gap: 7px;
    padding: 1px 1px 5px;
    overflow-x: auto;
    scrollbar-width: thin;
  }
  .category-link {
    flex: 0 0 auto;
    width: auto;
    gap: 7px;
    padding: 6px 10px 6px 7px;
    border: 1px solid rgba(31, 43, 37, 0.06);
    border-radius: 999px;
    background: var(--cat-soft);
    color: var(--cat-ink);
  }
  .category-link.active {
    background: var(--green);
    color: #fffdf5;
  }
  .category-icon {
    width: 25px;
    height: 25px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.67);
  }
  .category-count {
    color: var(--cat-ink);
    opacity: 0.68;
  }
  .category-link.active .category-count {
    color: rgba(255, 255, 255, 0.74);
  }
  .sidebar-tip {
    display: none;
  }
  .category-loading {
    flex-direction: row;
    padding: 0 0 3px;
    overflow: hidden;
  }
  .category-skeleton {
    flex: 0 0 130px;
    height: 38px;
    border-radius: 999px;
  }
  .sidebar-error {
    padding: 5px 2px 4px;
    text-align: left;
  }
}

@media (max-width: 700px) {
  .ai-directory-page {
    padding-bottom: 36px;
  }
  .ai-directory-hero {
    padding: 29px 0 28px;
  }
  .hero-copy h1 {
    margin: 12px 0 12px;
  }
  .hero-copy p {
    font-size: 13px;
    line-height: 1.8;
  }
  .hero-stats {
    width: 100%;
  }
  .hero-stat {
    flex: 1;
    min-width: 0;
    padding: 9px 11px;
  }
  .hero-stat strong {
    font-size: 21px;
  }
  .hero-search {
    flex-wrap: wrap;
    gap: 4px 8px;
    margin-top: 22px;
    padding: 11px 11px 10px 14px;
    border-radius: 18px;
  }
  .hero-search input {
    height: 35px;
    flex-basis: calc(100% - 46px);
    font-size: 13.5px;
  }
  .hero-search-submit {
    width: 100%;
    margin-top: 4px;
    height: 40px;
  }
  .hero-search-clear {
    margin-left: auto;
  }
  .hero-suggestions {
    gap: 5px 12px;
    margin-top: 12px;
  }
  .directory-layout {
    padding-top: 20px;
  }
  .ai-category-panel {
    padding: 13px 13px 11px;
  }
  .results-header {
    align-items: flex-start;
    flex-direction: column;
    gap: 12px;
    margin-bottom: 15px;
  }
  .result-count {
    padding: 6px 11px;
  }
  .result-count strong {
    font-size: 20px;
  }
  .tools-grid {
    gap: 13px;
  }
}

@media (max-width: 560px) {
  .tools-grid {
    grid-template-columns: 1fr;
  }
  .sub-filters {
    align-items: flex-start;
    gap: 6px;
  }
  .sub-filters-label {
    flex: 0 0 100%;
    margin-bottom: 1px;
  }
  .sub-chip {
    padding: 6px 9px;
    font-size: 11px;
  }
  .directory-state {
    min-height: 280px;
  }
}
</style>
