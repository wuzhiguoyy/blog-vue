<script setup>
import { ref } from 'vue'
import { ArrowUpRight, Clock3, Eye, LockKeyhole, MessageCircle } from 'lucide-vue-next'
import { formatDate, formatNumber, isTrue } from '../utils/format'

defineProps({
  article: { type: Object, required: true },
  compact: { type: Boolean, default: false },
})

const coverFailed = ref(false)
</script>

<template>
  <article class="article-card" :class="{ compact }">
    <RouterLink :to="`/articles/${article.slug}`" class="card-cover" :class="{ 'no-cover': !article.coverUrl || coverFailed }">
      <img
        v-if="article.coverUrl && !coverFailed"
        :src="article.coverUrl"
        :alt="article.title"
        loading="lazy"
        @error="coverFailed = true"
      />
      <template v-else>
        <span class="cover-ornament">{{ (article.category?.name || '文').slice(0, 1) }}</span>
        <span class="cover-caption">{{ article.title }}</span>
      </template>
      <span v-if="article.accessLevel === 'MEMBER'" class="cover-lock"><LockKeyhole :size="12" /> 会员</span>
      <span v-if="isTrue(article.featured)" class="cover-feature">精选</span>
    </RouterLink>

    <div class="card-body">
      <div class="card-top">
        <RouterLink
          v-if="article.category?.slug"
          :to="{ path: '/articles', query: { categorySlug: article.category.slug } }"
          class="card-category"
        >
          {{ article.category.name || '未分类' }}
        </RouterLink>
        <span v-else class="card-category">未分类</span>
        <span class="card-date">{{ formatDate(article.publishedAt) }}</span>
      </div>
      <RouterLink :to="`/articles/${article.slug}`" class="card-title">{{ article.title }}</RouterLink>
      <p v-if="!compact" class="card-summary">{{ article.summary }}</p>
      <div class="card-meta">
        <span><Clock3 :size="13" /> {{ article.readingMinutes || '0' }} 分钟</span>
        <span><Eye :size="13" /> {{ formatNumber(article.viewCount) }}</span>
        <span><MessageCircle :size="13" /> {{ article.commentCount || '0' }}</span>
        <RouterLink :to="`/articles/${article.slug}`" class="card-arrow" aria-label="阅读文章">
          <ArrowUpRight :size="16" />
        </RouterLink>
      </div>
    </div>
  </article>
</template>

<style scoped>
.article-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  border: 1px solid #e8ebee;
  border-radius: 12px;
  background: #ffffff;
  overflow: hidden;
  box-shadow: 0 2px 9px rgba(31, 35, 41, 0.03);
  transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
}
.article-card:hover {
  transform: translateY(-2px);
  border-color: #d9e0e5;
  box-shadow: 0 10px 26px rgba(31, 35, 41, 0.08);
}
.card-cover {
  position: relative;
  aspect-ratio: 16 / 9;
  height: auto;
  display: block;
  overflow: hidden;
  background: #dfe6df;
}
.card-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.5s ease;
}
.article-card:hover .card-cover img {
  transform: scale(1.035);
}
.card-cover.no-cover {
  background: linear-gradient(135deg, #eaf0f2, #dfeae5);
}
.cover-ornament {
  position: absolute;
  right: 26px;
  top: 13px;
  font-family: Georgia, 'Songti SC', serif;
  font-size: 88px;
  line-height: 1;
  color: rgba(30, 77, 69, 0.14);
  font-weight: 700;
}
.cover-caption {
  position: absolute;
  left: 24px;
  bottom: 22px;
  right: 24px;
  font-family: var(--serif);
  font-size: 19px;
  line-height: 1.5;
  color: var(--ink-soft);
  z-index: 1;
}
.cover-lock,
.cover-feature {
  position: absolute;
  top: 14px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border-radius: 999px;
  background: rgba(255, 250, 242, 0.88);
  color: var(--ink);
  font-size: 11px;
  backdrop-filter: blur(5px);
  z-index: 2;
}
.cover-lock {
  left: 14px;
}
.cover-feature {
  left: 70px;
  background: var(--accent);
  color: #fffaf2;
}
.card-body {
  padding: 15px 17px 14px;
  display: flex;
  flex-direction: column;
  flex: 1;
}
.card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 7px;
}
.card-category {
  color: var(--accent-dark);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0;
}
.card-date {
  color: var(--muted);
  font-size: 11px;
}
.card-title {
  font-family: var(--sans);
  font-size: 17px;
  font-weight: 600;
  line-height: 1.55;
  letter-spacing: 0;
  transition: color 0.2s;
}
.card-title:hover {
  color: var(--green);
}
.card-summary {
  margin: 7px 0 11px;
  color: var(--ink-soft);
  font-size: 13px;
  line-height: 1.65;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.card-meta {
  margin-top: auto;
  padding-top: 10px;
  border-top: 1px solid #f0f1f3;
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  color: var(--muted);
}
.card-meta span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.card-arrow {
  display: none;
}
.card-arrow:hover {
  background: var(--green);
  color: #f8f4ea;
}
.compact .card-cover {
  aspect-ratio: 16 / 9;
  height: auto;
}
.compact .card-title {
  font-size: 16px;
}
@media (max-width: 600px) {
  .card-cover {
    aspect-ratio: 16 / 9;
    height: auto;
  }
  .card-title {
    font-size: 16px;
  }
}
</style>
