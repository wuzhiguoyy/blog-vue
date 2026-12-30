<script setup>
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChevronDown, LogOut, Menu, PenLine, Search, UserRound, X } from 'lucide-vue-next'
import { auth, logout } from '../stores/auth'

const route = useRoute()
const router = useRouter()
const mobileOpen = ref(false)
const userMenu = ref(null)

const links = [
  { to: '/', label: '首页' },
  { to: '/articles', label: '文章' },
  { to: '/categories', label: '分类' },
  { to: '/ai-tools', label: 'AI工具' },
  { to: '/ai-knowledge', label: 'AI知识库' },
  { to: '/ai-prompts', label: 'AI提示词' },
  { to: '/membership', label: '会员' },
  { to: '/consultations', label: '咨询' },
]

function isActive(to) {
  if (to === '/') return route.path === '/'
  if (to === '/articles') return route.path === '/articles' || route.path.startsWith('/articles/')
  return route.path === to || route.path.startsWith(`${to}/`)
}

async function handleLogout() {
  await logout()
  router.push('/')
}

watch(
  () => route.fullPath,
  () => {
    mobileOpen.value = false
    if (userMenu.value) userMenu.value.open = false
  },
)
</script>

<template>
  <header class="site-header">
    <div class="container header-inner">
      <RouterLink to="/" class="brand" aria-label="吴哥博客首页">
        <img class="brand-mark" src="/brand/avatar.png" alt="吴哥博客" />
        <span class="brand-copy">
          <strong>吴哥博客</strong>
          <small>WUGE'S NOTES</small>
        </span>
      </RouterLink>

      <nav class="main-nav" aria-label="主导航">
        <RouterLink
          v-for="link in links"
          :key="link.to"
          :to="link.to"
          class="nav-link"
          :class="{ active: isActive(link.to) }"
        >
          {{ link.label }}
        </RouterLink>
      </nav>

      <div class="header-actions">
        <RouterLink to="/articles" class="icon-button" aria-label="搜索文章">
          <Search :size="18" />
        </RouterLink>

        <template v-if="auth.token">
          <details ref="userMenu" class="user-menu">
            <summary class="user-summary">
              <img v-if="auth.user?.avatarUrl" :src="auth.user.avatarUrl" alt="" class="mini-avatar" />
              <span v-else class="mini-avatar placeholder">
                {{ (auth.user?.nickname || auth.user?.username || '读').slice(0, 1) }}
              </span>
              <span class="user-name">{{ auth.user?.nickname || '读者' }}</span>
              <ChevronDown :size="14" />
            </summary>
            <div class="user-dropdown">
              <div class="user-dropdown-head">
                <strong>{{ auth.user?.nickname || '读者' }}</strong>
                <span>{{ auth.user?.email || auth.user?.username }}</span>
              </div>
              <RouterLink to="/account" class="dropdown-item"><UserRound :size="16" /> 个人中心</RouterLink>
              <RouterLink to="/membership" class="dropdown-item"><PenLine :size="16" /> 会员与订单</RouterLink>
              <button type="button" class="dropdown-item" @click="handleLogout"><LogOut :size="16" /> 退出登录</button>
            </div>
          </details>
        </template>
        <template v-else>
          <RouterLink :to="{ path: '/login', query: { redirect: route.fullPath } }" class="header-link">登录</RouterLink>
          <RouterLink to="/register" class="btn btn-primary btn-sm">加入读者</RouterLink>
        </template>

        <button class="icon-button mobile-toggle" type="button" aria-label="打开菜单" @click="mobileOpen = !mobileOpen">
          <X v-if="mobileOpen" :size="20" />
          <Menu v-else :size="20" />
        </button>
      </div>
    </div>

    <Transition name="mobile-nav">
      <div v-if="mobileOpen" class="mobile-panel">
        <div class="container">
          <RouterLink v-for="link in links" :key="link.to" :to="link.to" class="mobile-link">
            {{ link.label }}
          </RouterLink>
          <div class="mobile-auth">
            <template v-if="auth.token">
              <RouterLink to="/account" class="btn btn-outline">个人中心</RouterLink>
              <button class="btn btn-ghost" type="button" @click="handleLogout">退出登录</button>
            </template>
            <template v-else>
              <RouterLink :to="{ path: '/login', query: { redirect: route.fullPath } }" class="btn btn-outline">登录</RouterLink>
              <RouterLink to="/register" class="btn btn-primary">注册</RouterLink>
            </template>
          </div>
        </div>
      </div>
    </Transition>
  </header>
</template>

<style scoped>
.site-header {
  position: sticky;
  top: 0;
  z-index: 40;
  background: rgba(255, 255, 255, 0.94);
  border-bottom: 1px solid #e8ebee;
  backdrop-filter: blur(16px);
}
.header-inner {
  min-height: 76px;
  display: flex;
  align-items: center;
  gap: 26px;
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: 11px;
  flex-shrink: 0;
}
.brand-mark {
  width: 38px;
  height: 38px;
  display: block;
  object-fit: cover;
  border-radius: 50%;
  background: var(--green);
  border: 1px solid rgba(255, 253, 248, 0.85);
  box-shadow: 0 5px 15px rgba(31, 43, 37, 0.16);
}
.brand-copy {
  display: flex;
  flex-direction: column;
  line-height: 1.1;
}
.brand-copy strong {
  font-family: var(--serif);
  font-size: 18px;
  letter-spacing: 0.04em;
}
.brand-copy small {
  margin-top: 5px;
  font-size: 8px;
  letter-spacing: 0.19em;
  color: var(--muted);
}
.main-nav {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-left: 6px;
}
.nav-link {
  padding: 8px 13px;
  border-radius: 6px;
  font-size: 14px;
  color: var(--ink-soft);
  transition: background 0.2s, color 0.2s;
  white-space: nowrap;
}
.nav-link:hover {
  background: rgba(31, 35, 41, 0.045);
  color: var(--green);
}
.nav-link.active {
  color: var(--green);
  background: transparent;
  font-weight: 700;
}
.header-actions {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 9px;
}
.icon-button {
  display: inline-grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: 1px solid transparent;
  background: transparent;
  color: var(--ink-soft);
  transition: background 0.2s, color 0.2s;
}
.icon-button:hover {
  background: rgba(30, 77, 69, 0.07);
  color: var(--green);
}
.header-link {
  padding: 7px 8px;
  font-size: 14px;
  color: var(--ink-soft);
}
.header-link:hover {
  color: var(--accent-dark);
}
.user-menu {
  position: relative;
}
.user-summary {
  display: flex;
  align-items: center;
  gap: 7px;
  list-style: none;
  cursor: pointer;
  padding: 4px 8px 4px 4px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: rgba(255, 255, 255, 0.5);
  font-size: 13px;
  user-select: none;
}
.user-summary::-webkit-details-marker {
  display: none;
}
.mini-avatar {
  width: 29px;
  height: 29px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}
.mini-avatar.placeholder {
  display: grid;
  place-items: center;
  background: var(--green);
  color: #f7f4ed;
  font-family: var(--serif);
  font-size: 14px;
}
.user-name {
  max-width: 90px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.user-dropdown {
  position: absolute;
  right: 0;
  top: calc(100% + 10px);
  width: 220px;
  padding: 8px;
  background: #fffdf8;
  border: 1px solid var(--line);
  border-radius: 16px;
  box-shadow: var(--shadow-lg);
}
.user-dropdown-head {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 9px 11px 11px;
  border-bottom: 1px solid var(--line);
  margin-bottom: 5px;
}
.user-dropdown-head strong {
  font-size: 14px;
}
.user-dropdown-head span {
  font-size: 11px;
  color: var(--muted);
  overflow-wrap: anywhere;
}
.dropdown-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 9px 10px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--ink-soft);
  font-size: 13px;
  text-align: left;
}
.dropdown-item:hover {
  background: rgba(30, 77, 69, 0.07);
  color: var(--green);
}
.mobile-toggle {
  display: none;
}
.mobile-panel {
  display: none;
  border-top: 1px solid var(--line);
  background: #fbf8f1;
  padding: 13px 0 20px;
}
.mobile-link {
  display: block;
  padding: 11px 4px;
  border-bottom: 1px solid rgba(30, 42, 36, 0.06);
  font-size: 15px;
}
.mobile-auth {
  display: flex;
  gap: 10px;
  margin-top: 16px;
}
.mobile-auth > * {
  flex: 1;
}
.mobile-nav-enter-active,
.mobile-nav-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}
.mobile-nav-enter-from,
.mobile-nav-leave-to {
  opacity: 0;
  transform: translateY(-7px);
}
@media (max-width: 1080px) {
  .main-nav {
    gap: 0;
  }
  .nav-link {
    padding: 8px 9px;
    font-size: 13px;
  }
}
@media (max-width: 900px) {
  .main-nav,
  .header-link,
  .header-actions > .btn {
    display: none;
  }
  .mobile-toggle {
    display: inline-grid;
  }
  .mobile-panel {
    display: block;
  }
  .header-inner {
    min-height: 66px;
  }
  .user-name {
    display: none;
  }
}
</style>
