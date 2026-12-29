<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DOMPurify from 'dompurify'
import { marked } from 'marked'
import { ArrowLeft, ArrowRight, Bookmark, CalendarDays, Eye, LockKeyhole, MessageCircle, Reply, Search, Send, Trash2, UserRound } from 'lucide-vue-next'
import { bookmarkApi, commentApi, contentApi } from '../api'
import SitePromo from '../components/SitePromo.vue'
import { auth } from '../stores/auth'
import { formatDate, formatDateTime, formatNumber, isTrue } from '../utils/format'
import { applyArticleSeo, setPageSeo } from '../utils/seo'

const route = useRoute()
const router = useRouter()

const detail = ref(null)
const loading = ref(true)
const error = ref('')
const markdownHtml = computed(() => {
  const source = detail.value?.contentMarkdown
  if (!source) return ''
  return DOMPurify.sanitize(marked.parse(source))
})

const bookmarkBusy = ref(false)
const bookmarkNotice = ref('')
const bookmarkError = ref('')

const comments = ref([])
const commentsLoading = ref(false)
const commentsError = ref('')
const commentsTotal = ref('0')
const commentText = ref('')
const commentSubmitting = ref(false)
const commentError = ref('')
const replyingTo = ref(null)
const sidebarKeyword = ref('')

function searchFromSidebar() {
  const value = sidebarKeyword.value.trim()
  router.push(value ? { path: '/articles', query: { keyword: value } } : { path: '/articles' })
}

function commentAuthor(comment) {
  return comment.user?.nickname || '读者'
}

function parentAuthor(comment) {
  if (!comment.parentId) return ''
  const parent = comments.value.find((item) => item.id === comment.parentId)
  return parent ? commentAuthor(parent) : ''
}

async function loadComments() {
  if (!detail.value?.article?.id) return
  commentsLoading.value = true
  commentsError.value = ''
  try {
    const all = []
    let page = 1
    let totalPages = 1
    let total = '0'
    while (page <= totalPages) {
      const result = await contentApi.comments(detail.value.article.id, { page: String(page), pageSize: '50' })
      if (result.records?.length) all.push(...result.records)
      total = result.total
      totalPages = Number(result.totalPages) || 0
      page += 1
    }
    comments.value = all
    commentsTotal.value = total
  } catch (err) {
    commentsError.value = err.message
  } finally {
    commentsLoading.value = false
  }
}

async function load() {
  loading.value = true
  error.value = ''
  detail.value = null
  comments.value = []
  bookmarkNotice.value = ''
  bookmarkError.value = ''
  commentError.value = ''
  try {
    detail.value = await contentApi.article(route.params.slug)
    applyArticleSeo(detail.value.article, detail.value.contentMarkdown)
    await loadComments()
  } catch (err) {
    error.value = err.message
    setPageSeo({
      title: '文章未找到 - 吴哥博客 | 返回首页继续阅读',
      description: '这篇文章不存在、已被删除或暂未发布，返回吴哥博客首页继续阅读 AI 工具、本地部署与编程开发内容。',
      path: route.path,
      noindex: true,
    })
  } finally {
    loading.value = false
  }
}

async function toggleBookmark() {
  if (!auth.token) {
    router.push({ path: '/login', query: { redirect: route.fullPath } })
    return
  }
  bookmarkBusy.value = true
  bookmarkNotice.value = ''
  bookmarkError.value = ''
  try {
    if (isTrue(detail.value.bookmarked)) {
      await bookmarkApi.remove(detail.value.article.id)
      detail.value.bookmarked = 'false'
      bookmarkNotice.value = '已取消收藏'
    } else {
      await bookmarkApi.add(detail.value.article.id)
      detail.value.bookmarked = 'true'
      bookmarkNotice.value = '已收藏到个人中心'
    }
  } catch (err) {
    bookmarkError.value = err.message
  } finally {
    bookmarkBusy.value = false
  }
}

function startReply(comment) {
  if (!auth.token) {
    router.push({ path: '/login', query: { redirect: route.fullPath } })
    return
  }
  replyingTo.value = comment
  const input = document.getElementById('comment-input')
  if (input) input.focus()
}

function cancelReply() {
  replyingTo.value = null
}

async function submitComment() {
  if (!auth.token) {
    router.push({ path: '/login', query: { redirect: route.fullPath } })
    return
  }
  const content = commentText.value.trim()
  if (!content) {
    commentError.value = '写下你想说的话吧'
    return
  }
  if (content.length > 1000) {
    commentError.value = '评论内容不能超过 1000 个字符'
    return
  }
  commentSubmitting.value = true
  commentError.value = ''
  try {
    await commentApi.create(detail.value.article.id, {
      content,
      parentId: replyingTo.value?.id || null,
    })
    commentText.value = ''
    replyingTo.value = null
    await loadComments()
  } catch (err) {
    commentError.value = err.message
  } finally {
    commentSubmitting.value = false
  }
}

async function removeComment(comment) {
  if (!window.confirm('确定删除这条评论吗？删除后无法恢复。')) return
  commentError.value = ''
  try {
    await commentApi.remove(comment.id)
    await loadComments()
  } catch (err) {
    commentError.value = err.message
  }
}

watch(() => route.params.slug, load)
onMounted(load)
</script>

<template>
  <div class="container page detail-page">
    <div v-if="loading" class="detail-loading">
      <div class="skeleton" style="height: 20px; width: 140px"></div>
      <div class="skeleton" style="height: 64px; width: 82%; margin-top: 30px"></div>
      <div class="skeleton" style="height: 20px; width: 48%; margin-top: 16px"></div>
      <div class="skeleton" style="height: 380px; width: 100%; margin-top: 42px"></div>
      <div class="skeleton" style="height: 300px; width: 100%; margin-top: 26px"></div>
    </div>

    <div v-else-if="error" class="state surface">
      <span class="state-icon"><ArrowLeft :size="21" /></span>
      <strong>文章暂时打不开</strong>
      <p>{{ error }}</p>
      <RouterLink to="/articles" class="btn btn-outline btn-sm">返回文章列表</RouterLink>
    </div>

    <template v-else-if="detail">
      <div class="detail-nav">
        <RouterLink to="/articles" class="back-link"><ArrowLeft :size="15" /> 所有文章</RouterLink>
        <span class="detail-nav-sep">/</span>
        <RouterLink
          v-if="detail.article.category?.slug"
          :to="{ path: '/articles', query: { categorySlug: detail.article.category.slug } }"
          class="detail-category"
        >
          {{ detail.article.category.name }}
        </RouterLink>
      </div>

      <article class="article-detail">
        <header class="detail-header">
          <h1>{{ detail.article.title }}</h1>
          <div class="detail-meta">
            <span><CalendarDays :size="15" /> {{ formatDate(detail.article.publishedAt) }}</span>
            <span><UserRound :size="15" /> 吴哥博客</span>
            <RouterLink
              v-if="detail.article.category?.slug"
              :to="{ path: '/articles', query: { categorySlug: detail.article.category.slug } }"
              class="detail-meta-category"
            >
              {{ detail.article.category.name }}
            </RouterLink>
            <span v-if="detail.accessLevel === 'MEMBER'" class="detail-meta-member"><LockKeyhole :size="14" /> 会员专享</span>
            <span class="detail-meta-views"><Eye :size="15" /> {{ formatNumber(detail.article.viewCount) }} 次阅读</span>
          </div>
        </header>

        <img v-if="detail.article.coverUrl" :src="detail.article.coverUrl" :alt="detail.article.title" class="detail-cover" />

        <div v-if="isTrue(detail.locked)" class="locked-panel surface">
          <span class="locked-icon"><LockKeyhole :size="28" /></span>
          <span class="eyebrow">MEMBERS ONLY</span>
          <h2>这篇内容留给认真读完的人</h2>
          <p>这是一篇会员专享文章。有效的会员读者可以阅读完整正文，其他读者暂时只能看到摘要。</p>
          <div class="locked-actions">
            <RouterLink v-if="!auth.token" :to="{ path: '/login', query: { redirect: route.fullPath } }" class="btn btn-primary">登录后查看</RouterLink>
            <RouterLink to="/membership" class="btn btn-accent">了解会员</RouterLink>
            <RouterLink to="/articles" class="btn btn-ghost">继续看公开文章</RouterLink>
          </div>
          <p v-if="auth.token" class="locked-hint">当前账号的会员状态：{{ auth.user?.membership?.active === 'true' ? '有效' : '未开通或已过期' }}</p>
        </div>

        <div v-else class="markdown-body" v-html="markdownHtml"></div>
        <p v-if="!isTrue(detail.locked) && !detail.contentMarkdown" class="empty-content">这篇文章的正文暂时为空。</p>

        <SitePromo />

        <footer class="detail-footer">
          <div class="detail-tags">
            <RouterLink
              v-for="tag in detail.tags"
              :key="tag.id"
              :to="{ path: '/articles', query: { tagSlug: tag.slug } }"
              class="chip"
            >
              # {{ tag.name }}
            </RouterLink>
          </div>
          <div class="detail-actions">
            <span v-if="bookmarkNotice" class="bookmark-note">{{ bookmarkNotice }}</span>
            <span v-if="bookmarkError" class="bookmark-note error">{{ bookmarkError }}</span>
            <button class="btn btn-outline btn-sm" :disabled="bookmarkBusy" @click="toggleBookmark">
              <Bookmark :size="15" :fill="isTrue(detail.bookmarked) ? 'currentColor' : 'none'" />
              {{ isTrue(detail.bookmarked) ? '已收藏' : '收藏文章' }}
            </button>
          </div>
        </footer>

        <nav v-if="detail.previous || detail.next" class="neighbor-nav" aria-label="相邻文章">
          <RouterLink v-if="detail.previous" :to="`/articles/${detail.previous.slug}`" class="neighbor previous">
            <span><ArrowLeft :size="14" /> 更早一篇</span>
            <strong>{{ detail.previous.title }}</strong>
          </RouterLink>
          <span v-else></span>
          <RouterLink v-if="detail.next" :to="`/articles/${detail.next.slug}`" class="neighbor next">
            <span>更新一篇 <ArrowRight :size="14" /></span>
            <strong>{{ detail.next.title }}</strong>
          </RouterLink>
        </nav>
      </article>

      <aside class="detail-aside" aria-label="文章侧栏">
        <form class="detail-search" @submit.prevent="searchFromSidebar">
          <div class="detail-search-field">
            <Search :size="17" />
            <input v-model="sidebarKeyword" type="search" placeholder="搜索文章" aria-label="搜索文章" />
          </div>
          <button class="btn btn-primary btn-sm" type="submit">搜索</button>
        </form>
        <section class="detail-aside-card">
          <span class="eyebrow">WUGE'S NOTES</span>
          <h2>吴哥博客</h2>
          <p>记录 AI 工具、编程开发和真实成长经验，分享可复用的方法。</p>
          <RouterLink to="/articles" class="detail-aside-link">浏览全部文章 <ArrowRight :size="14" /></RouterLink>
        </section>
      </aside>

      <section class="comments-section">
        <div class="section-heading">
          <div>
            <span class="eyebrow">DISCUSSION</span>
            <h2>评论与回应 <small>{{ commentsTotal }}</small></h2>
            <p>不同意见值得被认真对待，保持善意，也保持自己的判断。</p>
          </div>
        </div>

        <div v-if="commentError" class="alert error comment-alert">{{ commentError }}</div>

        <form v-if="auth.token" class="comment-form surface" @submit.prevent="submitComment">
          <div v-if="replyingTo" class="replying-tip">
            正在回复 <strong>{{ commentAuthor(replyingTo) }}</strong>
            <button type="button" @click="cancelReply">取消回复</button>
          </div>
          <textarea
            id="comment-input"
            v-model="commentText"
            class="textarea"
            maxlength="1000"
            placeholder="写下你的想法…"
            rows="3"
          ></textarea>
          <div class="comment-form-foot">
            <span>{{ commentText.length }} / 1000</span>
            <button class="btn btn-primary btn-sm" type="submit" :disabled="commentSubmitting">
              <Send :size="14" /> {{ commentSubmitting ? '发送中…' : '发表评论' }}
            </button>
          </div>
        </form>
        <div v-else class="comment-login surface">
          <UserRound :size="20" />
          <span>登录后可以参与讨论，也可以收藏文章。</span>
          <RouterLink :to="{ path: '/login', query: { redirect: route.fullPath } }" class="btn btn-outline btn-sm">登录</RouterLink>
          <RouterLink to="/register" class="text-link">还没有账号？</RouterLink>
        </div>

        <div v-if="commentsLoading" class="state">
          <span class="spinner"></span><span>正在加载评论…</span>
        </div>
        <div v-else-if="commentsError" class="alert error">{{ commentsError }}</div>
        <div v-else-if="!comments.length" class="state surface comments-empty">
          <span class="state-icon"><MessageCircle :size="21" /></span>
          <strong>还没有评论</strong>
          <p>如果这篇文章让你想到什么，欢迎留下第一句话。</p>
        </div>
        <div v-else class="comment-list">
          <article v-for="comment in comments" :key="comment.id" class="comment-item">
            <img v-if="comment.user?.avatarUrl" :src="comment.user.avatarUrl" alt="" class="comment-avatar" />
            <span v-else class="comment-avatar placeholder">{{ commentAuthor(comment).slice(0, 1) }}</span>
            <div class="comment-body">
              <div class="comment-head">
                <strong>{{ commentAuthor(comment) }}</strong>
                <span v-if="comment.parentId" class="reply-context"><Reply :size="12" /> 回复 {{ parentAuthor(comment) || '其他读者' }}</span>
                <time>{{ formatDateTime(comment.createdAt) }}</time>
              </div>
              <p>{{ comment.content }}</p>
              <div class="comment-actions">
                <button v-if="auth.token" type="button" @click="startReply(comment)"><Reply :size="13" /> 回复</button>
                <button v-if="isTrue(comment.mine)" type="button" class="delete" @click="removeComment(comment)"><Trash2 :size="13" /> 删除</button>
              </div>
            </div>
          </article>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.detail-page {
  width: min(1180px, calc(100% - 44px));
  max-width: 1180px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 292px;
  column-gap: 20px;
  align-items: start;
}
.detail-page > .detail-loading,
.detail-page > .state {
  grid-column: 1 / -1;
}
.detail-loading {
  padding-top: 5px;
}
.detail-nav {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  gap: 9px;
  margin-bottom: 25px;
  font-size: 12px;
  color: var(--muted);
}
.back-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--ink-soft);
}
.back-link:hover {
  color: var(--accent-dark);
}
.detail-nav-sep {
  opacity: 0.45;
}
.detail-category {
  color: var(--accent-dark);
  font-weight: 650;
}
.article-detail {
  grid-column: 1;
  min-width: 0;
  padding: 46px 52px 38px;
  border: 1px solid #e8ebee;
  border-radius: 12px;
  background: #ffffff;
  box-shadow: 0 4px 18px rgba(31, 35, 41, 0.035);
}
.detail-header {
  margin-bottom: 28px;
}
.detail-header h1 {
  margin: 0 0 20px;
  color: #20242a;
  font-family: var(--sans);
  font-size: clamp(31px, 4.2vw, 48px);
  font-weight: 500;
  line-height: 1.43;
  letter-spacing: -0.02em;
}
.detail-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  color: #9097a0;
  font-size: 13px;
}
.detail-meta > span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.detail-meta-category {
  display: inline-flex;
  align-items: center;
  padding: 2px 9px;
  border-radius: 4px;
  background: #f1f3f5;
  color: #8b9198;
  font-size: 12px;
  line-height: 1.8;
}
.detail-meta-category:hover {
  color: #4d5963;
  background: #e9edef;
}
.detail-meta-member {
  color: var(--accent-dark);
}
.detail-meta-views {
  margin-left: auto;
}
.detail-cover {
  display: block;
  width: 100%;
  max-height: 520px;
  object-fit: cover;
  border-radius: 5px;
  margin-bottom: 32px;
}
.detail-aside {
  grid-column: 2;
  grid-row: 2;
  position: sticky;
  top: 88px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
.detail-search {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 18px;
  border: 1px solid #e8ebee;
  border-radius: 12px;
  background: #ffffff;
}
.detail-search-field {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  height: 36px;
  padding: 0 10px;
  border: 1px solid #e2e6ea;
  border-radius: 8px;
  color: #99a0a8;
  background: #fbfcfd;
}
.detail-search-field input {
  width: 100%;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--ink);
  font-family: var(--sans);
  font-size: 13px;
}
.detail-aside-card {
  padding: 21px 20px 19px;
  border: 1px solid #e8ebee;
  border-radius: 12px;
  background: #ffffff;
}
.detail-aside-card .eyebrow {
  margin-bottom: 8px;
  font-size: 10px;
}
.detail-aside-card h2 {
  margin: 0 0 9px;
  font-family: var(--sans);
  font-size: 20px;
  font-weight: 600;
}
.detail-aside-card p {
  margin: 0 0 15px;
  color: #7a8490;
  font-size: 13px;
  line-height: 1.8;
}
.detail-aside-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--green);
  font-size: 13px;
  font-weight: 600;
}
.locked-panel {
  position: relative;
  overflow: hidden;
  padding: 44px 40px 42px;
  margin: 24px 0 34px;
  text-align: center;
  background:
    radial-gradient(circle at 90% 8%, rgba(197, 90, 56, 0.1), transparent 12rem),
    rgba(255, 253, 248, 0.78);
}
.locked-icon {
  display: inline-grid;
  place-items: center;
  width: 58px;
  height: 58px;
  border-radius: 50%;
  color: var(--accent-dark);
  background: var(--warm);
  margin-bottom: 10px;
}
.locked-panel .eyebrow {
  display: flex;
  justify-content: center;
  margin-bottom: 8px;
}
.locked-panel h2 {
  margin: 0 0 11px;
  font-family: var(--serif);
  font-size: 28px;
}
.locked-panel p {
  max-width: 510px;
  margin: 0 auto 21px;
  color: var(--ink-soft);
  font-size: 14px;
  line-height: 1.85;
}
.locked-actions {
  display: flex;
  justify-content: center;
  align-items: center;
  flex-wrap: wrap;
  gap: 9px;
}
.locked-panel .locked-hint {
  margin: 20px auto 0;
  font-size: 11px;
  color: var(--muted);
}
.markdown-body {
  color: #33383f;
  font-size: 18px;
  line-height: 1.95;
  letter-spacing: 0;
  overflow-wrap: anywhere;
}
.markdown-body :deep(h1),
.markdown-body :deep(h2),
.markdown-body :deep(h3),
.markdown-body :deep(h4) {
  color: #20242a;
  font-family: var(--sans);
  font-weight: 700;
  line-height: 1.5;
  margin: 1.7em 0 0.65em;
}
.markdown-body :deep(h2) {
  font-size: 28px;
}
.markdown-body :deep(h3) {
  font-size: 23px;
}
.markdown-body :deep(p) {
  margin: 0 0 1.18em;
}
.markdown-body :deep(a) {
  color: var(--accent-dark);
  border-bottom: 1px solid rgba(197, 90, 56, 0.32);
}
.markdown-body :deep(blockquote) {
  margin: 1.4em 0;
  padding: 13px 19px;
  border-left: 3px solid var(--accent);
  background: rgba(197, 90, 56, 0.045);
  color: var(--ink-soft);
  border-radius: 0 9px 9px 0;
}
.markdown-body :deep(blockquote p) {
  margin: 0;
}
.markdown-body :deep(ul),
.markdown-body :deep(ol) {
  padding-left: 1.4em;
  margin-bottom: 1.2em;
}
.markdown-body :deep(li) {
  margin-bottom: 0.35em;
}
.markdown-body :deep(code) {
  padding: 2px 6px;
  border-radius: 5px;
  background: rgba(30, 77, 69, 0.075);
  font-size: 0.88em;
  font-family: 'SFMono-Regular', Consolas, monospace;
}
.markdown-body :deep(pre) {
  padding: 17px 19px;
  border-radius: 12px;
  background: #1e302a;
  color: #e8eee5;
  overflow: auto;
  line-height: 1.7;
  margin-bottom: 1.4em;
}
.markdown-body :deep(pre code) {
  padding: 0;
  background: transparent;
  color: inherit;
}
.markdown-body :deep(img) {
  border-radius: 4px;
  display: block;
  margin: 1.4em auto;
  max-width: 100%;
  height: auto;
}
.markdown-body :deep(table) {
  width: 100%;
  border-collapse: collapse;
  margin-bottom: 1.4em;
  font-size: 14px;
}
.markdown-body :deep(th),
.markdown-body :deep(td) {
  border: 1px solid var(--line);
  padding: 8px 10px;
  text-align: left;
}
.markdown-body :deep(hr) {
  border: 0;
  border-top: 1px solid var(--line);
  margin: 2.2em 0;
}
.empty-content {
  padding: 26px;
  color: var(--muted);
  text-align: center;
}
.detail-footer {
  margin-top: 39px;
  padding: 18px 0;
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
  flex-wrap: wrap;
}
.detail-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.detail-actions {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
}
.bookmark-note {
  font-size: 11px;
  color: var(--green);
}
.bookmark-note.error {
  color: var(--danger);
}
.neighbor-nav {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 18px;
  margin-top: 25px;
}
.neighbor {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 15px 18px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: rgba(255, 253, 248, 0.46);
  transition: all 0.2s;
}
.neighbor.next {
  text-align: right;
  align-items: flex-end;
}
.neighbor:hover {
  border-color: rgba(30, 77, 69, 0.28);
  background: rgba(255, 253, 248, 0.8);
}
.neighbor span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: var(--muted);
}
.neighbor strong {
  font-family: var(--serif);
  font-weight: 500;
  font-size: 15px;
  line-height: 1.5;
}
.comments-section {
  grid-column: 1;
  min-width: 0;
  margin-top: 64px;
}
.comments-section h2 small {
  color: var(--accent);
  font-family: Georgia, serif;
  font-weight: 400;
  font-size: 18px;
  margin-left: 4px;
}
.comment-alert {
  margin-bottom: 13px;
}
.comment-form {
  padding: 17px 18px 13px;
  margin-bottom: 23px;
}
.replying-tip {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
  padding: 5px 9px;
  border-radius: 7px;
  background: var(--warm);
  color: #8d4b27;
  font-size: 12px;
}
.replying-tip button {
  border: 0;
  background: transparent;
  color: var(--accent-dark);
  font-size: 11px;
  text-decoration: underline;
}
.comment-form .textarea {
  border: 0;
  padding: 0;
  min-height: 76px;
  background: transparent;
  box-shadow: none;
}
.comment-form-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 9px;
  border-top: 1px solid var(--line);
  color: var(--muted);
  font-size: 11px;
}
.comment-login {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 11px;
  padding: 16px 20px;
  margin-bottom: 22px;
  color: var(--ink-soft);
  font-size: 13px;
}
.comment-login .btn {
  margin-left: auto;
}
.comments-empty {
  min-height: 160px;
}
.comment-list {
  display: flex;
  flex-direction: column;
}
.comment-item {
  display: flex;
  gap: 12px;
  padding: 19px 0;
  border-top: 1px solid var(--line);
}
.comment-avatar {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}
.comment-avatar.placeholder {
  display: grid;
  place-items: center;
  background: var(--green);
  color: #f8f4ea;
  font-family: var(--serif);
  font-size: 16px;
}
.comment-body {
  flex: 1;
  min-width: 0;
}
.comment-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.comment-head strong {
  font-size: 13px;
  color: var(--ink);
}
.comment-head time {
  margin-left: auto;
  color: var(--muted);
  font-size: 10px;
}
.reply-context {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: var(--accent-dark);
  font-size: 10px;
}
.comment-body > p {
  margin: 8px 0 7px;
  color: var(--ink-soft);
  font-size: 14px;
  line-height: 1.8;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.comment-actions {
  display: flex;
  gap: 11px;
}
.comment-actions button {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  border: 0;
  background: transparent;
  color: var(--muted);
  font-size: 11px;
  padding: 2px 0;
}
.comment-actions button:hover {
  color: var(--green);
}
.comment-actions button.delete:hover {
  color: var(--danger);
}
@media (max-width: 980px) {
  .detail-page {
    display: block;
    width: min(960px, calc(100% - 44px));
  }
  .detail-aside {
    display: none;
  }
  .article-detail {
    padding: 38px 40px 32px;
  }
}
@media (max-width: 650px) {
  .article-detail {
    padding: 26px 20px 24px;
    border-radius: 10px;
  }
  .detail-header h1 {
    font-size: 30px;
    line-height: 1.45;
  }
  .detail-meta {
    gap: 11px;
  }
  .detail-meta-views {
    margin-left: 0;
  }
  .detail-cover {
    margin-bottom: 24px;
  }
  .markdown-body {
    font-size: 16px;
  }
  .locked-panel {
    padding: 30px 18px 28px;
  }
  .locked-panel h2 {
    font-size: 24px;
  }
  .neighbor-nav {
    grid-template-columns: 1fr;
  }
  .neighbor.next {
    text-align: left;
    align-items: flex-start;
  }
  .detail-footer {
    align-items: flex-start;
    flex-direction: column;
  }
  .comment-head time {
    margin-left: 0;
    width: 100%;
  }
}
</style>
