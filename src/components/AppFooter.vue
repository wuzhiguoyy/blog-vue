<script setup>
import { ArrowUpRight } from 'lucide-vue-next'
</script>

<template>
  <footer class="site-footer">
    <div class="container footer-inner">
      <div class="footer-brand">
        <img class="footer-seal" src="/brand/avatar.png" alt="吴哥博客" />
        <div>
          <strong>吴哥博客</strong>
          <p>记录思考，分享成长。</p>
        </div>
      </div>
      <div class="footer-links">
        <RouterLink to="/articles">文章</RouterLink>
        <RouterLink to="/categories">分类</RouterLink>
        <RouterLink to="/ai-tools">AI工具</RouterLink>
        <RouterLink to="/ai-knowledge">AI知识库</RouterLink>
        <RouterLink to="/ai-prompts">AI提示词</RouterLink>
        <RouterLink to="/membership">会员</RouterLink>
        <RouterLink to="/consultations">一对一咨询 <ArrowUpRight :size="13" /></RouterLink>
      </div>
      <span class="footer-note">Keep reading, keep thinking.</span>
    </div>
  </footer>
</template>

<style scoped>
.site-footer {
  margin-top: 56px;
  border-top: 1px solid var(--line);
  background: #ffffff;
}
.footer-inner {
  min-height: 112px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 25px;
  flex-wrap: wrap;
  padding-top: 28px;
  padding-bottom: 28px;
}
.footer-brand {
  display: flex;
  align-items: center;
  gap: 12px;
}
.footer-seal {
  width: 36px;
  height: 36px;
  display: block;
  object-fit: cover;
  border-radius: 50%;
  border: 1px solid var(--line);
}
.footer-brand strong {
  font-family: var(--serif);
  font-size: 16px;
}
.footer-brand p {
  margin: 4px 0 0;
  font-size: 11px;
  color: var(--muted);
}
.footer-links {
  display: flex;
  gap: 20px;
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--ink-soft);
}
.footer-links a {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}
.footer-links a:hover {
  color: var(--accent);
}
.footer-note {
  font-family: Georgia, serif;
  font-style: italic;
  font-size: 12px;
  color: var(--muted);
}
@media (max-width: 700px) {
  .footer-inner {
    flex-direction: column;
    align-items: flex-start;
    gap: 18px;
  }
}
</style>
