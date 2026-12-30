<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DOMPurify from 'dompurify'
import { marked } from 'marked'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Clock3,
  ListTree,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-vue-next'
import { aiKnowledgeApi } from '../api'
import AiKnowledgeTree from '../components/AiKnowledgeTree.vue'
import ImageLightbox from '../components/ImageLightbox.vue'
import { formatDate, formatNumber } from '../utils/format'
import { cleanText, setPageSeo } from '../utils/seo'

const route = useRoute()
const router = useRouter()

const overview = ref(null)
const overviewLoading = ref(true)
const overviewError = ref('')
const article = ref(null)
const articleLoading = ref(true)
const articleError = ref('')
const mobileCatalogOpen = ref(false)
const imageViewerOpen = ref(false)
const imageViewerSrc = ref('')
const imageViewerAlt = ref('')
const imageViewerSourceWidth = ref(0)
const activeHeadingId = ref('')
const readingProgress = ref(0)

let articleRequest = 0
let scrollFrame = 0

const activeCatalogId = computed(() => article.value?.breadcrumbs?.slice(-1)[0]?.id || '')
const activePathIds = computed(() => (article.value?.breadcrumbs || []).map((item) => item.id))

const rendered = computed(() => {
  const source = article.value?.contentMarkdown || ''
  if (!source) return { html: '', toc: [] }
  const clean = DOMPurify.sanitize(marked.parse(source))
  const doc = new DOMParser().parseFromString(clean, 'text/html')
  const toc = []
  doc.querySelectorAll('h2, h3').forEach((heading) => {
    const text = (heading.textContent || '').replace(/\s+/g, ' ').trim()
    if (!text) return
    const id = `knowledge-heading-${toc.length + 1}`
    heading.id = id
    toc.push({ id, text, level: heading.tagName === 'H2' ? 2 : 3 })
  })
  doc.querySelectorAll('a[href]').forEach((link) => {
    const href = link.getAttribute('href') || ''
    if (href.startsWith('/')) {
      link.removeAttribute('target')
    } else if (/^https?:\/\//i.test(href)) {
      link.setAttribute('target', '_blank')
      link.setAttribute('rel', 'noopener noreferrer')
    }
  })
  doc.querySelectorAll('img').forEach((image) => {
    image.setAttribute('loading', 'lazy')
    image.setAttribute('decoding', 'async')
    image.setAttribute('referrerpolicy', 'no-referrer')
    image.setAttribute('role', 'button')
    image.setAttribute('tabindex', '0')
    const alt = (image.getAttribute('alt') || '').trim()
    image.setAttribute('aria-label', alt ? `点击放大图片：${alt}` : '点击放大图片')
    if (!image.getAttribute('title')) image.setAttribute('title', '点击放大查看')
  })
  return { html: doc.body.innerHTML, toc }
})

const toc = computed(() => rendered.value.toc)

function toIsoDate(value) {
  const text = String(value || '').trim()
  if (!text) return undefined
  const iso = text.includes('T') ? text : text.replace(' ', 'T')
  if (iso.endsWith('Z') || iso.includes('+')) return iso
  return `${iso}+08:00`
}

function applyOverviewSeo() {
  const base = overview.value?.base
  setPageSeo({
    title: 'AI知识库 - 吴哥博客 | 从入门到进阶的 AI 学习地图',
    description:
      base?.description ||
      '浏览吴哥博客 AI 知识库：按模块、章节整理的 AI 工具、AI 编程、应用场景与学习资源，从入门到进阶，持续更新。',
    path: '/ai-knowledge',
  })
}

function applyArticleSeo(item) {
  let description = (item.summary || '').trim()
  if (Array.from(description).length < 30) {
    description = cleanText(item.contentMarkdown)
  }
  description = Array.from(description).slice(0, 155).join('')
  if (Array.from(description).length < 30) {
    description = `${item.title}，来自吴哥博客 AI 知识库，整理 AI 工具、AI 编程与应用场景的实用知识。`
  }
  setPageSeo({
    title: `${item.title} - AI知识库 | 吴哥博客`,
    description,
    path: `/ai-knowledge/${item.slug}`,
    image: item.coverUrl || undefined,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: item.title,
      description,
      datePublished: toIsoDate(item.publishedAt),
      dateModified: toIsoDate(item.updatedAt),
      inLanguage: 'zh-CN',
      isPartOf: item.base?.name ? { '@type': 'Course', name: item.base.name } : undefined,
    },
  })
}

function updateHeadingState() {
  const root = document.querySelector('.knowledge-article-body')
  if (!root) {
    activeHeadingId.value = ''
    return
  }
  const headings = Array.from(root.querySelectorAll('h2, h3'))
  if (!headings.length) {
    activeHeadingId.value = ''
    return
  }
  let current = headings[0].id
  for (const heading of headings) {
    if (heading.getBoundingClientRect().top <= 130) current = heading.id
    else break
  }
  activeHeadingId.value = current
}

function updateReadingProgress() {
  const max = document.documentElement.scrollHeight - window.innerHeight
  readingProgress.value = max > 0 ? Math.min(100, Math.max(0, Math.round((window.scrollY / max) * 100))) : 100
}

function onWindowScroll() {
  if (scrollFrame) return
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0
    updateHeadingState()
    updateReadingProgress()
  })
}

async function loadArticle(slug) {
  const request = ++articleRequest
  articleLoading.value = true
  articleError.value = ''
  activeHeadingId.value = ''
  try {
    const data = await aiKnowledgeApi.article(slug)
    if (request !== articleRequest) return
    article.value = data
    applyArticleSeo(data)
  } catch (err) {
    if (request !== articleRequest) return
    article.value = null
    articleError.value = err.message
    setPageSeo({
      title: '知识文档未找到 - 吴哥博客 | AI 知识库',
      description: '这篇知识文档可能已经调整或下线，返回吴哥博客 AI 知识库，继续按模块和章节探索 AI 知识。',
      path: '/ai-knowledge',
      noindex: true,
    })
  } finally {
    if (request === articleRequest) {
      articleLoading.value = false
      nextTick(() => {
        updateHeadingState()
        updateReadingProgress()
      })
    }
  }
}

async function loadOverview() {
  overviewLoading.value = true
  overviewError.value = ''
  try {
    const data = await aiKnowledgeApi.overview()
    overview.value = data
    applyOverviewSeo()
    const slug = typeof route.params.slug === 'string' ? route.params.slug : ''
    if (slug) {
      await loadArticle(slug)
    } else if (data.defaultArticleSlug) {
      await router.replace({ name: 'ai-knowledge', params: { slug: data.defaultArticleSlug } })
    } else {
      articleLoading.value = false
      articleError.value = '知识库还没有可阅读的文档'
    }
  } catch (err) {
    overviewError.value = err.message
    articleLoading.value = false
    setPageSeo({
      title: 'AI知识库暂时打不开 - 吴哥博客',
      description: 'AI 知识库暂时无法加载，请稍后重试，或先浏览吴哥博客的文章与 AI 工具库。',
      path: '/ai-knowledge',
      noindex: true,
    })
  } finally {
    overviewLoading.value = false
  }
}

function retryArticle() {
  const slug =
    (typeof route.params.slug === 'string' && route.params.slug) || overview.value?.defaultArticleSlug
  if (slug) loadArticle(slug)
}

function scrollToHeading(id) {
  const element = document.getElementById(id)
  if (!element) return
  activeHeadingId.value = id
  const top = element.getBoundingClientRect().top + window.scrollY - 98
  window.scrollTo({ top, behavior: 'smooth' })
}

function handleContentClick(event) {
  const target = event.target instanceof Element ? event.target : null
  const image = target?.closest('.knowledge-article-body img')
  if (image) {
    event.preventDefault()
    event.stopPropagation()
    openImageViewer(image)
    return
  }
  const link = target?.closest('a')
  if (!link) return
  const href = link.getAttribute('href') || ''
  if (href.startsWith('/')) {
    event.preventDefault()
    mobileCatalogOpen.value = false
    router.push(href)
  }
}

function handleContentKeydown(event) {
  if (event.key !== 'Enter' && event.key !== ' ') return
  const target = event.target
  if (!(target instanceof HTMLImageElement) || !target.closest('.knowledge-article-body')) return
  event.preventDefault()
  openImageViewer(target)
}

function openImageViewer(image) {
  const src = image.currentSrc || image.getAttribute('src') || ''
  if (!src) return
  mobileCatalogOpen.value = false
  imageViewerSrc.value = src
  imageViewerAlt.value = (image.getAttribute('alt') || '').trim()
  imageViewerSourceWidth.value = Math.round(image.getBoundingClientRect().width)
  imageViewerOpen.value = true
}

function closeImageViewer() {
  imageViewerOpen.value = false
}

function closeMobileCatalog() {
  mobileCatalogOpen.value = false
}

watch(
  () => route.params.slug,
  (slug) => {
    mobileCatalogOpen.value = false
    closeImageViewer()
    if (!overview.value) return
    if (slug) loadArticle(String(slug))
    else if (overview.value.defaultArticleSlug) {
      router.replace({ name: 'ai-knowledge', params: { slug: overview.value.defaultArticleSlug } })
    }
  },
)

watch([mobileCatalogOpen, imageViewerOpen], ([catalogOpen, viewerOpen]) => {
  document.body.style.overflow = catalogOpen || viewerOpen ? 'hidden' : ''
})

onMounted(() => {
  window.addEventListener('scroll', onWindowScroll, { passive: true })
  window.addEventListener('resize', onWindowScroll, { passive: true })
  loadOverview()
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', onWindowScroll)
  window.removeEventListener('resize', onWindowScroll)
  if (scrollFrame) cancelAnimationFrame(scrollFrame)
  document.body.style.overflow = ''
})
</script>

<template>
  <div class="ai-knowledge-page">
    <div v-if="overviewLoading" class="container knowledge-initial-loading" aria-busy="true" aria-label="正在加载知识库">
      <div class="skeleton initial-hero"></div>
      <div class="initial-layout">
        <div class="skeleton initial-side"></div>
        <div class="skeleton initial-main"></div>
        <div class="skeleton initial-toc"></div>
      </div>
    </div>

    <div v-else-if="overviewError" class="container page knowledge-fatal">
      <div class="state surface">
        <span class="state-icon"><BookOpen :size="22" /></span>
        <strong>知识库暂时没有加载出来</strong>
        <p>{{ overviewError }}</p>
        <button type="button" class="btn btn-outline btn-sm" @click="loadOverview">
          <RefreshCw :size="14" /> 重新加载
        </button>
      </div>
    </div>

    <template v-else-if="overview">
      <section class="knowledge-hero">
        <span class="hero-ring hero-ring-one" aria-hidden="true"></span>
        <span class="hero-ring hero-ring-two" aria-hidden="true"></span>
        <div class="container hero-inner">
          <div class="hero-top">
            <div class="hero-copy">
              <span class="hero-kicker"><Sparkles :size="13" /> AI KNOWLEDGE BASE</span>
              <h1>把零散的 AI 知识，<br /><em>连成自己的地图。</em></h1>
              <p>{{ overview.base.description }}</p>
              <div class="hero-actions">
                <RouterLink
                  :to="`/ai-knowledge/${overview.defaultArticleSlug}`"
                  class="hero-start"
                >
                  <BookOpen :size="16" /> 从第一篇开始读
                </RouterLink>
                <span class="hero-keywords">{{ overview.base.keywords.join(' · ') }}</span>
              </div>
            </div>
            <div class="hero-stats" aria-label="知识库数据">
              <div class="hero-stat">
                <strong>{{ formatNumber(overview.articleCount) }}</strong>
                <span>收录文档</span>
              </div>
              <div class="hero-stat">
                <strong>{{ overview.moduleCount }}</strong>
                <span>知识模块</span>
              </div>
              <div class="hero-stat">
                <strong>{{ overview.chapterCount }}</strong>
                <span>章节目录</span>
              </div>
              <div class="hero-stat">
                <strong>{{ formatNumber(overview.totalReadingMinutes) }}</strong>
                <span>预计阅读分钟</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div class="container knowledge-layout">
        <aside class="catalog-aside" aria-label="知识库目录">
          <div class="catalog-card">
            <div class="catalog-head">
              <span class="catalog-kicker">KNOWLEDGE TREE</span>
              <div class="catalog-title">
                <h2>知识目录</h2>
                <span>{{ overview.articleCount }} 篇</span>
              </div>
            </div>
            <AiKnowledgeTree
              :nodes="overview.catalog"
              :active-id="activeCatalogId"
              :active-path-ids="activePathIds"
              @select="closeMobileCatalog"
            />
          </div>
        </aside>

        <main class="knowledge-reader">
          <div class="mobile-reader-head">
            <button type="button" class="mobile-catalog-trigger" @click="mobileCatalogOpen = true">
              <ListTree :size="16" /> 知识目录
            </button>
            <span>{{ article?.title || 'AI 知识库' }}</span>
          </div>

          <div v-if="articleLoading" class="reader-skeleton" aria-busy="true" aria-label="正在加载知识文档">
            <div class="skeleton reader-crumb"></div>
            <div class="reader-skeleton-card">
              <div class="skeleton skeleton-heading"></div>
              <div class="skeleton skeleton-meta"></div>
              <div class="skeleton skeleton-rule"></div>
              <div v-for="index in 8" :key="index" class="skeleton skeleton-paragraph" :class="{ short: index === 3 || index === 7 }"></div>
            </div>
          </div>

          <div v-else-if="articleError" class="state surface reader-error">
            <span class="state-icon"><BookOpen :size="22" /></span>
            <strong>这篇知识文档暂时打不开</strong>
            <p>{{ articleError }}</p>
            <div class="reader-error-actions">
              <RouterLink
                v-if="overview.defaultArticleSlug"
                :to="`/ai-knowledge/${overview.defaultArticleSlug}`"
                class="btn btn-primary btn-sm"
              >
                回到知识库首页
              </RouterLink>
              <button type="button" class="btn btn-outline btn-sm" @click="retryArticle">
                <RefreshCw :size="14" /> 重新加载
              </button>
            </div>
          </div>

          <template v-else-if="article">
            <nav class="article-breadcrumbs" aria-label="知识文档路径">
              <RouterLink to="/ai-knowledge"><BookOpen :size="13" /> AI 知识库</RouterLink>
              <template v-for="(crumb, index) in article.breadcrumbs" :key="crumb.id">
                <ChevronRight :size="12" aria-hidden="true" />
                <RouterLink
                  v-if="crumb.articleSlug && index < article.breadcrumbs.length - 1"
                  :to="`/ai-knowledge/${crumb.articleSlug}`"
                >
                  {{ crumb.title }}
                </RouterLink>
                <span v-else class="current-crumb">{{ crumb.title }}</span>
              </template>
            </nav>

            <article class="knowledge-article-card">
              <div class="reading-progress" aria-hidden="true">
                <span :style="{ width: `${readingProgress}%` }"></span>
              </div>
              <header class="article-head">
                <div class="article-label">AI KNOWLEDGE · 知识文档</div>
                <h1>{{ article.title }}</h1>
                <div class="article-meta">
                  <span><Clock3 :size="14" /> {{ article.readingMinutes }} 分钟阅读</span>
                  <span class="meta-sep"></span>
                  <span><CalendarDays :size="14" /> 更新于 {{ formatDate(article.updatedAt) }}</span>
                </div>
              </header>
              <div class="article-rule"></div>

              <div
                v-if="article.contentMarkdown"
                class="knowledge-article-body"
                @click="handleContentClick"
                @keydown="handleContentKeydown"
                v-html="rendered.html"
              ></div>
              <p v-else class="empty-article">这篇文章暂时没有正文内容。</p>

              <footer v-if="article.previous || article.next" class="article-pager">
                <RouterLink
                  v-if="article.previous"
                  :to="`/ai-knowledge/${article.previous.slug}`"
                  class="pager-card pager-prev"
                >
                  <span class="pager-dir"><ArrowLeft :size="14" /> 上一篇</span>
                  <strong>{{ article.previous.title }}</strong>
                </RouterLink>
                <span v-else class="pager-space"></span>
                <RouterLink
                  v-if="article.next"
                  :to="`/ai-knowledge/${article.next.slug}`"
                  class="pager-card pager-next"
                >
                  <span class="pager-dir">下一篇 <ArrowRight :size="14" /></span>
                  <strong>{{ article.next.title }}</strong>
                </RouterLink>
                <span v-else class="pager-space"></span>
              </footer>
            </article>
          </template>
        </main>

        <aside v-if="!articleLoading && article" class="knowledge-toc" aria-label="本文大纲">
          <div class="toc-card">
            <span class="toc-kicker">ON THIS PAGE</span>
            <h2>本文大纲</h2>
            <nav v-if="toc.length" class="toc-nav">
              <a
                v-for="item in toc"
                :key="item.id"
                :href="`#${item.id}`"
                :class="{ active: item.id === activeHeadingId, sub: item.level === 3 }"
                @click.prevent="scrollToHeading(item.id)"
              >
                {{ item.text }}
              </a>
            </nav>
            <p v-else class="toc-empty">这篇文章内容较短，暂时没有分节小标题。</p>
          </div>
          <div class="toc-note">
            <Sparkles :size="14" />
            <p>知识内容来自公开资料整理，关键信息建议到原始来源交叉核验。</p>
          </div>
        </aside>
      </div>
    </template>

    <Teleport to="body">
      <Transition name="catalog-drawer">
        <div v-if="mobileCatalogOpen" class="mobile-catalog-overlay" @click.self="closeMobileCatalog">
          <aside class="mobile-catalog-panel" aria-label="知识库目录">
            <header class="mobile-catalog-head">
              <div>
                <span>KNOWLEDGE TREE</span>
                <h2>知识目录</h2>
              </div>
              <button type="button" aria-label="关闭知识目录" @click="closeMobileCatalog">
                <X :size="19" />
              </button>
            </header>
            <div class="mobile-catalog-body">
              <AiKnowledgeTree
                :nodes="overview?.catalog || []"
                :active-id="activeCatalogId"
                :active-path-ids="activePathIds"
                @select="closeMobileCatalog"
              />
            </div>
          </aside>
        </div>
      </Transition>
    </Teleport>

    <ImageLightbox
      v-model:open="imageViewerOpen"
      :src="imageViewerSrc"
      :alt="imageViewerAlt"
      :source-width="imageViewerSourceWidth"
    />
  </div>
</template>

<style scoped>
.ai-knowledge-page {
  min-height: 74vh;
  padding-bottom: 60px;
  background: linear-gradient(180deg, #edf3f0 0, #f5f6f8 500px, var(--paper) 100%);
}

.knowledge-hero {
  position: relative;
  overflow: hidden;
  padding: 51px 0 45px;
  color: #f8f5ed;
  background:
    radial-gradient(circle at 88% 4%, rgba(247, 156, 107, 0.31), transparent 29%),
    radial-gradient(circle at 4% 100%, rgba(61, 189, 159, 0.25), transparent 31%),
    linear-gradient(132deg, #102d29 0%, #143e36 47%, #1c5448 100%);
}

.knowledge-hero::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0.1;
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.45) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.45) 1px, transparent 1px);
  background-size: 62px 62px;
  mask-image: linear-gradient(90deg, #000 0, transparent 75%);
}

.hero-ring {
  position: absolute;
  pointer-events: none;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 50%;
}

.hero-ring-one {
  width: 470px;
  height: 470px;
  top: -255px;
  right: -78px;
}

.hero-ring-two {
  width: 280px;
  height: 280px;
  top: -155px;
  right: 5px;
}

.hero-inner {
  position: relative;
  z-index: 1;
}

.hero-top {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 28px;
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
  margin: 15px 0 15px;
  font-family: var(--serif);
  font-size: clamp(33px, 4.4vw, 52px);
  font-weight: 700;
  line-height: 1.27;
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
  bottom: 2px;
  height: 7px;
  border-radius: 99px;
  background: rgba(244, 153, 98, 0.28);
  z-index: -1;
}

.hero-copy > p {
  max-width: 625px;
  margin: 0;
  color: rgba(238, 247, 241, 0.74);
  font-size: 13.5px;
  line-height: 1.9;
}

.hero-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px 17px;
  margin-top: 20px;
}

.hero-start {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 38px;
  padding: 5px 14px;
  border: 1px solid rgba(255, 210, 168, 0.4);
  border-radius: 11px;
  background: rgba(255, 196, 137, 0.12);
  color: #ffd3a9;
  font-size: 11.5px;
  font-weight: 700;
  transition: background 0.18s ease, transform 0.18s ease;
}

.hero-start:hover {
  background: rgba(255, 196, 137, 0.23);
  transform: translateY(-1px);
}

.hero-keywords {
  color: rgba(231, 245, 237, 0.57);
  font-size: 11px;
  letter-spacing: 0.03em;
}

.hero-stats {
  flex: 0 0 auto;
  display: flex;
  padding: 7px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 21px;
  background: rgba(255, 255, 255, 0.075);
  box-shadow: 0 16px 36px rgba(2, 16, 13, 0.13);
  backdrop-filter: blur(12px);
}

.hero-stat {
  min-width: 78px;
  padding: 10px 13px;
  text-align: left;
}

.hero-stat + .hero-stat {
  border-left: 1px solid rgba(255, 255, 255, 0.13);
}

.hero-stat strong {
  display: block;
  color: #fffdf6;
  font-family: var(--serif);
  font-size: 24px;
  font-weight: 700;
  line-height: 1.25;
  letter-spacing: -0.02em;
}

.hero-stat span {
  display: block;
  margin-top: 5px;
  color: rgba(232, 246, 239, 0.67);
  font-size: 10px;
  letter-spacing: 0.02em;
  white-space: nowrap;
}

.knowledge-layout {
  display: grid;
  grid-template-columns: 260px minmax(0, 1fr) 188px;
  align-items: start;
  gap: 20px;
  padding-top: 30px;
  padding-bottom: 10px;
}

.catalog-aside {
  position: sticky;
  top: 94px;
  height: calc(100vh - 112px);
  min-height: 380px;
}

.catalog-card {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  padding: 18px 12px 12px;
  border: 1px solid var(--line);
  border-radius: 21px;
  background: #fff;
  box-shadow: 0 12px 32px rgba(25, 45, 40, 0.05);
}

.catalog-head {
  padding: 1px 5px 12px;
}

.catalog-kicker {
  display: block;
  color: var(--accent-dark);
  font-size: 9px;
  font-weight: 750;
  letter-spacing: 0.17em;
}

.catalog-title {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
}

.catalog-title h2 {
  margin: 2px 0 0;
  font-family: var(--serif);
  font-size: 21px;
  line-height: 1.4;
}

.catalog-title span {
  color: #91a098;
  font-size: 10.5px;
  white-space: nowrap;
}

.knowledge-reader {
  min-width: 0;
}

.mobile-reader-head {
  display: none;
}

.article-breadcrumbs {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin: 2px 3px 14px;
  color: #94a29b;
  font-size: 11.5px;
  line-height: 1.65;
}

.article-breadcrumbs a {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: #5c7067;
  transition: color 0.18s ease;
}

.article-breadcrumbs a:hover {
  color: var(--green);
}

.article-breadcrumbs .current-crumb {
  max-width: 100%;
  color: #263e36;
  font-weight: 650;
}

.knowledge-article-card {
  position: relative;
  overflow: hidden;
  padding: 38px 37px 32px;
  border: 1px solid var(--line);
  border-radius: 24px;
  background: #fff;
  box-shadow: 0 9px 30px rgba(25, 45, 40, 0.045);
}

.reading-progress {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: #eef3f0;
}

.reading-progress span {
  display: block;
  height: 100%;
  border-radius: 0 99px 99px 0;
  background: linear-gradient(90deg, var(--green), #78b6a3);
  transition: width 0.18s ease;
}

.article-label {
  color: var(--accent-dark);
  font-size: 9.5px;
  font-weight: 750;
  letter-spacing: 0.16em;
}

.article-head h1 {
  margin: 12px 0 13px;
  overflow-wrap: anywhere;
  color: #1e352e;
  font-family: var(--serif);
  font-size: clamp(28px, 3.6vw, 39px);
  font-weight: 700;
  line-height: 1.35;
  letter-spacing: -0.005em;
}

.article-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  color: #84958d;
  font-size: 11.5px;
}

.article-meta span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.article-meta .meta-sep {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: #b3c0b9;
}

.article-rule {
  height: 1px;
  margin: 22px 0 27px;
  background: linear-gradient(90deg, #dfeae4, #edf3ef 65%, transparent);
}

.knowledge-article-body {
  min-width: 0;
  color: #374a42;
  font-size: 14.5px;
  line-height: 1.95;
  overflow-wrap: anywhere;
}

.knowledge-article-body :deep(h1),
.knowledge-article-body :deep(h2),
.knowledge-article-body :deep(h3),
.knowledge-article-body :deep(h4) {
  color: #203d33;
  font-family: var(--serif);
  font-weight: 700;
  line-height: 1.45;
  scroll-margin-top: 100px;
}

.knowledge-article-body :deep(h1) {
  margin: 30px 0 14px;
  font-size: 30px;
}

.knowledge-article-body :deep(h2) {
  margin: 34px 0 13px;
  padding-bottom: 9px;
  border-bottom: 1px solid #e7efeb;
  font-size: 25px;
}

.knowledge-article-body :deep(h3) {
  margin: 27px 0 9px;
  font-size: 19px;
}

.knowledge-article-body :deep(h4) {
  margin: 21px 0 8px;
  font-size: 16px;
}

.knowledge-article-body :deep(p) {
  margin: 0 0 16px;
}

.knowledge-article-body :deep(strong) {
  color: #1e4235;
  font-weight: 750;
}

.knowledge-article-body :deep(p > strong:first-child) {
  display: block;
  margin: 10px 0 2px;
  font-size: 1.04em;
}

.knowledge-article-body :deep(a) {
  color: var(--green);
  text-decoration: underline;
  text-decoration-color: rgba(30, 107, 89, 0.34);
  text-underline-offset: 3px;
}

.knowledge-article-body :deep(a:hover) {
  color: var(--accent-dark);
  text-decoration-color: currentColor;
}

.knowledge-article-body :deep(ul),
.knowledge-article-body :deep(ol) {
  margin: 0 0 18px;
  padding-left: 1.45em;
}

.knowledge-article-body :deep(li) {
  margin: 5px 0;
}

.knowledge-article-body :deep(li::marker) {
  color: #70a798;
}

.knowledge-article-body :deep(blockquote) {
  margin: 18px 0;
  padding: 12px 17px;
  border-left: 3px solid #79ab9d;
  border-radius: 0 12px 12px 0;
  background: #f3f8f5;
  color: #4c685c;
}

.knowledge-article-body :deep(blockquote p:last-child) {
  margin-bottom: 0;
}

.knowledge-article-body :deep(code) {
  padding: 2px 5px;
  border-radius: 5px;
  background: #edf4f0;
  color: #24584c;
  font-size: 0.9em;
}

.knowledge-article-body :deep(pre) {
  margin: 17px 0;
  padding: 16px 18px;
  overflow-x: auto;
  border-radius: 13px;
  background: #17342d;
  color: #e9f3ec;
  font-size: 12px;
  line-height: 1.75;
}

.knowledge-article-body :deep(pre code) {
  padding: 0;
  background: transparent;
  color: inherit;
}

.knowledge-article-body :deep(table) {
  display: block;
  width: 100%;
  margin: 18px 0;
  overflow-x: auto;
  border-collapse: collapse;
  font-size: 12px;
  line-height: 1.65;
}

.knowledge-article-body :deep(th),
.knowledge-article-body :deep(td) {
  min-width: 88px;
  padding: 8px 10px;
  border: 1px solid #dfe9e4;
  text-align: left;
  vertical-align: top;
  white-space: normal;
}

.knowledge-article-body :deep(th) {
  background: #f2f8f5;
  color: #2a4e41;
  font-weight: 700;
}

.knowledge-article-body :deep(img) {
  display: block;
  max-width: 100%;
  height: auto;
  margin: 17px auto;
  border-radius: 12px;
  box-shadow: 0 5px 20px rgba(24, 51, 42, 0.07);
  cursor: zoom-in;
  transition: box-shadow 0.18s ease, filter 0.18s ease;
}

.knowledge-article-body :deep(img:hover) {
  box-shadow: 0 9px 30px rgba(24, 51, 42, 0.14);
  filter: brightness(1.02);
}

.knowledge-article-body :deep(img:focus-visible) {
  outline: 2px solid var(--green);
  outline-offset: 4px;
}

.knowledge-article-body :deep(hr) {
  margin: 29px 0;
  border: 0;
  border-top: 1px solid #e0eae5;
}

.empty-article {
  margin: 15px 0 0;
  color: #84958d;
  font-size: 13px;
}

.article-pager {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-top: 38px;
  padding-top: 25px;
  border-top: 1px solid #e7eeea;
}

.pager-card {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
  padding: 13px 15px;
  border: 1px solid var(--line);
  border-radius: 13px;
  background: #fbfcf9;
  transition: border-color 0.18s ease, background 0.18s ease, transform 0.18s ease;
}

.pager-card:hover {
  border-color: rgba(30, 107, 89, 0.28);
  background: #f3f9f5;
  transform: translateY(-2px);
}

.pager-next {
  align-items: flex-end;
  text-align: right;
}

.pager-dir {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--accent-dark);
  font-size: 10px;
  font-weight: 700;
}

.pager-card strong {
  display: -webkit-box;
  overflow: hidden;
  color: #2e463c;
  font-size: 12.5px;
  font-weight: 650;
  line-height: 1.6;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.pager-space {
  min-width: 0;
}

.knowledge-toc {
  position: sticky;
  top: 96px;
  display: flex;
  flex-direction: column;
  gap: 13px;
}

.toc-card {
  padding: 17px 14px 15px;
  border: 1px solid var(--line);
  border-radius: 18px;
  background: #fff;
  box-shadow: 0 9px 25px rgba(25, 45, 40, 0.04);
}

.toc-kicker {
  display: block;
  color: var(--accent-dark);
  font-size: 8.5px;
  font-weight: 750;
  letter-spacing: 0.14em;
}

.toc-card h2 {
  margin: 2px 0 11px;
  font-family: var(--serif);
  font-size: 18px;
  line-height: 1.4;
}

.toc-nav {
  display: flex;
  flex-direction: column;
  gap: 1px;
  max-height: 43vh;
  overflow: auto;
  scrollbar-width: thin;
}

.toc-nav a {
  display: block;
  padding: 5px 6px 5px 10px;
  border-left: 2px solid transparent;
  border-radius: 0 6px 6px 0;
  color: #788c83;
  font-size: 10.5px;
  line-height: 1.55;
  transition: color 0.18s ease, background 0.18s ease, border-color 0.18s ease;
}

.toc-nav a:hover {
  background: #f3f8f5;
  color: var(--green);
}

.toc-nav a.sub {
  padding-left: 19px;
  color: #93a29a;
  font-size: 10px;
}

.toc-nav a.active {
  border-left-color: var(--green);
  background: #ecf6f1;
  color: var(--green);
  font-weight: 700;
}

.toc-empty {
  margin: 0;
  color: #8d9d95;
  font-size: 10.5px;
  line-height: 1.8;
}

.toc-note {
  display: flex;
  gap: 7px;
  align-items: flex-start;
  padding: 13px 14px;
  border-radius: 16px;
  background: linear-gradient(135deg, #f7f0e5, #edf5ef);
  color: #8e7e69;
}

.toc-note svg {
  flex: 0 0 auto;
  margin-top: 1px;
  color: var(--accent-dark);
}

.toc-note p {
  margin: 0;
  font-size: 10px;
  line-height: 1.75;
}

.mobile-catalog-overlay {
  position: fixed;
  inset: 0;
  z-index: 90;
  display: flex;
  background: rgba(10, 27, 23, 0.5);
  backdrop-filter: blur(4px);
}

.mobile-catalog-panel {
  display: flex;
  flex-direction: column;
  width: min(350px, 88vw);
  height: 100%;
  padding: 22px 14px 16px;
  background: #fffdf9;
  box-shadow: 20px 0 55px rgba(7, 25, 21, 0.22);
}

.mobile-catalog-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  padding: 0 7px 13px;
}

.mobile-catalog-head span {
  display: block;
  color: var(--accent-dark);
  font-size: 8.5px;
  font-weight: 750;
  letter-spacing: 0.16em;
}

.mobile-catalog-head h2 {
  margin: 2px 0 0;
  font-family: var(--serif);
  font-size: 24px;
}

.mobile-catalog-head button {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: 50%;
  background: #edf3ef;
  color: #647a71;
}

.mobile-catalog-body {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.catalog-drawer-enter-active,
.catalog-drawer-leave-active {
  transition: opacity 0.2s ease;
}

.catalog-drawer-enter-from,
.catalog-drawer-leave-to {
  opacity: 0;
}

.catalog-drawer-enter-active .mobile-catalog-panel,
.catalog-drawer-leave-active .mobile-catalog-panel {
  transition: transform 0.2s ease;
}

.catalog-drawer-enter-from .mobile-catalog-panel,
.catalog-drawer-leave-to .mobile-catalog-panel {
  transform: translateX(-25px);
}

.reader-error {
  min-height: 380px;
  border-radius: 22px;
}

.reader-error-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-top: 5px;
}

.reader-skeleton {
  padding-top: 1px;
}

.reader-crumb {
  width: 215px;
  height: 16px;
  margin: 5px 3px 17px;
  border-radius: 6px;
}

.reader-skeleton-card {
  min-height: 600px;
  padding: 38px 37px;
  border: 1px solid rgba(31, 43, 37, 0.06);
  border-radius: 24px;
  background: #fff;
}

.skeleton-heading {
  width: 75%;
  height: 31px;
  border-radius: 9px;
}

.skeleton-meta {
  width: 34%;
  height: 11px;
  margin-top: 15px;
}

.skeleton-rule {
  width: 100%;
  height: 1px;
  margin: 31px 0 27px;
  border-radius: 0;
}

.skeleton-paragraph {
  width: 100%;
  height: 12px;
  margin-top: 15px;
}

.skeleton-paragraph.short {
  width: 63%;
}

.knowledge-initial-loading {
  padding-top: 43px;
}

.initial-hero {
  height: 300px;
  border-radius: 26px;
}

.initial-layout {
  display: grid;
  grid-template-columns: 260px minmax(0, 1fr) 188px;
  gap: 20px;
  margin-top: 29px;
}

.initial-side {
  height: 480px;
  border-radius: 21px;
}

.initial-main {
  height: 630px;
  border-radius: 24px;
}

.initial-toc {
  height: 260px;
  border-radius: 18px;
}

.knowledge-fatal .state {
  min-height: 360px;
  border-radius: 24px;
}

@media (max-width: 1080px) {
  .knowledge-layout {
    grid-template-columns: 238px minmax(0, 1fr) 168px;
    gap: 15px;
  }
  .knowledge-article-card {
    padding: 32px 27px 28px;
  }
  .hero-stat {
    min-width: 68px;
    padding: 10px 10px;
  }
  .hero-stat strong {
    font-size: 21px;
  }
  .hero-stat span {
    font-size: 9px;
  }
  .initial-layout {
    grid-template-columns: 238px minmax(0, 1fr) 168px;
    gap: 15px;
  }
}

@media (max-width: 940px) {
  .knowledge-layout {
    grid-template-columns: minmax(0, 1fr);
  }
  .catalog-aside,
  .knowledge-toc {
    display: none;
  }
  .mobile-reader-head {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 13px;
  }
  .mobile-catalog-trigger {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 36px;
    padding: 5px 12px;
    border: 1px solid rgba(30, 107, 89, 0.19);
    border-radius: 10px;
    background: #fff;
    color: var(--green);
    font-size: 11.5px;
    font-weight: 700;
  }
  .mobile-reader-head > span {
    min-width: 0;
    overflow: hidden;
    color: #6f8179;
    font-size: 11.5px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .initial-layout {
    grid-template-columns: 1fr;
  }
  .initial-side,
  .initial-toc {
    display: none;
  }
}

@media (max-width: 760px) {
  .knowledge-hero {
    padding: 34px 0 31px;
  }
  .hero-top {
    align-items: flex-start;
    flex-direction: column;
    gap: 22px;
  }
  .hero-copy h1 {
    margin: 12px 0 12px;
    font-size: clamp(31px, 7vw, 42px);
  }
  .hero-copy > p {
    font-size: 12.5px;
    line-height: 1.8;
  }
  .hero-stats {
    width: 100%;
    padding: 5px;
    border-radius: 18px;
  }
  .hero-stat {
    flex: 1;
    min-width: 0;
    padding: 9px 7px;
  }
  .hero-stat strong {
    font-size: 20px;
  }
  .hero-stat span {
    font-size: 8.5px;
    letter-spacing: 0;
  }
  .knowledge-layout {
    padding-top: 21px;
  }
  .article-breadcrumbs {
    margin-bottom: 12px;
  }
  .knowledge-article-card {
    padding: 27px 20px 23px;
    border-radius: 20px;
  }
  .article-head h1 {
    margin-top: 10px;
    font-size: 28px;
    line-height: 1.4;
  }
  .article-rule {
    margin: 18px 0 22px;
  }
  .knowledge-article-body {
    font-size: 14px;
    line-height: 1.9;
  }
  .knowledge-article-body :deep(h1) {
    font-size: 26px;
  }
  .knowledge-article-body :deep(h2) {
    margin-top: 28px;
    font-size: 22px;
  }
  .knowledge-article-body :deep(h3) {
    font-size: 18px;
  }
  .knowledge-article-body :deep(table) {
    font-size: 11px;
  }
  .knowledge-article-body :deep(th),
  .knowledge-article-body :deep(td) {
    min-width: 76px;
    padding: 6px 7px;
  }
  .article-pager {
    grid-template-columns: 1fr;
    gap: 9px;
    margin-top: 29px;
    padding-top: 19px;
  }
  .pager-space {
    display: none;
  }
  .pager-next {
    align-items: flex-start;
    text-align: left;
  }
  .reader-skeleton-card {
    padding: 27px 20px;
    border-radius: 20px;
  }
  .initial-hero {
    height: 385px;
  }
}

@media (max-width: 520px) {
  .hero-stats {
    flex-wrap: wrap;
  }
  .hero-stat {
    flex: 1 1 40%;
  }
  .hero-stat:nth-child(3) {
    border-left: 0;
  }
  .hero-stat:nth-child(n + 3) {
    border-top: 1px solid rgba(255, 255, 255, 0.13);
  }
  .article-meta {
    font-size: 10.5px;
    gap: 6px;
  }
  .mobile-reader-head > span {
    max-width: 220px;
  }
}
</style>
