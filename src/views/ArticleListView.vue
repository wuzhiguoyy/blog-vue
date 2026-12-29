<script setup>
import { onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { BookOpen, RefreshCw, Search, X } from 'lucide-vue-next'
import { contentApi } from '../api'
import ArticleCard from '../components/ArticleCard.vue'
import AppPagination from '../components/AppPagination.vue'
import { setPageSeo } from '../utils/seo'

const route = useRoute()
const router = useRouter()

const categories = ref([])
const tags = ref([])
const result = ref({ records: [], total: '0', page: '1', pageSize: '9', totalPages: '0' })
const loading = ref(true)
const error = ref('')
const keywordInput = ref('')

const filters = reactive({
  keyword: '',
  categorySlug: '',
  tagSlug: '',
  sort: 'latest',
})

function findName(list, slug) {
  for (let i = 0; i < list.length; i += 1) {
    if (list[i].slug === slug) return list[i].name
  }
  return ''
}

function applyListSeo() {
  const categoryName = findName(categories.value, filters.categorySlug)
  const tagName = findName(tags.value, filters.tagSlug)
  const page = Math.max(1, Number(route.query.page) || 1)
  const isKeywordSearch = Boolean(filters.keyword)
  let noindex = false
  let titleCore = '全部文章'
  let description = '浏览吴哥博客的全部原创文章，按分类、标签或关键词查找 AI 视频、AI 工具、本地部署、编程开发、技术实践与个人成长内容。'

  if (isKeywordSearch) {
    noindex = true
    titleCore = `搜索“${filters.keyword}”`
    description = `在吴哥博客搜索与“${filters.keyword}”相关的文章，查看标题、摘要和分类匹配的原创内容，快速找到需要的信息。`
  } else if (filters.categorySlug || filters.tagSlug) {
    const scopeParts = []
    const descriptionParts = []
    if (filters.categorySlug) {
      const name = categoryName || filters.categorySlug
      scopeParts.push(`${name}分类`)
      descriptionParts.push(`“${name}”分类`)
    }
    if (filters.tagSlug) {
      const name = tagName || filters.tagSlug
      scopeParts.push(`#${name} 标签`)
      descriptionParts.push(`“#${name}”标签`)
    }
    titleCore = `${scopeParts.join(' · ')}文章`
    description = `浏览吴哥博客${descriptionParts.join('和')}下的全部原创文章，按发布时间整理，内容涵盖 AI 工具、本地部署、编程开发、技术实践与个人成长。`
  }
  const unknownCategory = filters.categorySlug && categories.value.length && !categoryName
  const unknownTag = filters.tagSlug && tags.value.length && !tagName
  if (unknownCategory || unknownTag) {
    noindex = true
    titleCore = '未找到匹配的分类或标签'
    description = '你访问的分类或标签不存在，返回吴哥博客文章列表，继续浏览 AI 工具、本地部署、编程开发与个人成长相关内容。'
  }

  if (filters.sort === 'popular') {
    titleCore = `热门阅读 · ${titleCore}`
    description += ' 当前按阅读量从高到低排序。'
  }
  if (page > 1) {
    titleCore = `${titleCore} · 第 ${page} 页`
    description += ` 当前为第 ${page} 页。`
  }

  let path = '/articles'
  if (!isKeywordSearch) {
    const params = []
    if (filters.categorySlug) params.push(`categorySlug=${encodeURIComponent(filters.categorySlug)}`)
    if (filters.tagSlug) params.push(`tagSlug=${encodeURIComponent(filters.tagSlug)}`)
    if (filters.sort === 'popular') params.push('sort=popular')
    if (page > 1) params.push(`page=${page}`)
    if (params.length) path += `?${params.join('&')}`
  }
  setPageSeo({
    title: `${titleCore} - 吴哥博客 | AI 工具、编程开发与个人成长`,
    description,
    path,
    noindex,
  })
}

function readQuery() {
  const query = route.query
  filters.keyword = typeof query.keyword === 'string' ? query.keyword : ''
  filters.categorySlug = typeof query.categorySlug === 'string' ? query.categorySlug : ''
  filters.tagSlug = typeof query.tagSlug === 'string' ? query.tagSlug : ''
  filters.sort = query.sort === 'popular' ? 'popular' : 'latest'
  keywordInput.value = filters.keyword
}

function updateQuery(patch) {
  const next = { ...route.query, ...patch }
  const clean = {}
  for (const key of Object.keys(next)) {
    if (next[key] !== undefined && next[key] !== null && next[key] !== '') {
      clean[key] = String(next[key])
    }
  }
  router.replace({ path: '/articles', query: clean })
}

async function loadArticles() {
  loading.value = true
  error.value = ''
  try {
    result.value = await contentApi.articles({
      page: typeof route.query.page === 'string' ? route.query.page : '1',
      pageSize: '9',
      keyword: filters.keyword || undefined,
      categorySlug: filters.categorySlug || undefined,
      tagSlug: filters.tagSlug || undefined,
      sort: filters.sort,
    })
  } catch (err) {
    error.value = err.message
  } finally {
    loading.value = false
    applyListSeo()
  }
}

async function loadOptions() {
  try {
    const [categoryList, tagList] = await Promise.all([contentApi.categories(), contentApi.tags()])
    categories.value = categoryList || []
    tags.value = tagList || []
  } catch (err) {
    // 筛选选项加载失败不阻断文章列表本身。
  } finally {
    applyListSeo()
  }
}

function submitSearch() {
  updateQuery({ keyword: keywordInput.value.trim(), page: '1' })
}

function clearFilters() {
  keywordInput.value = ''
  router.replace({ path: '/articles' })
}

function clearKeyword() {
  keywordInput.value = ''
  updateQuery({ keyword: undefined, page: '1' })
}

function setCategory(slug) {
  updateQuery({ categorySlug: slug || undefined, page: '1' })
}

function setTag(event) {
  updateQuery({ tagSlug: event.target.value || undefined, page: '1' })
}

function setSort(sort) {
  updateQuery({ sort: sort === 'latest' ? undefined : sort, page: '1' })
}

function changePage(page) {
  updateQuery({ page: String(page) })
}

watch(
  () => route.query,
  () => {
    readQuery()
    loadArticles()
  },
  { immediate: true, deep: true },
)

onMounted(loadOptions)
</script>

<template>
  <div class="container page articles-page">
    <header class="page-heading articles-heading">
      <span class="eyebrow">THE ARCHIVE</span>
      <h1 class="page-title">文章与笔记</h1>
      <p class="page-lead">按主题翻阅，或者带着一个问题来搜索。每篇文章都留着当时的思考痕迹。</p>
    </header>

    <section class="filter-panel surface">
      <div class="search-row">
        <form class="search-box" @submit.prevent="submitSearch">
          <Search :size="18" />
          <input v-model="keywordInput" type="search" maxlength="60" placeholder="搜索标题、摘要或正文…" aria-label="搜索文章" />
          <button v-if="keywordInput" type="button" class="clear-input" aria-label="清除关键词" @click="clearKeyword">
            <X :size="15" />
          </button>
          <button type="submit" class="btn btn-primary btn-sm">搜索</button>
        </form>
        <div class="sort-tabs">
          <button class="sort-btn" :class="{ active: filters.sort === 'latest' }" @click="setSort('latest')">最新发布</button>
          <button class="sort-btn" :class="{ active: filters.sort === 'popular' }" @click="setSort('popular')">最多阅读</button>
        </div>
      </div>

      <div class="filter-row">
        <span class="filter-label">分类</span>
        <div class="filter-chips">
          <button class="chip" :class="{ active: !filters.categorySlug }" @click="setCategory('')">全部</button>
          <button
            v-for="category in categories"
            :key="category.id"
            class="chip"
            :class="{ active: filters.categorySlug === category.slug }"
            @click="setCategory(category.slug)"
          >
            {{ category.name }} <small>{{ category.articleCount }}</small>
          </button>
        </div>
      </div>

      <div class="filter-row filter-row-last">
        <span class="filter-label">标签</span>
        <select class="select tag-select" :value="filters.tagSlug" aria-label="按标签筛选" @change="setTag">
          <option value="">全部标签</option>
          <option v-for="tag in tags" :key="tag.id" :value="tag.slug"># {{ tag.name }}（{{ tag.articleCount }}）</option>
        </select>
        <button
          v-if="filters.keyword || filters.categorySlug || filters.tagSlug || filters.sort !== 'latest'"
          type="button"
          class="btn btn-ghost btn-sm reset-btn"
          @click="clearFilters"
        >
          <X :size="14" /> 清除筛选
        </button>
      </div>
    </section>

    <div class="result-head">
      <span>共找到 <strong>{{ result.total }}</strong> 篇文章</span>
      <span v-if="filters.keyword">关键词： “{{ filters.keyword }}”</span>
      <span v-else-if="filters.categorySlug">分类： {{ filters.categorySlug }}</span>
      <span v-if="filters.tagSlug">标签： #{{ filters.tagSlug }}</span>
    </div>

    <div v-if="loading" class="grid-3 article-grid">
      <div v-for="item in 6" :key="item" class="skeleton" style="height: 390px"></div>
    </div>

    <div v-else-if="error" class="state surface">
      <span class="state-icon"><RefreshCw :size="21" /></span>
      <strong>文章列表加载失败</strong>
      <p>{{ error }}</p>
      <button class="btn btn-outline btn-sm" @click="loadArticles">重试</button>
    </div>

    <div v-else-if="!result.records?.length" class="state surface">
      <span class="state-icon"><BookOpen :size="22" /></span>
      <strong>没有找到相应的文章</strong>
      <p>换一个关键词，或清除筛选条件看看全部文章。</p>
      <button class="btn btn-outline btn-sm" @click="clearFilters">查看全部文章</button>
    </div>

    <template v-else>
      <div class="grid-3 article-grid">
        <ArticleCard v-for="article in result.records" :key="article.id" :article="article" />
      </div>
      <AppPagination :page="result.page" :total-pages="result.totalPages" @change="changePage" />
    </template>
  </div>
</template>

<style scoped>
.articles-heading {
  margin-bottom: 29px;
}
.filter-panel {
  padding: 20px 22px 17px;
  margin-bottom: 22px;
}
.search-row {
  display: flex;
  align-items: center;
  gap: 18px;
  padding-bottom: 17px;
  border-bottom: 1px solid var(--line);
}
.search-box {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 9px;
  min-height: 46px;
  padding: 0 6px 0 15px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.58);
  color: var(--muted);
}
.search-box:focus-within {
  border-color: rgba(30, 77, 69, 0.45);
  box-shadow: 0 0 0 3px rgba(30, 77, 69, 0.06);
  color: var(--green);
}
.search-box input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--ink);
  font-size: 14px;
}
.search-box input::placeholder {
  color: #9aa39b;
}
.clear-input {
  border: 0;
  background: transparent;
  color: var(--muted);
  display: grid;
  place-items: center;
  padding: 5px;
}
.sort-tabs {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
}
.sort-btn {
  border: 0;
  background: transparent;
  color: var(--muted);
  padding: 7px 9px;
  font-size: 12px;
  border-radius: 8px;
}
.sort-btn.active {
  color: var(--green);
  background: rgba(30, 77, 69, 0.08);
  font-weight: 700;
}
.filter-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding-top: 14px;
}
.filter-label {
  flex-shrink: 0;
  width: 34px;
  color: var(--muted);
  font-size: 12px;
}
.filter-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}
.chip small {
  font-size: 9px;
  opacity: 0.55;
}
.filter-row-last {
  padding-top: 12px;
}
.tag-select {
  width: auto;
  min-width: 185px;
  padding: 7px 12px;
  font-size: 12px;
  border-radius: 999px;
}
.reset-btn {
  margin-left: auto;
  min-height: 30px;
  padding: 4px 9px;
  font-size: 11px;
}
.result-head {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin: 22px 2px 16px;
  color: var(--muted);
  font-size: 12px;
}
.result-head strong {
  color: var(--accent-dark);
  font-family: Georgia, serif;
  font-size: 16px;
}
.article-grid {
  min-height: 200px;
}
@media (max-width: 700px) {
  .search-row {
    align-items: stretch;
    flex-direction: column;
    gap: 12px;
  }
  .sort-tabs {
    align-self: flex-end;
  }
  .filter-row {
    align-items: flex-start;
  }
  .filter-label {
    padding-top: 5px;
  }
}
</style>
