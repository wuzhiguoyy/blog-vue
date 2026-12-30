<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import DOMPurify from 'dompurify'
import { marked } from 'marked'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  ExternalLink,
  Info,
  Layers3,
  RefreshCw,
  SearchX,
  Sparkles,
} from 'lucide-vue-next'
import { aiToolApi } from '../api'
import AiToolCard from '../components/AiToolCard.vue'
import { aiToolTheme } from '../utils/aiTools'
import { formatDate } from '../utils/format'
import { cleanText, setPageSeo } from '../utils/seo'

const route = useRoute()

const tool = ref(null)
const related = ref([])
const loading = ref(true)
const error = ref('')
const imageFailed = ref(false)

const theme = computed(() => aiToolTheme(tool.value?.primaryCategory?.slug))
const initial = computed(() => Array.from(String(tool.value?.name || 'AI').trim())[0]?.toUpperCase() || 'AI')
const subCategories = computed(() =>
  (tool.value?.categories || []).filter((category) => category.parentId),
)
const hostText = computed(() => {
  const value = tool.value?.websiteUrl || ''
  if (!value) return ''
  try {
    return new URL(value).hostname.replace(/^www\./i, '')
  } catch {
    return value.replace(/^https?:\/\//i, '').split('/')[0]
  }
})
const descriptionHtml = computed(() => {
  const source = tool.value?.description
  if (!source) return ''
  return DOMPurify.sanitize(marked.parse(source))
})

function truncate(value, maxLength) {
  const chars = Array.from(value)
  return chars.length <= maxLength ? value : `${chars.slice(0, maxLength - 1).join('')}…`
}

function applyToolSeo(item) {
  const summary = item.summary?.trim() || ''
  const plainDescription = cleanText(item.description)
  let description = summary || truncate(plainDescription, 150)
  if (Array.from(description).length < 30) {
    description = `${item.name}：${truncate(plainDescription, 130)}`
  }
  description = truncate(description, 155)
  setPageSeo({
    title: `${item.name} - ${item.primaryCategory?.name || 'AI 工具'} | 吴哥博客`,
    description,
    path: `/ai-tools/${item.slug}`,
    image: item.logoUrl || undefined,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: item.name,
      description,
      applicationCategory: item.primaryCategory?.name || 'AI 工具',
      url: item.websiteUrl || undefined,
      image: item.logoUrl || undefined,
    },
  })
}

async function load() {
  const slug = String(route.params.slug || '')
  loading.value = true
  error.value = ''
  tool.value = null
  related.value = []
  imageFailed.value = false
  try {
    const detail = await aiToolApi.detail(slug)
    if (String(route.params.slug || '') !== slug) return
    tool.value = detail
    applyToolSeo(detail)

    const categorySlug = detail.primaryCategory?.slug
    if (categorySlug) {
      try {
        const list = await aiToolApi.list({ categorySlug, page: '1', pageSize: '4' })
        if (String(route.params.slug || '') === slug) {
          related.value = (list.records || []).filter((item) => item.id !== detail.id).slice(0, 3)
        }
      } catch {
        related.value = []
      }
    }
  } catch (err) {
    error.value = err.message
    setPageSeo({
      title: 'AI 工具未找到 - 吴哥博客 | 返回工具库继续探索',
      description: '这个 AI 工具可能已经调整或下线，返回吴哥博客 AI 工具库，按分类或关键词继续发现实用工具。',
      path: '/ai-tools',
      noindex: true,
    })
  } finally {
    if (String(route.params.slug || '') === slug) loading.value = false
  }
}

watch(() => route.params.slug, load)
onMounted(load)
</script>

<template>
  <div class="ai-tool-detail-page" :style="{ '--theme-ink': theme.ink, '--theme-soft': theme.soft }">
    <div class="container detail-container">
      <nav class="detail-breadcrumb" aria-label="面包屑导航">
        <RouterLink to="/ai-tools"><ArrowLeft :size="14" /> AI 工具库</RouterLink>
        <ChevronRight :size="13" aria-hidden="true" />
        <template v-if="tool">
          <RouterLink
            v-if="tool.primaryCategory"
            :to="{ path: '/ai-tools', query: { category: tool.primaryCategory.slug } }"
          >
            {{ tool.primaryCategory.name }}
          </RouterLink>
          <ChevronRight v-if="tool.primaryCategory" :size="13" aria-hidden="true" />
          <span class="crumb-current">{{ tool.name }}</span>
        </template>
        <span v-else class="crumb-current">工具详情</span>
      </nav>

      <div v-if="loading" class="detail-loading" aria-busy="true" aria-label="正在加载工具详情">
        <div class="skeleton loading-crumb"></div>
        <div class="skeleton loading-hero"></div>
        <div class="detail-layout">
          <div class="loading-panel">
            <div class="skeleton loading-wide"></div>
            <div v-for="index in 6" :key="index" class="skeleton loading-line"></div>
          </div>
          <div class="skeleton loading-side"></div>
        </div>
      </div>

      <div v-else-if="error" class="state surface detail-state">
        <span class="state-icon"><SearchX :size="22" /></span>
        <strong>这个工具暂时打不开</strong>
        <p>{{ error }}</p>
        <div class="detail-state-actions">
          <RouterLink to="/ai-tools" class="btn btn-primary btn-sm">返回 AI 工具库</RouterLink>
          <button type="button" class="btn btn-outline btn-sm" @click="load">
            <RefreshCw :size="14" /> 重新加载
          </button>
        </div>
      </div>

      <template v-else-if="tool">
        <section class="detail-hero">
          <span class="detail-hero-ring ring-one" aria-hidden="true"></span>
          <span class="detail-hero-ring ring-two" aria-hidden="true"></span>
          <div class="detail-hero-inner">
            <div class="detail-logo">
              <img
                v-if="tool.logoUrl && !imageFailed"
                :src="tool.logoUrl"
                :alt="`${tool.name} logo`"
                decoding="async"
                referrerpolicy="no-referrer"
                @error="imageFailed = true"
              />
              <span v-else class="detail-logo-fallback">{{ initial }}</span>
            </div>

            <div class="detail-heading">
              <div class="detail-tags">
                <RouterLink
                  v-for="category in tool.categories"
                  :key="category.id"
                  :to="{ path: '/ai-tools', query: { category: category.slug } }"
                  class="detail-tag"
                  :class="{ primary: category.id === tool.primaryCategory?.id }"
                >
                  {{ category.name }}
                </RouterLink>
              </div>
              <h1>{{ tool.name }}</h1>
              <p class="detail-summary">{{ tool.summary }}</p>
              <div class="detail-actions">
                <a
                  v-if="tool.websiteUrl"
                  :href="tool.websiteUrl"
                  class="detail-visit"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  访问官网 <ArrowUpRight :size="17" />
                </a>
                <span v-else class="detail-visit disabled">暂无官网地址</span>
                <RouterLink to="/ai-tools" class="detail-back">
                  继续浏览工具 <ArrowLeft :size="15" />
                </RouterLink>
              </div>
            </div>
          </div>
        </section>

        <div class="detail-layout">
          <article class="detail-content-card">
            <span class="content-label">ABOUT THIS TOOL</span>
            <div v-if="descriptionHtml" class="ai-tool-markdown" v-html="descriptionHtml"></div>
            <p v-else class="detail-empty-description">这个工具暂时还没有详细介绍，可以先访问官网了解更多。</p>
          </article>

          <aside class="detail-aside" aria-label="工具信息">
            <section class="info-card">
              <h2 class="info-title"><Info :size="17" /> 工具信息</h2>
              <dl class="info-list">
                <div class="info-row">
                  <dt>主分类</dt>
                  <dd>
                    <RouterLink
                      v-if="tool.primaryCategory"
                      :to="{ path: '/ai-tools', query: { category: tool.primaryCategory.slug } }"
                      class="info-link"
                    >
                      {{ tool.primaryCategory.name }}
                    </RouterLink>
                    <span v-else class="info-empty">暂未分类</span>
                  </dd>
                </div>
                <div v-if="subCategories.length" class="info-row">
                  <dt>细分方向</dt>
                  <dd class="info-tags">
                    <RouterLink
                      v-for="category in subCategories"
                      :key="category.id"
                      :to="{ path: '/ai-tools', query: { category: category.slug } }"
                      class="info-tag"
                    >
                      {{ category.name }}
                    </RouterLink>
                  </dd>
                </div>
                <div class="info-row">
                  <dt>官网地址</dt>
                  <dd>
                    <a
                      v-if="tool.websiteUrl"
                      :href="tool.websiteUrl"
                      class="info-link"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span>{{ hostText }}</span><ExternalLink :size="13" />
                    </a>
                    <span v-else class="info-empty">暂无官网地址</span>
                  </dd>
                </div>
                <div class="info-row">
                  <dt>收录时间</dt>
                  <dd>{{ formatDate(tool.createdAt) }}</dd>
                </div>
              </dl>

              <a
                v-if="tool.websiteUrl"
                :href="tool.websiteUrl"
                class="btn btn-primary info-visit"
                target="_blank"
                rel="noopener noreferrer"
              >
                前往官网 <ArrowUpRight :size="16" />
              </a>
              <p v-else class="info-no-site">
                这个工具暂时没有可用的官网地址，欢迎稍后再来看看。
              </p>
            </section>

            <section class="aside-tip">
              <span class="aside-tip-kicker"><Sparkles :size="14" /> 使用小提示</span>
              <h3>先试用，再决定</h3>
              <p>工具功能、价格与可用地区以官网最新说明为准，开通付费方案前记得确认自己的实际需求。</p>
            </section>
          </aside>
        </div>

        <section v-if="related.length" class="related-section">
          <header class="related-heading">
            <div>
              <span class="related-kicker"><Layers3 :size="13" /> MORE TO EXPLORE</span>
              <h2>继续探索「{{ tool.primaryCategory?.name || 'AI 工具' }}」</h2>
            </div>
            <RouterLink
              v-if="tool.primaryCategory"
              :to="{ path: '/ai-tools', query: { category: tool.primaryCategory.slug } }"
              class="related-more"
            >
              查看全部 <ArrowRight :size="14" />
            </RouterLink>
          </header>
          <div class="related-grid">
            <AiToolCard v-for="item in related" :key="item.id" :tool="item" />
          </div>
        </section>
      </template>
    </div>
  </div>
</template>

<style scoped>
.ai-tool-detail-page {
  min-height: 74vh;
  padding: 25px 0 64px;
  background: linear-gradient(180deg, #edf3f0 0, #f5f6f8 360px, var(--paper) 100%);
}

.detail-breadcrumb {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  margin-bottom: 20px;
  color: #95a29c;
  font-size: 12px;
  line-height: 1.6;
}

.detail-breadcrumb a {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: #52645d;
  transition: color 0.18s ease;
}

.detail-breadcrumb a:hover {
  color: var(--green);
}

.crumb-current {
  max-width: min(280px, 48vw);
  overflow: hidden;
  color: #263d35;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.detail-hero {
  position: relative;
  overflow: hidden;
  padding: 38px 40px;
  border-radius: 28px;
  color: #f8f5ed;
  background:
    radial-gradient(circle at 89% 3%, rgba(247, 160, 108, 0.31), transparent 30%),
    radial-gradient(circle at 3% 100%, rgba(58, 186, 157, 0.25), transparent 28%),
    linear-gradient(128deg, #102d29 0%, #17483e 58%, #1d5649 100%);
  box-shadow: 0 20px 48px rgba(11, 38, 32, 0.18);
}

.detail-hero::before {
  content: '';
  position: absolute;
  inset: 0;
  opacity: 0.09;
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.52) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.52) 1px, transparent 1px);
  background-size: 56px 56px;
  mask-image: linear-gradient(90deg, #000, transparent 80%);
}

.detail-hero-ring {
  position: absolute;
  pointer-events: none;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 50%;
}

.ring-one {
  width: 370px;
  height: 370px;
  top: -220px;
  right: 3%;
}

.ring-two {
  width: 230px;
  height: 230px;
  top: -120px;
  right: 12%;
}

.detail-hero-inner {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 26px;
}

.detail-logo {
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  width: 108px;
  height: 108px;
  padding: 5px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.5);
  border-radius: 29px;
  background: #fffdf8;
  box-shadow: 0 18px 36px rgba(2, 16, 13, 0.34);
}

.detail-logo img {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 24px;
  object-fit: cover;
}

.detail-logo-fallback {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  border-radius: 24px;
  background: var(--theme-soft);
  color: var(--theme-ink);
  font-family: var(--serif);
  font-size: 48px;
  font-weight: 700;
}

.detail-heading {
  flex: 1;
  min-width: 0;
}

.detail-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}

.detail-tag {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.09);
  color: #e8f3ed;
  font-size: 10.5px;
  line-height: 1.5;
  transition: background 0.18s ease, color 0.18s ease;
}

.detail-tag:hover {
  background: rgba(255, 255, 255, 0.18);
}

.detail-tag.primary {
  border-color: rgba(255, 209, 166, 0.25);
  background: rgba(255, 201, 155, 0.14);
  color: #ffd2a6;
}

.detail-heading h1 {
  margin: 0 0 8px;
  overflow-wrap: anywhere;
  color: #fffdf7;
  font-family: var(--serif);
  font-size: clamp(29px, 3.8vw, 43px);
  font-weight: 700;
  line-height: 1.25;
  letter-spacing: -0.01em;
}

.detail-summary {
  max-width: 690px;
  margin: 0;
  color: rgba(239, 247, 242, 0.78);
  font-size: 13.5px;
  line-height: 1.85;
}

.detail-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 9px;
  margin-top: 20px;
}

.detail-visit,
.detail-back {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 42px;
  padding: 6px 17px;
  border-radius: 12px;
  font-size: 12.5px;
  font-weight: 700;
  line-height: 1.3;
  transition: transform 0.18s ease, background 0.18s ease;
}

.detail-visit {
  background: #ffd0a5;
  color: #183c32;
  box-shadow: 0 9px 22px rgba(3, 19, 15, 0.2);
}

.detail-visit:hover {
  transform: translateY(-1px);
  background: #ffe0c1;
}

.detail-visit.disabled {
  background: rgba(255, 255, 255, 0.13);
  color: rgba(245, 251, 247, 0.64);
  box-shadow: none;
  cursor: default;
}

.detail-back {
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(255, 255, 255, 0.05);
  color: #e9f4ed;
}

.detail-back:hover {
  background: rgba(255, 255, 255, 0.13);
}

.detail-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  align-items: start;
  gap: 24px;
  margin-top: 24px;
}

.detail-content-card {
  min-width: 0;
  padding: 8px 38px 32px;
  border: 1px solid var(--line);
  border-radius: 24px;
  background: #fff;
  box-shadow: 0 9px 30px rgba(25, 45, 40, 0.045);
}

.content-label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin: 24px 0 4px;
  color: var(--accent-dark);
  font-size: 9.5px;
  font-weight: 750;
  letter-spacing: 0.16em;
}

.content-label::before {
  content: '';
  width: 20px;
  height: 1px;
  background: currentColor;
}

.ai-tool-markdown {
  color: #374840;
  font-size: 14.5px;
  line-height: 1.95;
  overflow-wrap: anywhere;
}

.ai-tool-markdown :deep(h1),
.ai-tool-markdown :deep(h2),
.ai-tool-markdown :deep(h3),
.ai-tool-markdown :deep(h4) {
  color: #203a32;
  font-family: var(--serif);
  font-weight: 700;
  line-height: 1.4;
}

.ai-tool-markdown :deep(h1) {
  margin: 25px 0 13px;
  font-size: 28px;
}

.ai-tool-markdown :deep(h2) {
  margin: 34px 0 13px;
  padding-bottom: 9px;
  border-bottom: 1px solid #e9efeb;
  font-size: 24px;
}

.ai-tool-markdown :deep(h2:first-child) {
  margin-top: 19px;
}

.ai-tool-markdown :deep(h3) {
  margin: 26px 0 9px;
  font-size: 19px;
}

.ai-tool-markdown :deep(h4) {
  margin: 20px 0 7px;
  font-size: 16px;
}

.ai-tool-markdown :deep(p) {
  margin: 0 0 16px;
}

.ai-tool-markdown :deep(strong) {
  color: #1e3f35;
  font-weight: 700;
}

.ai-tool-markdown :deep(p > strong:first-child:not(:only-child)) {
  display: block;
  margin: 10px 0 2px;
  color: #1f4a3d;
  font-size: 1.04em;
}

.ai-tool-markdown :deep(a) {
  color: var(--green);
  text-decoration: underline;
  text-decoration-color: rgba(30, 107, 89, 0.35);
  text-underline-offset: 3px;
}

.ai-tool-markdown :deep(a:hover) {
  text-decoration-color: currentColor;
}

.ai-tool-markdown :deep(ul),
.ai-tool-markdown :deep(ol) {
  margin: 0 0 18px;
  padding-left: 1.4em;
}

.ai-tool-markdown :deep(li) {
  margin: 5px 0;
}

.ai-tool-markdown :deep(li::marker) {
  color: #78a99b;
}

.ai-tool-markdown :deep(blockquote) {
  margin: 18px 0;
  padding: 13px 18px;
  border-left: 3px solid #79ab9d;
  border-radius: 0 12px 12px 0;
  background: #f3f8f5;
  color: #496459;
}

.ai-tool-markdown :deep(blockquote p:last-child) {
  margin-bottom: 0;
}

.ai-tool-markdown :deep(code) {
  padding: 2px 5px;
  border-radius: 5px;
  background: #edf4f0;
  color: #24584c;
  font-size: 0.9em;
}

.ai-tool-markdown :deep(pre) {
  margin: 16px 0;
  padding: 16px 18px;
  overflow-x: auto;
  border-radius: 13px;
  background: #17342d;
  color: #e9f3ec;
  font-size: 12.5px;
  line-height: 1.75;
}

.ai-tool-markdown :deep(pre code) {
  padding: 0;
  background: transparent;
  color: inherit;
}

.ai-tool-markdown :deep(table) {
  display: block;
  width: 100%;
  margin: 17px 0;
  overflow-x: auto;
  border-collapse: collapse;
  font-size: 12.5px;
}

.ai-tool-markdown :deep(th),
.ai-tool-markdown :deep(td) {
  padding: 8px 11px;
  border: 1px solid var(--line);
  text-align: left;
  white-space: nowrap;
}

.ai-tool-markdown :deep(th) {
  background: #f4f8f5;
}

.ai-tool-markdown :deep(hr) {
  margin: 28px 0;
  border: 0;
  border-top: 1px solid var(--line);
}

.ai-tool-markdown :deep(img) {
  border-radius: 12px;
}

.detail-empty-description {
  margin: 20px 0 0;
  color: #7e8f87;
  font-size: 13px;
}

.detail-aside {
  position: sticky;
  top: 97px;
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.info-card {
  padding: 22px 21px 20px;
  border: 1px solid var(--line);
  border-radius: 22px;
  background: #fff;
  box-shadow: 0 10px 28px rgba(25, 45, 40, 0.04);
}

.info-title {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 0 0 17px;
  color: #283f36;
  font-size: 14px;
  font-weight: 750;
}

.info-list {
  display: flex;
  flex-direction: column;
  gap: 13px;
  margin: 0;
}

.info-row {
  display: grid;
  grid-template-columns: 57px minmax(0, 1fr);
  align-items: start;
  gap: 10px;
  font-size: 12px;
  line-height: 1.65;
}

.info-row dt {
  color: #8d9b94;
}

.info-row dd {
  min-width: 0;
  margin: 0;
  color: #3d5149;
  font-weight: 550;
  overflow-wrap: anywhere;
}

.info-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--green);
  font-weight: 650;
}

.info-link:hover {
  color: var(--accent-dark);
}

.info-empty {
  color: #9aa69f;
}

.info-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.info-tag {
  display: inline-flex;
  padding: 1px 7px;
  border-radius: 999px;
  background: #edf5f1;
  color: #47695d;
  font-size: 10.5px;
  font-weight: 500;
  line-height: 1.6;
}

.info-tag:hover {
  background: #dceee7;
  color: var(--green);
}

.info-visit {
  width: 100%;
  margin-top: 19px;
  min-height: 42px;
}

.info-no-site {
  margin: 18px 0 0;
  padding: 9px 11px;
  border-radius: 11px;
  background: #f7f3ea;
  color: #8b7d6a;
  font-size: 11px;
  line-height: 1.65;
}

.aside-tip {
  position: relative;
  overflow: hidden;
  padding: 19px 20px 18px;
  border-radius: 21px;
  background: linear-gradient(140deg, #174137, #1d5a4c);
  color: #edf5ef;
  box-shadow: 0 15px 32px rgba(14, 57, 46, 0.15);
}

.aside-tip::after {
  content: '';
  position: absolute;
  right: -50px;
  bottom: -75px;
  width: 170px;
  height: 170px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 50%;
}

.aside-tip-kicker {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: #ffd0a5;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.05em;
}

.aside-tip h3 {
  margin: 8px 0 5px;
  font-family: var(--serif);
  font-size: 18px;
  font-weight: 600;
}

.aside-tip p {
  position: relative;
  z-index: 1;
  margin: 0;
  color: rgba(234, 246, 238, 0.72);
  font-size: 11.5px;
  line-height: 1.8;
}

.related-section {
  margin-top: 37px;
}

.related-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 18px;
  margin-bottom: 17px;
  padding: 0 3px;
}

.related-kicker {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-bottom: 4px;
  color: var(--accent-dark);
  font-size: 9.5px;
  font-weight: 750;
  letter-spacing: 0.14em;
}

.related-heading h2 {
  margin: 0;
  font-family: var(--serif);
  font-size: clamp(23px, 3vw, 29px);
  line-height: 1.35;
}

.related-more {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: 0 0 auto;
  padding-bottom: 3px;
  color: var(--green);
  font-size: 12px;
  font-weight: 650;
}

.related-more:hover {
  color: var(--accent-dark);
}

.related-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.detail-state {
  min-height: 400px;
  border-radius: 24px;
}

.detail-state-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-top: 4px;
}

.detail-loading {
  padding-top: 2px;
}

.loading-crumb {
  width: 210px;
  height: 18px;
  margin-bottom: 23px;
  border-radius: 6px;
}

.loading-hero {
  height: 222px;
  border-radius: 28px;
  opacity: 0.8;
}

.loading-panel {
  padding: 34px 35px;
  border: 1px solid var(--line);
  border-radius: 24px;
  background: #fff;
}

.loading-wide {
  width: 41%;
  height: 25px;
  margin-bottom: 31px;
}

.loading-line {
  width: 100%;
  height: 12px;
  margin-top: 13px;
}

.loading-line:nth-child(3n + 1) {
  width: 86%;
}

.loading-side {
  height: 290px;
  border-radius: 22px;
}

@media (max-width: 900px) {
  .detail-hero {
    padding: 30px 29px;
    border-radius: 24px;
  }
  .detail-layout {
    grid-template-columns: 1fr;
    gap: 17px;
    margin-top: 17px;
  }
  .detail-aside {
    position: static;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    align-items: stretch;
  }
  .detail-content-card {
    padding: 6px 28px 27px;
    border-radius: 21px;
  }
  .related-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 650px) {
  .ai-tool-detail-page {
    padding: 19px 0 42px;
  }
  .detail-breadcrumb {
    margin-bottom: 15px;
  }
  .detail-hero {
    padding: 25px 21px 24px;
    border-radius: 22px;
  }
  .detail-hero-inner {
    align-items: flex-start;
    flex-direction: column;
    gap: 16px;
  }
  .detail-logo {
    width: 79px;
    height: 79px;
    border-radius: 22px;
  }
  .detail-logo img,
  .detail-logo-fallback {
    border-radius: 17px;
  }
  .detail-logo-fallback {
    font-size: 36px;
  }
  .detail-heading h1 {
    margin-bottom: 6px;
    font-size: 31px;
  }
  .detail-summary {
    font-size: 13px;
  }
  .detail-actions {
    margin-top: 16px;
  }
  .detail-visit,
  .detail-back {
    flex: 1 1 auto;
    min-height: 40px;
    padding: 6px 12px;
    font-size: 11.5px;
  }
  .detail-content-card {
    padding: 4px 19px 22px;
    border-radius: 19px;
  }
  .content-label {
    margin-top: 20px;
  }
  .ai-tool-markdown {
    font-size: 13.5px;
    line-height: 1.9;
  }
  .ai-tool-markdown :deep(h2) {
    margin-top: 27px;
    font-size: 21px;
  }
  .ai-tool-markdown :deep(h3) {
    font-size: 17px;
  }
  .detail-aside {
    display: flex;
  }
  .related-heading {
    align-items: flex-start;
    flex-direction: column;
    gap: 7px;
  }
  .related-grid {
    grid-template-columns: 1fr;
    gap: 13px;
  }
  .loading-hero {
    height: 270px;
  }
  .loading-side {
    height: 250px;
  }
}
</style>
