<script setup>
import { ArrowUpRight } from 'lucide-vue-next'
</script>

<template>
  <aside class="site-promo" aria-label="推广：吴哥同款录屏软件" data-nosnippet>
    <div class="promo-mark" aria-hidden="true">
      <span class="promo-dot"></span>
      <span>REC</span>
    </div>
    <div class="promo-copy">
      <span class="promo-label">推广 · 吴哥同款</span>
      <h3>猛忒录屏，高清录屏软件高速下载</h3>
      <p>屏幕画面、系统声音和麦克风一起录，创作、教程、游戏记录都好用。</p>
    </div>
    <a
      class="promo-link"
      href="https://mengpc.com"
      target="_blank"
      rel="sponsored noopener noreferrer"
      aria-label="前往 mengpc.com 了解吴哥同款录屏软件"
    >
      <span>前往 mengpc.com</span>
      <ArrowUpRight :size="17" />
    </a>
  </aside>
</template>

<style scoped>
.site-promo {
  position: relative;
  display: flex;
  align-items: center;
  gap: 18px;
  margin: 34px 0 12px;
  padding: 22px 24px;
  overflow: hidden;
  border: 1px solid #d7e7df;
  border-radius: 12px;
  background:
    radial-gradient(circle at 100% 0, rgba(226, 105, 69, 0.15), transparent 14rem),
    linear-gradient(120deg, #edf7f2 0%, #f8fbf7 60%, #fff8ee 100%);
}
.site-promo::after {
  content: '';
  position: absolute;
  right: -22px;
  bottom: -34px;
  width: 140px;
  height: 140px;
  border: 20px solid rgba(30, 107, 89, 0.055);
  border-radius: 50%;
  pointer-events: none;
}
.promo-mark {
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  align-content: center;
  gap: 5px;
  width: 58px;
  height: 58px;
  border-radius: 14px;
  background: #163f35;
  color: #f7fbf7;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.14em;
  box-shadow: 0 8px 18px rgba(22, 63, 53, 0.2);
}
.promo-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #e26945;
  box-shadow: 0 0 0 4px rgba(226, 105, 69, 0.18);
}
.promo-copy {
  position: relative;
  z-index: 1;
  flex: 1;
  min-width: 0;
}
.promo-label {
  display: inline-block;
  margin-bottom: 3px;
  color: #1e6b59;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
}
.promo-copy h3 {
  margin: 0 0 4px;
  color: #173f35;
  font-family: var(--sans);
  font-size: 20px;
  font-weight: 700;
  line-height: 1.45;
}
.promo-copy p {
  margin: 0;
  color: #547067;
  font-size: 13px;
  line-height: 1.75;
}
.promo-link {
  position: relative;
  z-index: 1;
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 11px 16px;
  border-radius: 9px;
  background: #e26945;
  color: #fffaf2;
  font-size: 13px;
  font-weight: 700;
  text-decoration: none;
  transition: transform 0.2s ease, background 0.2s ease;
}
.promo-link:hover {
  background: #c95432;
  transform: translateY(-1px);
}
@media (max-width: 650px) {
  .site-promo {
    align-items: flex-start;
    flex-wrap: wrap;
    gap: 13px;
    padding: 18px;
  }
  .promo-mark {
    width: 48px;
    height: 48px;
    border-radius: 12px;
    font-size: 10px;
  }
  .promo-copy {
    flex-basis: calc(100% - 64px);
  }
  .promo-copy h3 {
    font-size: 17px;
  }
  .promo-link {
    width: 100%;
    justify-content: center;
  }
}
</style>
