<script setup>
import { ref } from 'vue'
import { CalendarDays, LockKeyhole } from 'lucide-vue-next'
import { formatDate, isTrue } from '../utils/format'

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
      <RouterLink :to="`/articles/${article.slug}`" class="card-title">{{ article.title }}</RouterLink>
      <div class="card-meta">
        <CalendarDays :size="14" />
        <span>{{ formatDate(article.publishedAt) }}</span>
      </div>
    </div>
  </article>
</template>

<style scoped>
.article-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  border: 1px solid #eceff1;
  border-radius: 8px;
  background: #ffffff;
  overflow: hidden;
  transition: transform 0.25s ease, box-shadow 0.25s ease;
}
.article-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 10px 26px rgba(31, 35, 41, 0.075);
}
.card-cover {
  position: relative;
  aspect-ratio: 16 / 10;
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
  flex: 1;
  padding: 19px 20px 17px;
  display: flex;
  flex-direction: column;
}
.card-title {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  font-family: var(--sans);
  font-size: 18px;
  font-weight: 600;
  line-height: 1.6;
  letter-spacing: 0;
  color: #1d2129;
  transition: color 0.2s;
}
.card-title:hover {
  color: var(--green);
}
.card-meta {
  margin-top: auto;
  padding-top: 16px;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #9aa0a7;
}
.compact .card-cover {
  aspect-ratio: 16 / 10;
}
.compact .card-title {
  font-size: 16px;
}
.compact .card-body {
  padding: 16px 17px 15px;
}
@media (max-width: 600px) {
  .card-cover {
    aspect-ratio: 16 / 10;
  }
  .card-title {
    font-size: 16px;
  }
}
</style>
