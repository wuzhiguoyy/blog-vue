<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowRight, BookOpen, Eye, RefreshCw, Search, TrendingUp } from 'lucide-vue-next'
import { contentApi } from '../api'
import ArticleCard from '../components/ArticleCard.vue'
import { formatNumber } from '../utils/format'

const router = useRouter()
const data = ref(null)
const loading = ref(true)
const error = ref('')
const keyword = ref('')

async function load() {
  loading.value = true
  error.value = ''
  try {
    data.value = await contentApi.home()
  } catch (err) {
    error.value = err.message
  } finally {
    loading.value = false
  }
}

function search() {
  const value = keyword.value.trim()
  router.push(value ? { path: '/articles', query: { keyword: value } } : { path: '/articles' })
}

onMounted(load)
</script>

<template>
  <div class="home-page">
    <div class="container">
      <RouterLink to="/articles" class="home-hero" aria-label="阅读文章">
        <img src="/brand/brand-banner.webp" alt="吴哥博客：记录思考，分享成长" />
      </RouterLink>

      <div class="home-layout">
        <main class="home-feed">
          <div class="feed-head">
            <h1>最新文章</h1>
            <RouterLink to="/articles" class="feed-more">全部文章 <ArrowRight :size="14" /></RouterLink>
          </div>

          <div v-if="loading" class="feed-grid">
            <div v-for="item in 6" :key="item" class="skeleton feed-skeleton"></div>
          </div>

          <div v-else-if="error" class="state surface">
            <span class="state-icon"><RefreshCw :size="21" /></span>
            <strong>文章暂时没有加载出来</strong>
            <p>{{ error }}</p>
            <button class="btn btn-outline btn-sm" @click="load">重新加载</button>
          </div>

          <div v-else-if="!data?.latest?.length" class="state surface">
            <span class="state-icon"><BookOpen :size="22" /></span>
            <strong>还没有文章</strong>
            <p>新内容正在整理中。</p>
          </div>

          <template v-else>
            <div class="feed-grid">
              <ArticleCard v-for="article in data.latest" :key="article.id" :article="article" />
            </div>
            <div class="feed-footer">
              <RouterLink to="/articles" class="btn btn-outline btn-sm">查看更多文章 <ArrowRight :size="14" /></RouterLink>
            </div>
          </template>
        </main>

        <aside v-if="!loading && data" class="home-aside">
          <form class="aside-card search-card" @submit.prevent="search">
            <div class="search-control">
              <Search :size="17" />
              <input v-model="keyword" type="search" placeholder="搜索文章" aria-label="搜索文章" />
            </div>
            <button type="submit" class="btn btn-primary btn-sm">搜索</button>
          </form>

          <section v-if="data.categories?.length" class="aside-card">
            <div class="aside-head">
              <h2>文章分类</h2>
              <RouterLink to="/categories" aria-label="全部分类"><ArrowRight :size="15" /></RouterLink>
            </div>
            <div class="aside-list">
              <RouterLink
                v-for="category in data.categories"
                :key="category.id"
                :to="{ path: '/articles', query: { categorySlug: category.slug } }"
                class="aside-row"
              >
                <span>{{ category.name }}</span>
                <small>{{ category.articleCount }}</small>
              </RouterLink>
            </div>
          </section>

          <section v-if="data.popular?.length" class="aside-card">
            <div class="aside-head">
              <h2><TrendingUp :size="16" /> 热门阅读</h2>
              <RouterLink to="/articles?sort=popular" aria-label="更多热门文章"><ArrowRight :size="15" /></RouterLink>
            </div>
            <ol class="hot-list">
              <li v-for="(article, index) in data.popular" :key="article.id">
                <span class="hot-index">{{ index + 1 }}</span>
                <div>
                  <RouterLink :to="`/articles/${article.slug}`">{{ article.title }}</RouterLink>
                  <small><Eye :size="12" /> {{ formatNumber(article.viewCount) }}</small>
                </div>
              </li>
            </ol>
          </section>

          <section v-if="data.tags?.length" class="aside-card">
            <div class="aside-head">
              <h2>标签</h2>
              <RouterLink to="/tags" aria-label="全部标签"><ArrowRight :size="15" /></RouterLink>
            </div>
            <div class="aside-tags">
              <RouterLink
                v-for="tag in data.tags"
                :key="tag.id"
                :to="{ path: '/articles', query: { tagSlug: tag.slug } }"
              >
                #{{ tag.name }}
              </RouterLink>
            </div>
          </section>
        </aside>
      </div>
    </div>
  </div>
</template>

<style scoped>
.home-page {
  padding: 22px 0 0;
}
.home-hero {
  display: block;
  overflow: hidden;
  margin-bottom: 20px;
  border-radius: 14px;
  background: #e8e4da;
  box-shadow: 0 4px 18px rgba(31, 35, 41, 0.06);
}
.home-hero img {
  display: block;
  width: 100%;
  height: clamp(250px, 27vw, 480px);
  object-fit: cover;
  object-position: center 38%;
}
.home-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 292px;
  gap: 20px;
  align-items: start;
}
.feed-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
  min-height: 34px;
  margin-bottom: 12px;
}
.feed-head h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: 0.01em;
  color: var(--ink);
}
.feed-more {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--muted);
  font-size: 13px;
}
.feed-more:hover {
  color: var(--green);
}
.feed-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
.feed-skeleton {
  height: 355px;
  border-radius: 12px;
}
.feed-footer {
  display: flex;
  justify-content: center;
  padding: 22px 0 3px;
}
.home-aside {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.aside-card {
  padding: 17px 17px 15px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 2px 9px rgba(31, 35, 41, 0.025);
}
.search-card {
  display: flex;
  gap: 8px;
  align-items: center;
}
.search-control {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  padding: 0 10px;
  height: 34px;
  border: 1px solid var(--line);
  border-radius: 8px;
  color: var(--muted);
}
.search-control:focus-within {
  border-color: rgba(30, 77, 69, 0.45);
  box-shadow: 0 0 0 3px rgba(30, 77, 69, 0.05);
}
.search-control input {
  width: 100%;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--ink);
  font-size: 13px;
}
.search-control input::placeholder {
  color: #a0a8ae;
}
.search-card .btn {
  min-height: 34px;
  padding: 6px 12px;
  border-radius: 8px;
}
.aside-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}
.aside-head h2 {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: var(--ink);
}
.aside-head > a {
  display: inline-flex;
  color: var(--muted);
}
.aside-head > a:hover {
  color: var(--green);
}
.aside-list {
  display: flex;
  flex-direction: column;
}
.aside-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 0;
  border-top: 1px solid rgba(29, 33, 41, 0.055);
  color: var(--ink-soft);
  font-size: 13px;
}
.aside-row:hover {
  color: var(--green);
}
.aside-row small {
  color: var(--muted);
  font-size: 11px;
}
.hot-list {
  margin: 0;
  padding: 0;
  list-style: none;
}
.hot-list li {
  display: flex;
  gap: 9px;
  align-items: flex-start;
  padding: 8px 0;
  border-top: 1px solid rgba(29, 33, 41, 0.055);
}
.hot-index {
  flex-shrink: 0;
  width: 19px;
  color: var(--accent);
  font-family: Georgia, serif;
  font-size: 17px;
  line-height: 1.4;
}
.hot-list div {
  min-width: 0;
}
.hot-list a {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  color: var(--ink-soft);
  font-size: 13px;
  line-height: 1.6;
}
.hot-list a:hover {
  color: var(--green);
}
.hot-list small {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin-top: 4px;
  color: var(--muted);
  font-size: 10px;
}
.aside-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}
.aside-tags a {
  padding: 4px 9px;
  border-radius: 6px;
  background: #f4f6f7;
  color: var(--ink-soft);
  font-size: 12px;
}
.aside-tags a:hover {
  background: rgba(30, 77, 69, 0.08);
  color: var(--green);
}
@media (max-width: 1000px) {
  .home-layout {
    grid-template-columns: 1fr;
  }
  .home-aside {
    display: grid;
    grid-template-columns: 1fr 1fr;
    align-items: start;
  }
  .search-card {
    grid-column: 1 / -1;
  }
}
@media (max-width: 760px) {
  .feed-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 560px) {
  .home-page {
    padding-top: 14px;
  }
  .home-hero {
    margin-bottom: 14px;
    border-radius: 10px;
  }
  .home-hero img {
    height: 190px;
  }
  .home-aside {
    grid-template-columns: 1fr;
  }
}
</style>
