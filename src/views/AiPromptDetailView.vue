<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Clock3,
  Copy,
  ExternalLink,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-vue-next'
import ImageLightbox from '../components/ImageLightbox.vue'
import { aiPaintingApi } from '../api'
import { formatDate } from '../utils/format'
import { setPageSeo } from '../utils/seo'

const route = useRoute()
const detail = ref(null)
const loading = ref(true)
const error = ref('')
const showTranslated = ref(false)
const copied = ref(false)
const copyError = ref('')
const activeImageIndex = ref(0)
const lightboxOpen = ref(false)
const lightboxSrc = ref('')
const lightboxAlt = ref('')
const lightboxSourceWidth = ref(0)
const generatorOpen = ref(false)
const generatorValues = ref({})
const generatedPrompt = ref('')
const generatedCopied = ref(false)
const brokenImageUrls = ref(new Set())
let copyTimer
let generatedTimer

const isTemplate = computed(() => detail.value?.promptType === 'TEMPLATE')
const typeLabel = computed(() => (isTemplate.value ? '模板' : '案例'))
const hasTranslation = computed(() => {
  const item = detail.value
  return Boolean(item?.promptTranslated && item.promptTranslated.trim() && item.promptTranslated !== item.promptOriginal)
})
const displayedPrompt = computed(() => {
  const item = detail.value
  if (!item) return ''
  return showTranslated.value && item.promptTranslated ? item.promptTranslated : item.promptOriginal
})
const rawImages = computed(() => {
  const item = detail.value
  if (!item) return []
  if (item.images?.length) return item.images
  if (item.coverUrl) return [{ url: item.coverUrl, width: 0, height: 0, sourceType: 'cover', sortOrder: 0 }]
  return []
})
const images = computed(() => rawImages.value.filter((image) => !brokenImageUrls.value.has(image.url)))
const activeImage = computed(() => images.value[activeImageIndex.value] || images.value[0] || null)
const hasVariables = computed(() => isTemplate.value && detail.value?.variables?.length > 0)
const genModeText = computed(() => {
  const mode = detail.value?.genMode
  if (mode === 'text2img') return '文生图'
  if (mode === 'img2img') return '图生图'
  return '未标注'
})
const sourceLink = computed(() => {
  const url = detail.value?.source?.url || ''
  return /^https?:\/\//i.test(url) ? url : ''
})

function clearTimers() {
  clearTimeout(copyTimer)
  clearTimeout(generatedTimer)
}
function resetTransient() {
  clearTimers()
  copied.value = false
  generatedCopied.value = false
  copyError.value = ''
  generatorOpen.value = false
  generatedPrompt.value = ''
  generatorValues.value = {}
  showTranslated.value = false
  activeImageIndex.value = 0
  brokenImageUrls.value = new Set()
  lightboxOpen.value = false
}

async function load(slug) {
  if (!slug) return
  loading.value = true
  error.value = ''
  detail.value = null
  resetTransient()
  try {
    const item = await aiPaintingApi.detail(slug)
    detail.value = item
    generatorValues.value = Object.fromEntries((item.variables || []).map((variable) => [variable.key, '']))
    const description = (item.description || item.promptTranslated || item.promptOriginal || '').replace(/\s+/g, ' ').trim().slice(0, 155)
    setPageSeo({
      title: `${item.title} - AI绘画提示词${isTemplate.value ? '模板' : '案例'} | 吴哥博客`,
      description: description || '查看 AI 绘画提示词原文、中文译文、适用模型和案例图片，支持一键复制。',
      path: `/ai-prompts/${item.slug}`,
      image: item.coverUrl || item.images?.[0]?.url || undefined,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CreativeWork',
        name: item.title,
        description,
        image: item.coverUrl || item.images?.[0]?.url || undefined,
        datePublished: item.publishedAt ? String(item.publishedAt).replace(' ', 'T') : undefined,
        dateModified: item.sourceUpdatedAt ? String(item.sourceUpdatedAt).replace(' ', 'T') : undefined,
        inLanguage: 'zh-CN',
      },
    })
  } catch (err) {
    error.value = err.message || '提示词加载失败'
  } finally {
    loading.value = false
  }
}

function toggleTranslation(value) {
  if (showTranslated.value === value) return
  showTranslated.value = value
  copied.value = false
  copyError.value = ''
  generatedPrompt.value = ''
  generatedCopied.value = false
}

async function copyText(text, type) {
  if (!text) return
  copyError.value = ''
  try {
    await writeClipboard(text)
    if (type === 'generated') {
      generatedCopied.value = true
      clearTimeout(generatedTimer)
      generatedTimer = setTimeout(() => { generatedCopied.value = false }, 1800)
    } else {
      copied.value = true
      clearTimeout(copyTimer)
      copyTimer = setTimeout(() => { copied.value = false }, 1800)
    }
  } catch (err) {
    copyError.value = err.message || '复制失败，请手动选中提示词复制'
  }
}

async function writeClipboard(text) {
  let clipError
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return
    }
  } catch (err) {
    clipError = err
  }
  // 非聚焦页面、旧浏览器或权限受限时，回退到临时文本域复制。
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.style.position = 'fixed'
  area.style.left = '-9999px'
  area.style.top = '0'
  area.style.opacity = '0'
  document.body.appendChild(area)
  area.focus()
  area.select()
  let copiedOk = false
  try {
    copiedOk = document.execCommand('copy')
  } finally {
    area.remove()
  }
  if (!copiedOk) throw clipError || new Error('复制失败，请手动选中提示词复制')
}

function openImage(image, event) {
  if (!image?.url) return
  lightboxSrc.value = image.url
  lightboxAlt.value = detail.value?.title || '图片预览'
  lightboxSourceWidth.value = Math.round(event?.currentTarget?.getBoundingClientRect?.().width || 0)
  lightboxOpen.value = true
}

function toggleGenerator() {
  generatorOpen.value = !generatorOpen.value
  generatedCopied.value = false
  copyError.value = ''
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function generatePrompt() {
  let text = displayedPrompt.value
  for (const variable of detail.value?.variables || []) {
    const value = String(generatorValues.value[variable.key] || '').trim()
    if (!value) continue
    const token = escapeRegExp(variable.key)
    text = text.replace(new RegExp(`\\[\\s*${token}\\s*\\]|［\\s*${token}\\s*］`, 'g'), () => value)
  }
  generatedPrompt.value = text
  generatedCopied.value = false
}

function selectImage(index) {
  activeImageIndex.value = index
  copied.value = false
}

function markImageBroken(image) {
  if (!image?.url) return
  const next = new Set(brokenImageUrls.value)
  next.add(image.url)
  brokenImageUrls.value = next
  activeImageIndex.value = 0
}

watch(
  () => route.params.slug,
  (slug) => {
    if (typeof slug === 'string' && route.name === 'ai-prompt-detail') load(slug)
  },
)

onMounted(() => load(String(route.params.slug || '')))
onBeforeUnmount(() => {
  clearTimers()
  document.body.style.overflow = ''
})
</script>

<template>
  <div class="ai-prompt-detail-page">
    <div class="container detail-container">
      <nav class="detail-breadcrumbs" aria-label="面包屑">
        <RouterLink to="/ai-prompts"><ArrowLeft :size="14" /> AI 绘图提示词</RouterLink>
        <ChevronRight :size="12" aria-hidden="true" />
        <RouterLink v-if="detail" :to="{ path: '/ai-prompts', query: { type: detail.promptType } }">{{ typeLabel }}</RouterLink>
        <span v-else>详情</span>
        <template v-if="detail">
          <ChevronRight :size="12" aria-hidden="true" />
          <span class="crumb-current">{{ detail.title }}</span>
        </template>
      </nav>

      <div v-if="loading" class="detail-loading surface" aria-busy="true">
        <div class="loading-thumb skeleton"></div>
        <div class="loading-copy">
          <div class="skeleton line tiny"></div>
          <div class="skeleton line heading"></div>
          <div class="skeleton line"></div>
          <div class="skeleton line"></div>
          <div class="skeleton line short"></div>
          <div class="skeleton block"></div>
        </div>
      </div>

      <div v-else-if="error" class="detail-state surface">
        <span class="state-mark"><Sparkles :size="24" /></span>
        <strong>这条提示词暂时打不开</strong>
        <p>{{ error }}</p>
        <div class="state-actions">
          <button type="button" class="btn btn-outline btn-sm" @click="load(String(route.params.slug || ''))"><RefreshCw :size="14" /> 重新加载</button>
          <RouterLink to="/ai-prompts" class="btn btn-ghost btn-sm"><ArrowLeft :size="14" /> 返回提示词库</RouterLink>
        </div>
      </div>

      <article v-else-if="detail" class="prompt-detail-card">
        <div class="detail-grid">
          <section class="gallery-panel" aria-label="示例图片">
            <div class="gallery-head">
              <span>{{ isTemplate ? 'TEMPLATE PREVIEW' : 'CASE GALLERY' }}</span>
              <strong>{{ isTemplate ? '模板效果示例' : '案例图片' }}</strong>
            </div>
            <button v-if="activeImage" type="button" class="main-image" :aria-label="`放大查看：${detail.title}`" @click="openImage(activeImage, $event)">
              <img :src="activeImage.url" :alt="detail.title" decoding="async" referrerpolicy="no-referrer" @error="markImageBroken(activeImage)" />
              <span class="image-zoom-tip"><Sparkles :size="13" /> 点击图片可放大查看</span>
            </button>
            <div v-else class="main-image-placeholder">
              <Sparkles :size="28" />
              <strong>图片暂不可用</strong>
              <span>源站图片已失效，提示词内容仍可正常使用</span>
            </div>
            <div v-if="images.length > 1" class="thumb-strip" aria-label="更多图片">
              <button
                v-for="(image, index) in images"
                :key="`${image.url}-${index}`"
                type="button"
                class="thumb-button"
                :class="{ active: index === activeImageIndex }"
                :aria-label="`查看第 ${index + 1} 张图片`"
                :aria-pressed="index === activeImageIndex"
                @click="selectImage(index)"
              >
                <img :src="image.url" :alt="`${detail.title} 第 ${index + 1} 张图`" loading="lazy" decoding="async" referrerpolicy="no-referrer" @error="markImageBroken(image)" />
              </button>
            </div>
          </section>

          <section class="info-panel">
            <div class="title-badges">
              <span class="kind-badge" :class="isTemplate ? 'template' : 'case'">{{ typeLabel }}</span>
              <span v-if="detail.isNew" class="detail-new-badge">NEW</span>
              <span v-if="detail.categoryName" class="category-badge">{{ detail.categoryIcon }} {{ detail.categoryName }}</span>
            </div>
            <h1>{{ detail.title }}</h1>
            <p v-if="detail.description" class="detail-lead">{{ detail.description }}</p>

            <div class="author-row">
              <img v-if="detail.authorAvatarUrl" class="author-avatar" :src="detail.authorAvatarUrl" :alt="detail.authorName || '作者头像'" loading="lazy" decoding="async" referrerpolicy="no-referrer" />
              <span v-else class="author-avatar avatar-fallback">吴</span>
              <div class="author-copy">
                <span>作者</span>
                <strong>{{ detail.authorName || '吴哥博客整理' }}</strong>
              </div>
              <div v-if="detail.source?.name || detail.source?.license" class="source-box">
                <span>收录来源</span>
                <a v-if="sourceLink" :href="sourceLink" target="_blank" rel="noopener noreferrer">{{ detail.source.name || '查看来源' }} <ExternalLink :size="11" /></a>
                <strong v-else>{{ detail.source?.name || '网络公开资料' }}</strong>
                <em v-if="detail.source?.license">{{ detail.source.license }}</em>
              </div>
            </div>

            <div v-if="detail.tags?.length" class="detail-tags" aria-label="提示词标签">
              <RouterLink v-for="tag in detail.tags" :key="tag" :to="{ path: '/ai-prompts', query: { q: tag } }">#{{ tag }}</RouterLink>
            </div>

            <dl class="spec-grid">
              <div v-if="detail.models?.length">
                <dt>适用模型</dt>
                <dd>{{ detail.models.join(' · ') }}</dd>
              </div>
              <div>
                <dt>生成方式</dt>
                <dd>{{ genModeText }}</dd>
              </div>
              <div v-if="detail.categoryName">
                <dt>适用场景</dt>
                <dd>{{ detail.categoryName }}</dd>
              </div>
              <div v-if="detail.sourceUpdatedAt || detail.publishedAt">
                <dt>更新时间</dt>
                <dd><Clock3 :size="12" /> {{ formatDate(detail.sourceUpdatedAt || detail.publishedAt) }}</dd>
              </div>
            </dl>

            <div class="prompt-box">
              <div class="prompt-box-head">
                <div>
                  <span class="prompt-kicker">AI PROMPT</span>
                  <h2>{{ isTemplate ? '模板提示词' : '提示词' }}</h2>
                </div>
                <div v-if="hasTranslation" class="translate-switch" role="group" aria-label="提示词语言">
                  <button type="button" :class="{ active: !showTranslated }" :aria-pressed="!showTranslated" @click="toggleTranslation(false)">原文</button>
                  <button type="button" :class="{ active: showTranslated }" :aria-pressed="showTranslated" @click="toggleTranslation(true)">中文</button>
                </div>
                <span v-else class="original-chip">原文</span>
              </div>
              <pre class="prompt-text">{{ displayedPrompt }}</pre>
              <p v-if="copyError" class="copy-error">{{ copyError }}</p>
              <div class="prompt-actions">
                <button type="button" class="btn btn-primary copy-main-btn" @click="copyText(displayedPrompt, 'main')">
                  <Check v-if="copied" :size="15" /><Copy v-else :size="15" /> {{ copied ? '已复制提示词' : '复制提示词' }}
                </button>
                <button v-if="hasVariables" type="button" class="btn btn-outline generate-toggle" @click="toggleGenerator">
                  <Sparkles :size="15" /> {{ generatorOpen ? '收起模板填写' : '生成我的提示词' }}
                </button>
              </div>
              <p v-if="hasVariables" class="prompt-note">* 模板提示词中方括号 [] 内的信息需要填写后，才是完整的绘图提示词。</p>
            </div>

            <div v-if="hasVariables && generatorOpen" class="generator-panel">
              <div class="generator-head">
                <div>
                  <span>MAKE IT YOURS</span>
                  <h3>填写模板变量</h3>
                </div>
                <button type="button" class="generator-close" aria-label="收起模板填写" @click="toggleGenerator"><X :size="17" /></button>
              </div>
              <p class="generator-lead">填写下面的占位信息，自动替换模板中的 [] 占位符；没填写的占位符会保留原样。</p>
              <div class="variable-grid">
                <label v-for="variable in detail.variables" :key="variable.key">
                  <span>{{ variable.label || variable.key }} <code>{{ variable.key }}</code></span>
                  <input v-model="generatorValues[variable.key]" type="text" :placeholder="`请输入${variable.label || variable.key}`" />
                </label>
              </div>
              <div class="generator-actions">
                <button type="button" class="btn btn-primary" @click="generatePrompt"><Sparkles :size="15" /> 生成预览</button>
              </div>
              <div v-if="generatedPrompt" class="generated-result">
                <div class="generated-head">
                  <strong>生成的完整提示词</strong>
                  <button type="button" class="btn btn-outline btn-sm" @click="copyText(generatedPrompt, 'generated')">
                    <Check v-if="generatedCopied" :size="13" /><Copy v-else :size="13" /> {{ generatedCopied ? '已复制' : '复制结果' }}
                  </button>
                </div>
                <pre>{{ generatedPrompt }}</pre>
              </div>
            </div>

            <p v-if="!isTemplate && detail.source?.origin === 'imported'" class="disclaimer">
              本条提示词和图片由原作者公开分享，版权归原作者所有，本站仅作收录与学习参考。
              <template v-if="detail.source?.license">来源许可证：{{ detail.source.license }}。</template>
            </p>
          </section>
        </div>

        <section v-if="isTemplate && detail.relatedCases?.length" class="related-section">
          <div class="related-head">
            <div>
              <span>MORE EXAMPLES</span>
              <h2>模板案例</h2>
            </div>
            <RouterLink :to="{ path: '/ai-prompts', query: { type: 'CASE' } }">查看全部案例 <ChevronRight :size="14" /></RouterLink>
          </div>
          <div class="related-grid">
            <RouterLink v-for="item in detail.relatedCases" :key="item.id" :to="`/ai-prompts/${item.slug}`" class="related-card">
              <div class="related-media"><img :src="item.coverUrl" :alt="item.title" loading="lazy" decoding="async" referrerpolicy="no-referrer" /><span>案例</span></div>
              <h3>{{ item.title }}</h3>
            </RouterLink>
          </div>
        </section>

        <div class="detail-bottom">
          <RouterLink to="/ai-prompts" class="btn btn-outline"><ArrowLeft :size="15" /> 返回全部提示词</RouterLink>
        </div>
      </article>
    </div>

    <ImageLightbox
      v-model:open="lightboxOpen"
      :src="lightboxSrc"
      :alt="lightboxAlt"
      :source-width="lightboxSourceWidth"
    />
  </div>
</template>

<style scoped>
.ai-prompt-detail-page { min-height: 70vh; padding-bottom: 70px; }
.detail-container { padding-top: 24px; }
.detail-breadcrumbs { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; margin-bottom: 18px; color: #8a9b92; font-size: 11px; line-height: 1.7; }
.detail-breadcrumbs a { display: inline-flex; align-items: center; gap: 4px; color: #54786b; }
.detail-breadcrumbs a:hover { color: var(--green); }
.detail-breadcrumbs .crumb-current { max-width: min(70vw, 520px); overflow: hidden; color: #5f7d71; text-overflow: ellipsis; white-space: nowrap; }
.detail-loading { display: grid; grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.05fr); gap: 28px; padding: 28px; border: 1px solid var(--line); border-radius: 24px; background: #fffdf8; }
.loading-thumb { min-height: 500px; border-radius: 18px; }
.loading-copy { padding-top: 13px; }
.line { height: 14px; margin-bottom: 14px; border-radius: 6px; }
.line.tiny { width: 20%; height: 10px; }
.line.heading { width: 72%; height: 35px; margin: 16px 0 21px; }
.line.short { width: 57%; }
.block { height: 230px; margin-top: 26px; border-radius: 15px; }
.detail-state { display: flex; flex-direction: column; align-items: center; gap: 9px; padding: 60px 24px; border: 1px solid var(--line); border-radius: 22px; background: #fffdf8; text-align: center; }
.state-mark { display: grid; place-items: center; width: 49px; height: 49px; border-radius: 50%; background: #e7f3ed; color: var(--green); }
.detail-state strong { font-family: var(--serif); font-size: 24px; color: #29483b; }
.detail-state p { margin: 0; color: var(--muted); font-size: 12px; }
.state-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 8px; }

.prompt-detail-card { padding: 27px; border: 1px solid rgba(31, 43, 37, 0.08); border-radius: 25px; background: #fffdf8; box-shadow: 0 12px 40px rgba(24, 50, 39, 0.045); }
.detail-grid { display: grid; grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.05fr); align-items: start; gap: 31px; }
.gallery-panel { position: sticky; top: 96px; min-width: 0; }
.gallery-head { display: flex; flex-direction: column; gap: 3px; margin-bottom: 11px; }
.gallery-head span, .related-head span, .prompt-kicker, .generator-head span { color: var(--accent-dark); font-size: 8.5px; font-weight: 750; letter-spacing: 0.16em; }
.gallery-head strong { color: #35594b; font-family: var(--serif); font-size: 19px; }
.main-image { position: relative; display: block; width: 100%; padding: 0; overflow: hidden; border: 0; border-radius: 17px; background: #edf2ed; cursor: zoom-in; }
.main-image img { display: block; width: 100%; height: auto; max-height: 690px; object-fit: contain; transition: transform 0.35s ease; }
.main-image:hover img { transform: scale(1.015); }
.main-image-placeholder { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; min-height: 430px; padding: 32px; border-radius: 17px; background: linear-gradient(145deg, #d9e9df, #f0f1df 56%, #eed8bd); color: #396552; text-align: center; }
.main-image-placeholder svg { opacity: 0.76; }
.main-image-placeholder strong { font-family: var(--serif); font-size: 25px; }
.main-image-placeholder span { color: #7d9788; font-size: 11px; }
.image-zoom-tip { position: absolute; right: 11px; bottom: 11px; display: inline-flex; align-items: center; gap: 5px; padding: 6px 10px; border-radius: 999px; background: rgba(9, 33, 27, 0.7); color: #f5f4e9; font-size: 10px; pointer-events: none; backdrop-filter: blur(6px); }
.thumb-strip { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
.thumb-button { width: 61px; height: 61px; padding: 2px; overflow: hidden; border: 2px solid transparent; border-radius: 9px; background: #edf2ed; cursor: pointer; opacity: 0.68; transition: opacity 0.16s ease, border-color 0.16s ease; }
.thumb-button:hover, .thumb-button.active { opacity: 1; border-color: var(--green); }
.thumb-button img { display: block; width: 100%; height: 100%; border-radius: 5px; object-fit: cover; }
.info-panel { min-width: 0; }
.title-badges { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.kind-badge, .detail-new-badge, .category-badge { display: inline-flex; align-items: center; min-height: 24px; padding: 0 9px; border-radius: 7px; font-size: 10.5px; font-weight: 700; }
.kind-badge.case { background: #edf3ef; color: #4d6b5e; }
.kind-badge.template { background: var(--green); color: #fff9ef; }
.detail-new-badge { background: #fff0e6; color: #b6582d; letter-spacing: 0.04em; }
.category-badge { background: #f8f1e5; color: #8a6b48; font-weight: 600; }
.info-panel h1 { margin: 11px 0 9px; color: #243e34; font-family: var(--serif); font-size: clamp(28px, 3.1vw, 41px); font-weight: 700; line-height: 1.3; letter-spacing: -0.01em; }
.detail-lead { margin: 0 0 17px; color: #657e71; font-size: 12.5px; line-height: 1.85; }
.author-row { display: flex; align-items: center; flex-wrap: wrap; gap: 9px; padding: 14px 0 14px; border-top: 1px solid #e8eee7; border-bottom: 1px solid #e8eee7; }
.author-avatar { width: 35px; height: 35px; flex: 0 0 auto; border-radius: 50%; object-fit: cover; background: #def0e8; }
.avatar-fallback { display: grid; place-items: center; color: #2e6555; font-family: var(--serif); font-size: 17px; }
.author-copy { display: flex; flex-direction: column; gap: 1px; margin-right: 7px; }
.author-copy span, .source-box > span { color: #92a198; font-size: 9.5px; }
.author-copy strong { color: #405f52; font-size: 11.5px; }
.source-box { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 6px; margin-left: auto; max-width: 62%; padding-left: 14px; border-left: 1px solid #e4ece6; }
.source-box > span { flex-basis: 100%; }
.source-box a, .source-box strong { display: inline-flex; align-items: center; gap: 3px; color: #477163; font-size: 11px; font-weight: 650; }
.source-box a:hover { color: var(--accent-dark); }
.source-box em { padding: 1px 5px; border-radius: 4px; background: #edf4ef; color: #6d897c; font-size: 9px; font-style: normal; }
.detail-tags { display: flex; flex-wrap: wrap; gap: 6px 8px; margin: 15px 0 16px; }
.detail-tags a { color: #769084; font-size: 11.5px; line-height: 1.5; }
.detail-tags a:hover { color: var(--green); }
.spec-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 18px; margin: 0 0 18px; padding: 13px 15px; border: 1px solid #e7eee8; border-radius: 12px; background: #f8faf3; }
.spec-grid > div { min-width: 0; }
.spec-grid dt { margin-bottom: 3px; color: #9aa89f; font-size: 9.5px; }
.spec-grid dd { display: flex; align-items: center; gap: 4px; margin: 0; overflow-wrap: anywhere; color: #436254; font-size: 11.5px; font-weight: 650; line-height: 1.6; }

.prompt-box { padding: 17px 17px 14px; border: 1px solid #dfe8e1; border-radius: 16px; background: #f2f7f3; }
.prompt-box-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 11px; }
.prompt-box-head h2 { margin: 2px 0 0; color: #294b3e; font-family: var(--serif); font-size: 20px; line-height: 1.3; }
.translate-switch { display: inline-flex; gap: 2px; padding: 3px; border: 1px solid #d5e2da; border-radius: 999px; background: #e8f0ea; }
.translate-switch button { padding: 4px 11px; border: 0; border-radius: 999px; background: transparent; color: #6f8b7d; font-size: 10.5px; cursor: pointer; }
.translate-switch button.active { background: #fffdf7; color: var(--green); font-weight: 700; box-shadow: 0 2px 5px rgba(35, 72, 57, 0.1); }
.original-chip { padding: 4px 10px; border-radius: 999px; background: #e3eee7; color: #688575; font-size: 10px; }
.prompt-text { max-height: 430px; margin: 0; padding: 0; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; color: #2d4d41; font-family: 'SFMono-Regular', Consolas, 'Microsoft YaHei', monospace; font-size: 12.5px; line-height: 1.9; scrollbar-width: thin; }
.prompt-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 15px; }
.prompt-actions .btn { min-height: 39px; }
.copy-main-btn { min-width: 134px; justify-content: center; }
.generate-toggle { background: rgba(255, 253, 247, 0.75); }
.copy-error { margin: 10px 0 0; color: var(--danger); font-size: 11px; }
.prompt-note { margin: 11px 0 0; color: #8ca095; font-size: 10px; line-height: 1.7; }

.generator-panel { margin-top: 15px; padding: 18px; border: 1px solid #e9dfcd; border-radius: 16px; background: #fffaf1; }
.generator-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.generator-head h3 { margin: 2px 0 0; color: #5d4b37; font-family: var(--serif); font-size: 21px; }
.generator-close { display: grid; place-items: center; width: 29px; height: 29px; border: 0; border-radius: 50%; background: #f3eadb; color: #8c7b66; cursor: pointer; }
.generator-lead { margin: 8px 0 13px; color: #917e68; font-size: 11px; line-height: 1.8; }
.variable-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 11px 12px; }
.variable-grid label { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.variable-grid label > span { display: flex; align-items: center; gap: 5px; color: #705f4c; font-size: 10.5px; font-weight: 650; }
.variable-grid code { color: #a18c74; font-family: 'SFMono-Regular', Consolas, monospace; font-size: 8px; font-weight: 400; overflow-wrap: anywhere; }
.variable-grid input { width: 100%; height: 34px; padding: 0 9px; border: 1px solid #e7dbc6; border-radius: 8px; outline: 0; background: #fffdf8; color: #564636; font-size: 11.5px; }
.variable-grid input:focus { border-color: #c18d58; box-shadow: 0 0 0 2px rgba(217, 156, 98, 0.13); }
.generator-actions { display: flex; justify-content: flex-end; margin-top: 14px; }
.generated-result { margin-top: 15px; padding-top: 15px; border-top: 1px solid #eadfce; }
.generated-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; color: #655443; font-size: 12px; }
.generated-result pre { max-height: 300px; margin: 10px 0 0; padding: 13px; overflow: auto; border: 1px solid #e7dac4; border-radius: 10px; background: #fffdf7; white-space: pre-wrap; overflow-wrap: anywhere; color: #4b4033; font-family: 'SFMono-Regular', Consolas, 'Microsoft YaHei', monospace; font-size: 11.5px; line-height: 1.85; }
.disclaimer { margin: 15px 0 0; color: #94a39a; font-size: 10px; line-height: 1.8; }

.related-section { margin-top: 32px; padding-top: 23px; border-top: 1px solid #e6ede8; }
.related-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; margin-bottom: 14px; }
.related-head h2 { margin: 2px 0 0; color: #29483b; font-family: var(--serif); font-size: 25px; }
.related-head a { display: inline-flex; align-items: center; gap: 3px; color: #738c80; font-size: 11px; }
.related-head a:hover { color: var(--green); }
.related-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
.related-card { display: block; min-width: 0; overflow: hidden; border: 1px solid rgba(31, 43, 37, 0.09); border-radius: 12px; background: #fffefb; transition: transform 0.18s ease, box-shadow 0.18s ease; }
.related-card:hover { transform: translateY(-2px); box-shadow: 0 9px 22px rgba(25, 50, 39, 0.09); }
.related-media { position: relative; aspect-ratio: 4 / 3; overflow: hidden; background: #edf2ed; }
.related-media img { display: block; width: 100%; height: 100%; object-fit: cover; }
.related-media span { position: absolute; top: 7px; left: 7px; padding: 3px 6px; border-radius: 5px; background: rgba(255, 254, 246, 0.9); color: #557465; font-size: 9px; font-weight: 700; }
.related-card h3 { margin: 0; padding: 10px 11px; color: #345447; font-size: 12px; font-weight: 650; line-height: 1.6; }
.detail-bottom { display: flex; justify-content: center; margin-top: 27px; }

@media (max-width: 980px) {
  .prompt-detail-card { padding: 19px; border-radius: 20px; }
  .detail-grid { grid-template-columns: 1fr; gap: 23px; }
  .gallery-panel { position: static; }
  .main-image img { max-height: 550px; }
  .related-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (max-width: 680px) {
  .detail-container { padding-top: 16px; }
  .detail-loading { grid-template-columns: 1fr; padding: 16px; gap: 15px; }
  .loading-thumb { min-height: 260px; }
  .detail-copy h1, .info-panel h1 { font-size: 29px; }
  .source-box { margin-left: 0; max-width: 100%; padding-left: 0; border-left: 0; flex-basis: 100%; }
  .author-row { align-items: flex-start; }
  .spec-grid { gap: 9px 13px; }
  .prompt-box { padding: 14px 12px 12px; }
  .variable-grid { grid-template-columns: 1fr; }
  .related-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .related-card h3 { font-size: 11.5px; padding: 8px; }
  .detail-bottom .btn { width: 100%; justify-content: center; }
}
@media (max-width: 420px) {
  .prompt-detail-card { padding: 12px; }
  .main-image { border-radius: 12px; }
  .info-panel h1 { font-size: 26px; }
  .prompt-text { font-size: 12px; max-height: 380px; }
}
</style>
