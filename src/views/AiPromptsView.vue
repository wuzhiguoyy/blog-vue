<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { RefreshCw, Search, Sparkles } from 'lucide-vue-next'
import { aiPaintingApi } from '../api'
import { formatNumber } from '../utils/format'
import { setPageSeo } from '../utils/seo'

const route = useRoute()
const router = useRouter()
const PAGE_SIZE = '20'
const SORTS = [
  { value: 'featured', label: '精选' },
  { value: 'latest', label: '最新' },
]
const TYPES = [
  { value: '', label: '全部' },
  { value: 'TEMPLATE', label: '模板' },
  { value: 'CASE', label: '案例' },
]

const meta = ref(null)
const result = ref({ records: [], total: '0', page: '1', pageSize: PAGE_SIZE, totalPages: '0' })
const loading = ref(true)
const loadingMore = ref(false)
const error = ref('')
const moreError = ref('')
const loginRequired = ref(false)
const loginMessage = ref('')
const keyword = ref('')
const searchInput = ref('')
const sort = ref('featured')
const type = ref('')
const modelId = ref('')
const categoryId = ref('')
const brokenCovers = ref(new Set())

const hasMore = computed(() => result.value.records.length < Number(result.value.total || 0))
const hasFilters = computed(() => Boolean(keyword.value || sort.value !== 'featured' || type.value || modelId.value || categoryId.value))

function readInitialState() {
  const q = route.query || {}
  searchInput.value = typeof q.q === 'string' ? q.q : ''
  keyword.value = searchInput.value.trim()
  sort.value = q.sort === 'latest' ? 'latest' : 'featured'
  type.value = q.type === 'TEMPLATE' || q.type === 'template' ? 'TEMPLATE' : q.type === 'CASE' || q.type === 'case' ? 'CASE' : ''
  modelId.value = typeof q.model === 'string' ? q.model : ''
  categoryId.value = typeof q.cat === 'string' ? q.cat : ''
}

function params(page = '1') {
  return {
    page: String(page),
    pageSize: PAGE_SIZE,
    sort: sort.value,
    type: type.value || undefined,
    modelId: modelId.value || undefined,
    categoryId: categoryId.value || undefined,
    keyword: keyword.value || undefined,
  }
}

function syncUrl() {
  const query = {}
  if (sort.value !== 'featured') query.sort = sort.value
  if (type.value) query.type = type.value
  if (modelId.value) query.model = modelId.value
  if (categoryId.value) query.cat = categoryId.value
  if (keyword.value) query.q = keyword.value
  router.replace({ name: 'ai-prompts', query })
}

async function reload() {
  syncUrl()
  loading.value = true
  error.value = ''
  moreError.value = ''
  loginRequired.value = false
  loginMessage.value = ''
  try {
    result.value = await aiPaintingApi.list(params('1'))
  } catch (err) {
    error.value = err.message || '提示词加载失败'
  } finally {
    loading.value = false
  }
}

async function init() {
  loading.value = true
  error.value = ''
  moreError.value = ''
  loginRequired.value = false
  loginMessage.value = ''
  try {
    const [metaData, listData] = await Promise.all([aiPaintingApi.meta(), aiPaintingApi.list(params('1'))])
    meta.value = metaData
    result.value = listData
  } catch (err) {
    error.value = err.message || '提示词加载失败'
  } finally {
    loading.value = false
  }
}

function chooseSort(value) {
  if (sort.value === value) return
  sort.value = value
  reload()
}

function chooseType(value) {
  if (type.value === value) return
  type.value = value
  reload()
}

function chooseModel(value) {
  if (modelId.value === value) return
  modelId.value = value
  reload()
}

function chooseCategory(value) {
  if (categoryId.value === value) return
  categoryId.value = value
  reload()
}

function submitSearch() {
  keyword.value = searchInput.value.trim()
  reload()
}

function clearSearch() {
  searchInput.value = ''
  if (!keyword.value) return
  keyword.value = ''
  reload()
}

function clearFilters() {
  sort.value = 'featured'
  type.value = ''
  modelId.value = ''
  categoryId.value = ''
  keyword.value = ''
  searchInput.value = ''
  reload()
}

async function loadMore() {
  if (loadingMore.value || !hasMore.value) return
  loadingMore.value = true
  moreError.value = ''
  loginRequired.value = false
  loginMessage.value = ''
  try {
    const next = await aiPaintingApi.list(params(String(Number(result.value.page || 1) + 1)))
    result.value = { ...next, records: [...result.value.records, ...next.records] }
  } catch (err) {
    if (err.status === 403 && String(err.message || '').includes('登录')) {
      loginRequired.value = true
      loginMessage.value = err.message
    } else {
      moreError.value = err.message || '加载更多失败'
    }
  } finally {
    loadingMore.value = false
  }
}

function typeLabel(value) {
  return value === 'TEMPLATE' ? '模板' : '案例'
}

function modelSummary(item) {
  if (!item.models?.length) return ''
  return item.models.length > 2 ? `${item.models.slice(0, 2).join(' / ')} +${item.models.length - 2}` : item.models.join(' / ')
}

function markCoverBroken(id) {
  const next = new Set(brokenCovers.value)
  next.add(id)
  brokenCovers.value = next
}

function shortDate(value) {
  if (!value) return ''
  return String(value).slice(0, 10).replaceAll('-', '.')
}

onMounted(() => {
  readInitialState()
  setPageSeo({
    title: 'AI绘画提示词大全 - 模板与案例 | 吴哥博客',
    description:
      '精选 AI 绘图提示词模板和案例，覆盖人像写真、产品海报、奇幻场景、角色设计、平面设计等场景，支持模板变量生成与一键复制。',
    path: '/ai-prompts',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'AI 绘图提示词大全',
      description: '可直接复制使用的 AI 绘画提示词模板和案例，支持中文译文与模板变量生成。',
      inLanguage: 'zh-CN',
    },
  })
  init()
})
</script>

<template>
  <div class="ai-painting-library">
    <section class="library-hero">
      <span class="hero-glow glow-one" aria-hidden="true"></span>
      <span class="hero-glow glow-two" aria-hidden="true"></span>
      <div class="container hero-inner">
        <span class="hero-kicker"><Sparkles :size="13" /> AI PAINTING PROMPT LIBRARY</span>
        <h1>AI 绘图提示词大全，<br /><em>一键出图。</em></h1>
        <p>精选 AI 绘图提示词模板和案例，从人像、海报到场景与角色设计，找到灵感后复制即可使用。</p>
        <form class="hero-search" role="search" @submit.prevent="submitSearch">
          <Search :size="19" aria-hidden="true" />
          <input
            v-model="searchInput"
            type="search"
            aria-label="搜索 AI 绘图提示词、风格"
            placeholder="搜索 AI 绘图提示词、风格、标签…"
            autocomplete="off"
          />
          <button v-if="searchInput" type="button" class="hero-search-clear" aria-label="清空搜索" @click="clearSearch">×</button>
          <button type="submit" class="hero-search-submit">搜索</button>
        </form>
        <div v-if="meta" class="hero-stats" aria-label="提示词库数据">
          <div><strong>{{ formatNumber(meta.total) }}</strong><span>提示词</span></div>
          <i aria-hidden="true"></i>
          <div><strong>{{ formatNumber(meta.templateCount) }}</strong><span>可填充模板</span></div>
          <i aria-hidden="true"></i>
          <div><strong>{{ formatNumber(meta.caseCount) }}</strong><span>案例灵感</span></div>
          <i aria-hidden="true"></i>
          <div><strong>{{ formatNumber(meta.models.length) }}</strong><span>模型筛选</span></div>
          <span v-if="meta.latestUpdatedAt" class="hero-updated">最近更新 {{ shortDate(meta.latestUpdatedAt) }}</span>
        </div>
      </div>
    </section>

    <div class="container library-main">
      <section class="filter-panel" aria-label="提示词筛选">
        <div class="filter-row">
          <span class="filter-label">排序</span>
          <div class="filter-options">
            <button
              v-for="item in SORTS"
              :key="item.value"
              type="button"
              class="filter-chip"
              :class="{ active: sort === item.value }"
              :aria-pressed="sort === item.value"
              @click="chooseSort(item.value)"
            >{{ item.label }}</button>
          </div>
        </div>
        <div class="filter-row">
          <span class="filter-label">类型</span>
          <div class="filter-options">
            <button
              v-for="item in TYPES"
              :key="item.value"
              type="button"
              class="filter-chip"
              :class="{ active: type === item.value }"
              :aria-pressed="type === item.value"
              @click="chooseType(item.value)"
            >{{ item.label }}</button>
          </div>
        </div>
        <div v-if="meta?.models?.length" class="filter-row">
          <span class="filter-label">模型</span>
          <div class="filter-options">
            <button type="button" class="filter-chip" :class="{ active: modelId === '' }" :aria-pressed="modelId === ''" @click="chooseModel('')">全部</button>
            <button
              v-for="item in meta.models"
              :key="item.id"
              type="button"
              class="filter-chip"
              :class="{ active: modelId === item.id }"
              :aria-pressed="modelId === item.id"
              @click="chooseModel(item.id)"
            >{{ item.name }}<span class="chip-count">{{ formatNumber(item.count) }}</span></button>
          </div>
        </div>
        <div v-if="meta?.categories?.length" class="filter-row">
          <span class="filter-label">场景</span>
          <div class="filter-options">
            <button type="button" class="filter-chip" :class="{ active: categoryId === '' }" :aria-pressed="categoryId === ''" @click="chooseCategory('')">全部场景</button>
            <button
              v-for="item in meta.categories"
              :key="item.id"
              type="button"
              class="filter-chip category-chip"
              :class="{ active: categoryId === item.id }"
              :aria-pressed="categoryId === item.id"
              @click="chooseCategory(item.id)"
            ><span aria-hidden="true">{{ item.icon }}</span> {{ item.name }}<span class="chip-count">{{ formatNumber(item.count) }}</span></button>
          </div>
        </div>
        <div v-if="hasFilters" class="filter-active-line">
          <span>已应用筛选</span>
          <button type="button" class="clear-filters" @click="clearFilters">清空全部条件</button>
        </div>
      </section>

      <div v-if="error && !meta" class="library-state surface">
        <span class="state-mark"><Sparkles :size="24" /></span>
        <strong>提示词暂时没有加载出来</strong>
        <p>{{ error }}</p>
        <button type="button" class="btn btn-outline btn-sm" @click="init"><RefreshCw :size="14" /> 重新加载</button>
      </div>

      <div v-else-if="loading" class="prompt-masonry loading-masonry" aria-busy="true" aria-label="正在加载提示词">
        <div v-for="index in 8" :key="index" class="paint-skeleton" :class="{ tall: index % 3 === 0 }">
          <div class="paint-skeleton-line short"></div>
          <div class="paint-skeleton-line"></div>
        </div>
      </div>

      <div v-else-if="error" class="library-state surface">
        <strong>筛选时出了点问题</strong>
        <p>{{ error }}</p>
        <button type="button" class="btn btn-outline btn-sm" @click="reload"><RefreshCw :size="14" /> 重试</button>
      </div>

      <div v-else-if="!result.records?.length" class="library-state surface">
        <span class="state-mark"><Search :size="23" /></span>
        <strong>没有找到匹配的提示词</strong>
        <p>换一个关键词，或者放宽模型、场景和类型条件再试试。</p>
        <button type="button" class="btn btn-outline btn-sm" @click="clearFilters">清空筛选</button>
      </div>

      <template v-else>
        <div class="result-bar">
          <div>
            <span class="result-kicker">PROMPT COLLECTION</span>
            <p>共 <strong>{{ formatNumber(result.total) }}</strong> 条提示词<template v-if="keyword"> · 搜索“{{ keyword }}”</template></p>
          </div>
          <span v-if="hasMore" class="result-progress">已显示 {{ result.records.length }} / {{ formatNumber(result.total) }}</span>
        </div>

        <div class="prompt-masonry">
          <RouterLink
            v-for="item in result.records"
            :key="item.id"
            :to="`/ai-prompts/${item.slug}`"
            class="painting-card"
            :aria-label="`${typeLabel(item.promptType)}：${item.title}`"
          >
            <div class="painting-media">
              <img v-if="item.coverUrl && !brokenCovers.has(item.id)" :src="item.coverUrl" :alt="item.title" loading="lazy" decoding="async" referrerpolicy="no-referrer" @error="markCoverBroken(item.id)" />
              <div v-else class="media-fallback" aria-hidden="true">
                <Sparkles :size="25" />
                <span>{{ typeLabel(item.promptType) }}</span>
                <strong>{{ item.title.slice(0, 12) }}</strong>
                <small>IMAGE UNAVAILABLE</small>
              </div>
              <span class="type-badge" :class="item.promptType === 'TEMPLATE' ? 'template' : 'case'">{{ typeLabel(item.promptType) }}</span>
              <span v-if="item.isNew" class="new-badge">NEW</span>
            </div>
            <div class="painting-body">
              <h2>{{ item.title }}</h2>
              <div v-if="item.tags?.length" class="painting-tags">
                <span v-for="tag in item.tags.slice(0, 5)" :key="tag">#{{ tag }}</span>
              </div>
              <div class="painting-meta">
                <span v-if="item.categoryName">{{ item.categoryIcon }} {{ item.categoryName }}</span>
                <span v-else>AI 绘画提示词</span>
                <span v-if="modelSummary(item)" class="meta-model">{{ modelSummary(item) }}</span>
              </div>
            </div>
          </RouterLink>
        </div>

        <div class="load-more-zone">
          <template v-if="loginRequired">
            <strong class="login-required-title">登录后继续查看更多提示词</strong>
            <p class="login-required-text">{{ loginMessage }}</p>
            <RouterLink :to="{ path: '/login', query: { redirect: route.fullPath } }" class="load-more-btn login-link">去登录后继续</RouterLink>
          </template>
          <template v-else>
            <p v-if="moreError" class="more-error">{{ moreError }}</p>
            <button v-if="hasMore" type="button" class="load-more-btn" :disabled="loadingMore" @click="loadMore">
              <RefreshCw v-if="loadingMore" :size="15" class="spin" />
              {{ loadingMore ? '正在加载更多…' : '加载更多提示词' }}
            </button>
            <p v-else class="end-of-list">已经看到全部 {{ formatNumber(result.total) }} 条提示词了</p>
          </template>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.ai-painting-library { min-height: 70vh; }
.library-hero {
  position: relative;
  overflow: hidden;
  padding: 66px 0 53px;
  color: #f7f1e3;
  background:
    radial-gradient(circle at 86% 8%, rgba(223, 165, 111, 0.22), transparent 24rem),
    linear-gradient(128deg, #0c302b 0%, #155144 55%, #1d6253 100%);
}
.hero-glow { position: absolute; border-radius: 50%; border: 1px solid rgba(255, 245, 228, 0.1); pointer-events: none; }
.glow-one { width: 470px; height: 470px; right: -130px; top: -190px; box-shadow: 0 0 0 70px rgba(255, 255, 255, 0.025), 0 0 0 140px rgba(255, 255, 255, 0.018); }
.glow-two { width: 230px; height: 230px; left: -110px; bottom: -170px; border-color: rgba(231, 186, 137, 0.16); box-shadow: 0 0 0 45px rgba(231, 186, 137, 0.035); }
.hero-inner { position: relative; z-index: 1; }
.hero-kicker { display: inline-flex; align-items: center; gap: 7px; color: #e4b183; font-size: 10px; font-weight: 750; letter-spacing: 0.19em; }
.hero-copy h1, .hero-inner h1 { margin: 13px 0 12px; color: #fffaf0; font-family: var(--serif); font-size: clamp(41px, 5.4vw, 67px); font-weight: 700; line-height: 1.16; letter-spacing: -0.02em; }
.hero-inner h1 em { color: #edb17a; font-style: normal; }
.hero-inner > p { max-width: 720px; margin: 0; color: rgba(235, 244, 236, 0.73); font-size: 13px; line-height: 1.9; }
.hero-search {
  display: flex;
  align-items: center;
  gap: 10px;
  width: min(720px, 100%);
  height: 58px;
  margin-top: 25px;
  padding: 5px 5px 5px 19px;
  border: 1px solid rgba(255, 255, 255, 0.46);
  border-radius: 999px;
  background: rgba(255, 253, 247, 0.98);
  color: #658477;
  box-shadow: 0 18px 48px rgba(2, 18, 14, 0.24);
}
.hero-search input { flex: 1; min-width: 0; height: 100%; border: 0; outline: 0; background: transparent; color: #1c392f; font-size: 14px; }
.hero-search input::placeholder { color: #81958b; }
.hero-search input::-webkit-search-cancel-button { display: none; }
.hero-search-clear { width: 28px; height: 28px; border: 0; border-radius: 50%; background: #edf2ee; color: #698178; font-size: 18px; cursor: pointer; }
.hero-search-submit { height: 46px; padding: 0 25px; border: 0; border-radius: 999px; background: var(--green); color: #fffaf0; font-size: 13px; font-weight: 700; cursor: pointer; transition: background 0.18s ease; }
.hero-search-submit:hover { background: #174b40; }
.hero-stats { display: flex; align-items: center; flex-wrap: wrap; gap: 9px 19px; margin-top: 22px; color: rgba(234, 245, 236, 0.66); font-size: 11px; }
.hero-stats > div { display: flex; align-items: baseline; gap: 5px; }
.hero-stats strong { color: #fff8e8; font-family: var(--serif); font-size: 19px; font-weight: 700; }
.hero-stats i { width: 1px; height: 16px; background: rgba(255, 255, 255, 0.16); }
.hero-updated { margin-left: 3px; padding: 4px 10px; border: 1px solid rgba(255, 255, 255, 0.12); border-radius: 999px; background: rgba(255, 255, 255, 0.055); color: rgba(227, 240, 232, 0.58); font-size: 10px; }

.library-main { padding-top: 28px; padding-bottom: 70px; }
.filter-panel { display: flex; flex-direction: column; gap: 12px; padding: 20px 24px; border: 1px solid var(--line); border-radius: 19px; background: rgba(255, 253, 247, 0.78); box-shadow: 0 9px 30px rgba(25, 48, 39, 0.04); }
.filter-row { display: grid; grid-template-columns: 48px minmax(0, 1fr); align-items: start; gap: 10px; }
.filter-label { padding-top: 7px; color: var(--muted); font-size: 11px; font-weight: 650; }
.filter-options { display: flex; flex-wrap: wrap; gap: 6px; }
.filter-chip { display: inline-flex; align-items: center; gap: 5px; min-height: 30px; padding: 4px 12px; border: 1px solid #dfe8e2; border-radius: 999px; background: rgba(255, 255, 255, 0.67); color: #5e766c; font-size: 11.5px; line-height: 1.3; cursor: pointer; transition: border-color 0.16s ease, background 0.16s ease, color 0.16s ease; }
.filter-chip:hover { border-color: rgba(30, 107, 89, 0.36); color: var(--green); }
.filter-chip.active { border-color: var(--green); background: var(--green); color: #fdf8ed; font-weight: 700; }
.chip-count { color: inherit; opacity: 0.6; font-size: 9.5px; font-weight: 500; }
.filter-active-line { display: flex; justify-content: flex-end; align-items: center; gap: 9px; padding-top: 11px; border-top: 1px solid #e9efe9; color: var(--muted); font-size: 11px; }
.clear-filters { padding: 0; border: 0; background: transparent; color: var(--accent-dark); font-size: 11px; font-weight: 650; cursor: pointer; }
.clear-filters:hover { text-decoration: underline; }

.result-bar { display: flex; align-items: flex-end; justify-content: space-between; gap: 14px; margin: 27px 3px 15px; }
.result-kicker { color: var(--accent-dark); font-size: 8.5px; font-weight: 750; letter-spacing: 0.17em; }
.result-bar p { margin: 3px 0 0; color: var(--ink-soft); font-size: 12px; }
.result-bar p strong { color: #214c3e; font-size: 16px; font-family: var(--serif); }
.result-progress { color: var(--muted); font-size: 10.5px; }
.prompt-masonry { column-count: 4; column-gap: 16px; }
.painting-card { display: block; break-inside: avoid; margin: 0 0 16px; overflow: hidden; border: 1px solid rgba(30, 69, 55, 0.1); border-radius: 15px; background: #fffefa; color: var(--ink); box-shadow: 0 4px 19px rgba(26, 53, 41, 0.045); transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease; }
.painting-card:hover { border-color: rgba(30, 107, 89, 0.25); box-shadow: 0 12px 32px rgba(24, 55, 43, 0.12); transform: translateY(-3px); }
.painting-media { position: relative; min-height: 100px; overflow: hidden; background: #e9f0ec; }
.painting-media img { display: block; width: 100%; height: auto; transition: transform 0.5s ease; }
.painting-card:hover .painting-media img { transform: scale(1.025); }
.media-fallback { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5px; min-height: 230px; padding: 24px 16px; background: linear-gradient(145deg, #d6e8dd 0%, #eef2df 58%, #eed8bd 100%); color: #3b6957; text-align: center; }
.media-fallback svg { color: #477c67; opacity: 0.8; }
.media-fallback span { padding: 2px 8px; border: 1px solid rgba(55, 108, 87, 0.25); border-radius: 999px; font-size: 9px; letter-spacing: 0.08em; }
.media-fallback strong { max-width: 100%; font-family: var(--serif); font-size: 16px; font-weight: 650; line-height: 1.55; }
.media-fallback small { color: rgba(57, 102, 85, 0.52); font-size: 8px; letter-spacing: 0.12em; }
.type-badge, .new-badge { position: absolute; top: 10px; display: inline-flex; align-items: center; height: 23px; padding: 0 8px; border-radius: 6px; font-size: 10.5px; font-weight: 700; line-height: 1; backdrop-filter: blur(6px); }
.type-badge { left: 10px; }
.type-badge.case { background: rgba(255, 254, 248, 0.92); color: #38584c; box-shadow: 0 2px 8px rgba(18, 40, 30, 0.08); }
.type-badge.template { background: rgba(27, 105, 86, 0.94); color: #fffaf0; box-shadow: 0 3px 10px rgba(11, 55, 44, 0.22); }
.new-badge { right: 10px; background: #e9673e; color: #fffaf3; letter-spacing: 0.03em; box-shadow: 0 3px 10px rgba(135, 53, 23, 0.22); }
.painting-body { padding: 13px 14px 14px; }
.painting-body h2 { display: -webkit-box; margin: 0; overflow: hidden; color: #243f34; font-family: var(--serif); font-size: 16.5px; font-weight: 700; line-height: 1.55; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.painting-tags { display: flex; flex-wrap: wrap; gap: 3px 7px; margin-top: 8px; color: #81948b; font-size: 10.5px; line-height: 1.6; }
.painting-tags span { max-width: 120px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.painting-meta { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 9px; color: #8d9d95; font-size: 9.5px; }
.meta-model { overflow: hidden; color: #6e887b; text-align: right; text-overflow: ellipsis; white-space: nowrap; }

.loading-masonry { animation: fade-in 0.25s ease; }
.paint-skeleton { height: 300px; margin-bottom: 16px; break-inside: avoid; padding: 14px; border-radius: 15px; background: linear-gradient(100deg, #e8eee9 20%, #f4f7f2 40%, #e8eee9 60%); background-size: 220% 100%; animation: shimmer 1.4s infinite linear; }
.paint-skeleton.tall { height: 350px; }
@keyframes shimmer { to { background-position: -220% 0; } }
@keyframes fade-in { from { opacity: 0.3; } to { opacity: 1; } }
.library-state { display: flex; flex-direction: column; align-items: center; gap: 8px; margin-top: 25px; padding: 55px 24px; border: 1px solid var(--line); border-radius: 20px; background: #fffdf8; text-align: center; }
.state-mark { display: grid; place-items: center; width: 48px; height: 48px; margin-bottom: 4px; border-radius: 50%; background: #eaf4ee; color: var(--green); }
.library-state strong { font-family: var(--serif); font-size: 23px; color: #29483b; }
.library-state p { max-width: 440px; margin: 0 0 8px; color: var(--muted); font-size: 12px; line-height: 1.8; }
.load-more-zone { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 19px 0 0; text-align: center; }
.load-more-btn { display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-width: 190px; height: 42px; padding: 0 24px; border: 1px solid rgba(30, 107, 89, 0.25); border-radius: 999px; background: #fffdf7; color: var(--green); font-size: 12.5px; font-weight: 700; cursor: pointer; transition: all 0.18s ease; }
.load-more-btn:hover:not(:disabled) { border-color: var(--green); background: #edf6f0; }
.load-more-btn:disabled { opacity: 0.65; cursor: wait; }
.more-error { margin: 0; color: var(--danger); font-size: 12px; }
.login-required-title { color: #315447; font-family: var(--serif); font-size: 18px; }
.login-required-text { margin: 0; color: #7f9589; font-size: 11.5px; line-height: 1.7; }
.login-link { text-decoration: none; }
.end-of-list { margin: 0; color: #96a69e; font-size: 11px; letter-spacing: 0.02em; }
.spin { animation: spin 0.9s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

@media (max-width: 1100px) {
  .prompt-masonry { column-count: 3; }
  .hero-inner h1 { font-size: clamp(38px, 6vw, 57px); }
}
@media (max-width: 820px) {
  .library-hero { padding: 48px 0 41px; }
  .hero-stats { gap: 7px 13px; }
  .hero-updated { flex-basis: 100%; margin-left: 0; width: max-content; }
  .prompt-masonry { column-count: 2; column-gap: 13px; }
  .painting-card { margin-bottom: 13px; }
  .filter-panel { padding: 17px 14px; }
  .filter-row { grid-template-columns: 38px minmax(0, 1fr); gap: 5px; }
  .filter-chip { padding: 4px 10px; }
  .result-bar { align-items: flex-start; flex-direction: column; gap: 4px; }
}
@media (max-width: 520px) {
  .library-hero { padding-top: 36px; }
  .hero-inner h1 { font-size: 36px; }
  .hero-inner > p { font-size: 12px; }
  .hero-search { height: 51px; padding-left: 14px; gap: 7px; }
  .hero-search input { font-size: 12px; }
  .hero-search-submit { height: 41px; padding: 0 18px; }
  .hero-stats strong { font-size: 17px; }
  .hero-stats span { font-size: 10px; }
  .library-main { padding-top: 18px; padding-bottom: 48px; }
  .filter-panel { border-radius: 15px; }
  .filter-label { font-size: 10px; padding-top: 8px; }
  .filter-chip { min-height: 28px; font-size: 10.5px; padding: 3px 9px; }
  .chip-count { font-size: 8.5px; }
  .painting-body { padding: 10px 10px 12px; }
  .painting-body h2 { font-size: 14px; line-height: 1.5; }
  .painting-tags { gap: 2px 5px; font-size: 9.5px; }
  .painting-meta { flex-direction: column; align-items: flex-start; gap: 3px; font-size: 9px; }
  .meta-model { text-align: left; }
  .type-badge, .new-badge { top: 7px; height: 20px; padding: 0 6px; font-size: 9px; }
  .type-badge { left: 7px; }
  .new-badge { right: 7px; }
}
</style>
