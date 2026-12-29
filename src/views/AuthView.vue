<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowRight, BookOpen, Eye, EyeOff, Feather, LockKeyhole, Mail, ShieldCheck, UserRound } from 'lucide-vue-next'
import { authApi } from '../api'
import { setSession } from '../stores/auth'

const props = defineProps({
  mode: { type: String, default: 'login' },
})

const route = useRoute()
const router = useRouter()

const isLogin = computed(() => props.mode === 'login')
const submitting = ref(false)
const error = ref('')
const showPassword = ref(false)
const form = reactive({
  account: '',
  password: '',
  remember: false,
  username: '',
  email: '',
  nickname: '',
  confirmPassword: '',
})

function safeRedirect() {
  const target = typeof route.query.redirect === 'string' ? route.query.redirect : '/'
  if (target.startsWith('/') && !target.startsWith('//')) return target
  return '/'
}

function validate() {
  if (isLogin.value) {
    if (!form.account.trim()) return '请输入用户名或邮箱'
    if (!form.password) return '请输入密码'
    return ''
  }
  const username = form.username.trim()
  if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) return '用户名需为 3-20 位字母、数字或下划线'
  if (!form.email.trim() || !form.email.includes('@')) return '请输入正确的邮箱'
  if (form.password.length < 8 || form.password.length > 64) return '密码长度需为 8-64 位'
  if (form.password !== form.confirmPassword) return '两次输入的密码不一致'
  if (form.nickname.trim().length > 30) return '昵称不能超过 30 个字符'
  return ''
}

async function submit() {
  error.value = validate()
  if (error.value) return
  submitting.value = true
  try {
    let result
    if (isLogin.value) {
      result = await authApi.login({
        account: form.account.trim(),
        password: form.password,
        rememberMe: form.remember ? 'true' : 'false',
      })
    } else {
      result = await authApi.register({
        username: form.username.trim(),
        email: form.email.trim(),
        password: form.password,
        nickname: form.nickname.trim() || undefined,
      })
    }
    setSession(result)
    router.replace(safeRedirect())
  } catch (err) {
    error.value = err.message
  } finally {
    submitting.value = false
  }
}

watch(
  () => props.mode,
  () => {
    error.value = ''
    form.password = ''
    form.confirmPassword = ''
  },
)
</script>

<template>
  <div class="container auth-page">
    <section class="auth-panel surface">
      <div class="auth-head">
        <span class="eyebrow">{{ isLogin ? 'WELCOME BACK' : 'JOIN THE READERS' }}</span>
        <h1>{{ isLogin ? '欢迎回来，继续读。' : '建一个自己的书架。' }}</h1>
        <p>{{ isLogin ? '登录后可以收藏文章、参与评论，也能查看你的会员与咨询。' : '注册成为读者，收藏喜欢的文章，和作者聊聊你的问题。' }}</p>
      </div>

      <div class="auth-tabs">
        <RouterLink :to="{ path: '/login', query: route.query }" class="auth-tab" :class="{ active: isLogin }">登录</RouterLink>
        <RouterLink :to="{ path: '/register', query: route.query }" class="auth-tab" :class="{ active: !isLogin }">注册</RouterLink>
      </div>

      <form class="auth-form" @submit.prevent="submit">
        <div v-if="error" class="alert error">{{ error }}</div>

        <template v-if="isLogin">
          <div class="field">
            <label for="account">用户名或邮箱</label>
            <div class="with-icon">
              <UserRound :size="17" />
              <input id="account" v-model="form.account" class="input" type="text" autocomplete="username" placeholder="输入用户名或邮箱" maxlength="190" />
            </div>
          </div>
        </template>
        <template v-else>
          <div class="field">
            <label for="username">用户名</label>
            <div class="with-icon">
              <UserRound :size="17" />
              <input id="username" v-model="form.username" class="input" type="text" autocomplete="username" placeholder="3-20 位字母、数字或下划线" maxlength="20" />
            </div>
            <span class="field-hint">登录时可以用用户名或邮箱。</span>
          </div>
          <div class="field">
            <label for="email">邮箱</label>
            <div class="with-icon">
              <Mail :size="17" />
              <input id="email" v-model="form.email" class="input" type="email" autocomplete="email" placeholder="用来接收重要通知" maxlength="190" />
            </div>
          </div>
          <div class="field">
            <label for="nickname">昵称 <span class="optional">可选</span></label>
            <input id="nickname" v-model="form.nickname" class="input" type="text" placeholder="希望别人怎么称呼你" maxlength="30" />
          </div>
        </template>

        <div class="field">
          <label for="password">密码</label>
          <div class="with-icon has-action">
            <LockKeyhole :size="17" />
            <input
              id="password"
              v-model="form.password"
              class="input"
              :type="showPassword ? 'text' : 'password'"
              :autocomplete="isLogin ? 'current-password' : 'new-password'"
              :placeholder="isLogin ? '输入登录密码' : '8-64 位密码'"
              :maxlength="isLogin ? 64 : 64"
            />
            <button class="eye-btn" type="button" :aria-label="showPassword ? '隐藏密码' : '显示密码'" @click="showPassword = !showPassword">
              <EyeOff v-if="showPassword" :size="17" />
              <Eye v-else :size="17" />
            </button>
          </div>
        </div>

        <template v-if="isLogin">
          <label class="remember">
            <input v-model="form.remember" type="checkbox" />
            <span>记住我，7 天内保持登录</span>
          </label>
        </template>
        <template v-else>
          <div class="field">
            <label for="confirm-password">确认密码</label>
            <div class="with-icon">
              <ShieldCheck :size="17" />
              <input id="confirm-password" v-model="form.confirmPassword" class="input" type="password" autocomplete="new-password" placeholder="再输入一次密码" maxlength="64" />
            </div>
          </div>
          <p class="privacy-note">注册即表示你愿意遵守这里的讨论礼仪：真诚表达，也尊重不同意见。</p>
        </template>

        <button class="btn btn-primary auth-submit" type="submit" :disabled="submitting">
          <span v-if="submitting" class="spinner"></span>
          {{ submitting ? '请稍等…' : isLogin ? '登录并继续阅读' : '注册并开始阅读' }}
          <ArrowRight v-if="!submitting" :size="16" />
        </button>
      </form>

      <p class="auth-switch">
        {{ isLogin ? '还没有账号？' : '已经有账号了？' }}
        <RouterLink :to="{ path: isLogin ? '/register' : '/login', query: route.query }">
          {{ isLogin ? '创建读者账号' : '直接登录' }}
        </RouterLink>
      </p>
    </section>

    <aside class="auth-aside">
      <img class="auth-seal" src="/brand/avatar.png" alt="吴哥博客主理人" />
      <div class="auth-aside-copy">
        <span class="eyebrow">A PLACE FOR SLOW THINKING</span>
        <blockquote>“读得慢一点，想得久一点。”</blockquote>
        <p>这里没有必须立刻回答的问题。可以只是安静地读，也可以留下你的想法。</p>
        <div class="auth-points">
          <span><BookOpen :size="16" /> 收藏文章，随时回来</span>
          <span><Feather :size="16" /> 参与评论，和作者交流</span>
          <span><ShieldCheck :size="16" /> 你的密码只会以加密形式保存</span>
        </div>
      </div>
    </aside>
  </div>
</template>

<style scoped>
.auth-page {
  display: grid;
  grid-template-columns: minmax(0, 0.94fr) minmax(300px, 0.72fr);
  gap: 24px;
  align-items: stretch;
  padding-top: 52px;
}
.auth-panel {
  padding: clamp(24px, 4vw, 43px);
}
.auth-head h1 {
  margin: 0 0 12px;
  font-family: var(--serif);
  font-size: clamp(28px, 3.4vw, 40px);
  line-height: 1.3;
}
.auth-head p {
  margin: 0;
  color: var(--ink-soft);
  font-size: 13px;
  line-height: 1.85;
}
.auth-tabs {
  display: flex;
  gap: 5px;
  padding: 5px;
  margin: 25px 0 23px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: rgba(31, 43, 37, 0.025);
}
.auth-tab {
  flex: 1;
  padding: 8px;
  border-radius: 8px;
  text-align: center;
  font-size: 13px;
  color: var(--muted);
}
.auth-tab.active {
  background: var(--card);
  color: var(--green);
  font-weight: 700;
  box-shadow: 0 3px 10px rgba(31, 43, 37, 0.06);
}
.auth-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.with-icon {
  position: relative;
  display: flex;
  align-items: center;
}
.with-icon > svg {
  position: absolute;
  left: 13px;
  color: var(--muted);
  pointer-events: none;
  z-index: 1;
}
.with-icon .input {
  padding-left: 39px;
}
.with-icon.has-action .input {
  padding-right: 39px;
}
.eye-btn {
  position: absolute;
  right: 10px;
  border: 0;
  background: transparent;
  color: var(--muted);
  display: grid;
  place-items: center;
  padding: 4px;
}
.eye-btn:hover {
  color: var(--green);
}
.optional {
  margin-left: 4px;
  font-weight: 400;
  color: var(--muted);
  font-size: 10px;
}
.remember {
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--ink-soft);
  font-size: 12px;
  cursor: pointer;
}
.remember input {
  accent-color: var(--green);
  width: 14px;
  height: 14px;
}
.privacy-note {
  margin: -3px 0 0;
  font-size: 11px;
  color: var(--muted);
  line-height: 1.7;
}
.auth-submit {
  margin-top: 6px;
  min-height: 46px;
  font-size: 14px;
}
.auth-switch {
  margin: 19px 0 0;
  text-align: center;
  font-size: 12px;
  color: var(--muted);
}
.auth-switch a {
  color: var(--accent-dark);
  font-weight: 650;
  margin-left: 4px;
}
.auth-aside {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  min-height: 570px;
  padding: 32px;
  overflow: hidden;
  border-radius: 20px;
  background:
    linear-gradient(180deg, rgba(16, 43, 37, 0.04) 0%, rgba(16, 43, 37, 0.22) 34%, rgba(16, 43, 37, 0.87) 72%, rgba(16, 43, 37, 0.97) 100%),
    url('/brand/brand-auth.webp') center 22% / cover no-repeat,
    #1c3b35;
  color: #f7f0e1;
}
.auth-seal {
  position: absolute;
  top: 28px;
  left: 29px;
  display: block;
  object-fit: cover;
  width: 42px;
  height: 42px;
  border: 1px solid rgba(247, 240, 225, 0.6);
  border-radius: 50%;
  box-shadow: 0 5px 15px rgba(0, 0, 0, 0.22);
}
.auth-aside-glyph {
  position: absolute;
  right: -9px;
  top: 28px;
  font-family: var(--serif);
  font-size: 250px;
  line-height: 1;
  color: rgba(247, 240, 225, 0.065);
  pointer-events: none;
}
.auth-aside-copy {
  position: relative;
  z-index: 1;
}
.auth-aside-copy .eyebrow {
  color: #e6b68b;
  font-size: 9px;
}
.auth-aside-copy blockquote {
  margin: 11px 0 12px;
  font-family: var(--serif);
  font-size: clamp(25px, 2.4vw, 35px);
  line-height: 1.5;
}
.auth-aside-copy p {
  max-width: 330px;
  color: rgba(247, 240, 225, 0.73);
  line-height: 1.85;
  font-size: 12px;
}
.auth-points {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 26px;
  padding-top: 18px;
  border-top: 1px solid rgba(247, 240, 225, 0.15);
  font-size: 11px;
  color: rgba(247, 240, 225, 0.83);
}
.auth-points span {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
@media (max-width: 900px) {
  .auth-page {
    grid-template-columns: 1fr;
    max-width: 620px;
  }
  .auth-aside {
    min-height: 240px;
    order: -1;
    padding: 25px;
  }
  .auth-aside-glyph {
    font-size: 180px;
    top: 10px;
  }
  .auth-aside-copy blockquote {
    margin-top: 19px;
    font-size: 25px;
  }
  .auth-points {
    display: none;
  }
}
</style>
