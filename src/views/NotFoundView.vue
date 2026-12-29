<script setup>
import { ArrowLeft, Feather } from 'lucide-vue-next'
</script>

<template>
  <div class="container page not-found">
    <div class="not-found-inner">
      <span class="not-found-code">404</span>
      <span class="not-found-icon"><Feather :size="27" /></span>
      <h1>这一页好像还没写</h1>
      <p>你要找的内容可能被移动了，也可能只是走错了一条小路。</p>
      <div class="not-found-actions">
        <RouterLink to="/" class="btn btn-primary"><ArrowLeft :size="15" /> 回到首页</RouterLink>
        <RouterLink to="/articles" class="btn btn-outline">去读文章</RouterLink>
      </div>
    </div>
  </div>
</template>

<style scoped>
.not-found {
  padding-top: 90px;
  padding-bottom: 70px;
}
.not-found-inner {
  position: relative;
  max-width: 620px;
  margin: 0 auto;
  padding: 55px 25px;
  text-align: center;
}
.not-found-code {
  display: block;
  color: rgba(197, 90, 56, 0.14);
  font-family: Georgia, 'Times New Roman', serif;
  font-size: clamp(120px, 22vw, 220px);
  line-height: 1;
  letter-spacing: -0.08em;
  font-weight: 700;
}
.not-found-icon {
  position: absolute;
  top: 37%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 58px;
  height: 58px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--paper);
  color: var(--accent-dark);
  border: 1px solid var(--line);
}
.not-found h1 {
  margin: -10px 0 12px;
  font-family: var(--serif);
  font-size: 31px;
}
.not-found p {
  color: var(--muted);
  font-size: 13px;
  line-height: 1.8;
}
.not-found-actions {
  display: flex;
  justify-content: center;
  gap: 10px;
  margin-top: 22px;
}
</style>
