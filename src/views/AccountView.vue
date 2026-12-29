<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Bookmark, CalendarDays, Check, Crown, KeyRound, PencilLine, RefreshCw, Save, ShieldCheck, Upload, UserRound, X } from 'lucide-vue-next'
import { authApi, bookmarkApi, fileApi } from '../api'
import { auth, clearSession, refreshMe } from '../stores/auth'
import { errorMessage, formatDate, isTrue } from '../utils/format'
import ArticleCard from '../components/ArticleCard.vue'
import AppPagination from '../components/AppPagination.vue'

const route = useRoute()
const router = useRouter()

const tab = ref(route.query.tab === 'bookmarks' ? 'bookmarks' : 'profile')
const loadingProfile = ref(true)
const profileError = ref('')
const profileMessage = ref('')
const nickname = ref('')
const savingNickname = ref(false)
const uploadingAvatar = ref(false)
const avatarInput = ref(null)
const avatarMessage = ref('')

const passwordForm = reactive({ oldPassword: '', newPassword: '', confirmPassword: '' })
const passwordSaving = ref(false)
const passwordError = ref('')

const bookmarks = ref({ records: [], total: '0', page: '1', pageSize: '6', totalPages: '0' })
const bookmarksLoading = ref(false)
const bookmarksError = ref('')
const bookmarksPage = ref('1')

const user = computed(() => auth.user)
const membershipActive = computed(() => isTrue(user.value?.membership?.active))

async function loadProfile() {
  loadingProfile.value = true
  profileError.value = ''
  try {
    await refreshMe(true)
    nickname.value = auth.user?.nickname || ''
  } catch (err) {
    profileError.value = err.message
  } finally {
    loadingProfile.value = false
  }
}

async function saveNickname() {
  profileMessage.value = ''
  profileError.value = ''
  const value = nickname.value.trim()
  if (!value) {
    profileError.value = '昵称不能为空'
    return
  }
  if (value.length > 30) {
    profileError.value = '昵称不能超过 30 个字符'
    return
  }
  savingNickname.value = true
  try {
    await authApi.updateProfile({ nickname: value })
    await refreshMe(true)
    nickname.value = auth.user?.nickname || value
    profileMessage.value = '昵称已更新'
  } catch (err) {
    profileError.value = err.message
  } finally {
    savingNickname.value = false
  }
}

async function onAvatarChange(event) {
  const file = event.target.files?.[0]
  if (!file) return
  avatarMessage.value = ''
  profileError.value = ''
  if (!['image/jpeg', 'image/png', 'image/gif'].includes(file.type)) {
    profileError.value = '头像仅支持 JPG、PNG、GIF 图片'
    event.target.value = ''
    return
  }
  if (file.size > 8 * 1024 * 1024) {
    profileError.value = '头像图片不能超过 8MB'
    event.target.value = ''
    return
  }
  uploadingAvatar.value = true
  try {
    const media = await fileApi.uploadImage(file, 'AVATAR')
    await authApi.updateProfile({ avatarFileId: media.id })
    await refreshMe(true)
    avatarMessage.value = '头像已更新'
  } catch (err) {
    profileError.value = err.message
  } finally {
    uploadingAvatar.value = false
    event.target.value = ''
  }
}

async function removeAvatar() {
  avatarMessage.value = ''
  profileError.value = ''
  uploadingAvatar.value = true
  try {
    await authApi.updateProfile({ avatarFileId: '' })
    await refreshMe(true)
    avatarMessage.value = '已恢复默认头像'
  } catch (err) {
    profileError.value = err.message
  } finally {
    uploadingAvatar.value = false
  }
}

async function changePassword() {
  passwordError.value = ''
  if (!passwordForm.oldPassword) {
    passwordError.value = '请输入原密码'
    return
  }
  if (passwordForm.newPassword.length < 8 || passwordForm.newPassword.length > 64) {
    passwordError.value = '新密码长度需为 8-64 位'
    return
  }
  if (passwordForm.newPassword !== passwordForm.confirmPassword) {
    passwordError.value = '两次输入的新密码不一致'
    return
  }
  passwordSaving.value = true
  try {
    await authApi.changePassword({
      oldPassword: passwordForm.oldPassword,
      newPassword: passwordForm.newPassword,
    })
    window.alert('密码已修改，请使用新密码重新登录。')
    clearSession()
    router.replace('/login')
  } catch (err) {
    passwordError.value = err.message
  } finally {
    passwordSaving.value = false
  }
}

async function loadBookmarks(page = bookmarksPage.value) {
  bookmarksLoading.value = true
  bookmarksError.value = ''
  try {
    bookmarksPage.value = String(page)
    bookmarks.value = await bookmarkApi.list({ page: bookmarksPage.value, pageSize: '6' })
  } catch (err) {
    bookmarksError.value = err.message
  } finally {
    bookmarksLoading.value = false
  }
}

function setTab(next) {
  tab.value = next
  router.replace({ path: '/account', query: next === 'bookmarks' ? { tab: 'bookmarks' } : {} })
}

function changeBookmarkPage(page) {
  loadBookmarks(String(page))
}

watch(
  () => route.query.tab,
  (value) => {
    tab.value = value === 'bookmarks' ? 'bookmarks' : 'profile'
  },
)

watch(tab, (value) => {
  if (value === 'bookmarks') loadBookmarks('1')
})

onMounted(async () => {
  await loadProfile()
  if (tab.value === 'bookmarks') loadBookmarks('1')
})
</script>

<template>
  <div class="container page account-page">
    <header class="page-heading">
      <span class="eyebrow">MY READING ROOM</span>
      <h1 class="page-title">个人中心</h1>
      <p class="page-lead">你的资料、收藏和会员状态，都安放在这里。</p>
    </header>

    <div v-if="loadingProfile" class="account-layout">
      <div class="skeleton" style="height: 370px"></div>
      <div class="skeleton" style="height: 520px"></div>
    </div>

    <div v-else-if="profileError && !user" class="state surface">
      <span class="state-icon"><RefreshCw :size="21" /></span>
      <strong>资料加载失败</strong>
      <p>{{ profileError }}</p>
      <button class="btn btn-outline btn-sm" @click="loadProfile">重试</button>
    </div>

    <div v-else class="account-layout">
      <aside class="account-side">
        <div class="profile-card surface">
          <div class="profile-avatar-wrap">
            <img v-if="user?.avatarUrl" :src="user.avatarUrl" alt="头像" class="profile-avatar" />
            <span v-else class="profile-avatar placeholder">{{ (user?.nickname || user?.username || '读').slice(0, 1) }}</span>
          </div>
          <h2>{{ user?.nickname || user?.username }}</h2>
          <p class="profile-username">@{{ user?.username }}</p>
          <span class="membership-pill" :class="{ inactive: !membershipActive }">
            <Crown :size="13" /> {{ membershipActive ? '有效会员' : '普通读者' }}
          </span>

          <div class="profile-facts">
            <div><span>邮箱</span><strong>{{ user?.email }}</strong></div>
            <div><span>加入时间</span><strong>{{ formatDate(user?.createdAt) }}</strong></div>
          </div>

          <div class="side-nav">
            <button type="button" :class="{ active: tab === 'profile' }" @click="setTab('profile')">
              <UserRound :size="17" /> 基本资料与密码
            </button>
            <button type="button" :class="{ active: tab === 'bookmarks' }" @click="setTab('bookmarks')">
              <Bookmark :size="17" /> 我的收藏
            </button>
          </div>
        </div>

        <div class="membership-mini surface">
          <div class="membership-mini-head">
            <span class="eyebrow">MEMBERSHIP</span>
            <Crown :size="19" />
          </div>
          <template v-if="membershipActive">
            <strong>{{ user.membership.planName || '有效会员' }}</strong>
            <p v-if="user.membership.expiresAt">有效期至 {{ formatDate(user.membership.expiresAt) }} · 剩余 {{ user.membership.daysRemaining }} 天</p>
            <p v-else>永久有效</p>
          </template>
          <template v-else>
            <strong>还没有开通会员</strong>
            <p>会员可以阅读完整的会员文章，也支持这方小小的写作空间。</p>
            <RouterLink to="/membership" class="text-link">查看会员方案 <Check :size="14" /></RouterLink>
          </template>
        </div>
      </aside>

      <section class="account-main">
        <template v-if="tab === 'profile'">
          <div v-if="profileError" class="alert error account-alert">{{ profileError }}</div>
          <div v-if="profileMessage" class="alert success account-alert">{{ profileMessage }}</div>

          <div class="account-card surface">
            <div class="account-card-head">
              <div>
                <span class="eyebrow">PROFILE</span>
                <h2>基本资料</h2>
              </div>
              <ShieldCheck :size="21" />
            </div>

            <div class="avatar-setting">
              <span class="avatar-setting-label">头像</span>
              <div class="avatar-setting-body">
                <img v-if="user?.avatarUrl" :src="user.avatarUrl" alt="当前头像" class="avatar-preview" />
                <span v-else class="avatar-preview placeholder">{{ (user?.nickname || '读').slice(0, 1) }}</span>
                <div class="avatar-actions">
                  <input ref="avatarInput" type="file" hidden accept="image/jpeg,image/png,image/gif" @change="onAvatarChange" />
                  <button class="btn btn-outline btn-sm" type="button" :disabled="uploadingAvatar" @click="avatarInput.click()">
                    <Upload :size="14" /> {{ uploadingAvatar ? '上传中…' : '更换头像' }}
                  </button>
                  <button v-if="user?.avatarUrl" class="btn btn-ghost btn-sm" type="button" :disabled="uploadingAvatar" @click="removeAvatar">
                    <X :size="14" /> 清除头像
                  </button>
                  <small>JPG、PNG、GIF，最大 8MB</small>
                </div>
              </div>
            </div>
            <div v-if="avatarMessage" class="alert success small-alert">{{ avatarMessage }}</div>

            <div class="field nickname-field">
              <label for="nickname">昵称</label>
              <div class="nickname-row">
                <input id="nickname" v-model="nickname" class="input" type="text" maxlength="30" placeholder="你的昵称" />
                <button class="btn btn-primary btn-sm" type="button" :disabled="savingNickname || nickname.trim() === (user?.nickname || '')" @click="saveNickname">
                  <Save :size="14" /> {{ savingNickname ? '保存中…' : '保存昵称' }}
                </button>
              </div>
              <span class="field-hint">最多 30 个字符。@{{ user?.username }} 是登录用户名，暂时不能修改。</span>
            </div>
          </div>

          <div class="account-card surface">
            <div class="account-card-head">
              <div>
                <span class="eyebrow">PASSWORD</span>
                <h2>修改密码</h2>
              </div>
              <KeyRound :size="21" />
            </div>
            <div v-if="passwordError" class="alert error account-alert">{{ passwordError }}</div>
            <form class="password-form" @submit.prevent="changePassword">
              <div class="field">
                <label for="old-password">原密码</label>
                <input id="old-password" v-model="passwordForm.oldPassword" class="input" type="password" autocomplete="current-password" placeholder="输入现在的密码" />
              </div>
              <div class="password-grid">
                <div class="field">
                  <label for="new-password">新密码</label>
                  <input id="new-password" v-model="passwordForm.newPassword" class="input" type="password" autocomplete="new-password" placeholder="8-64 位密码" />
                </div>
                <div class="field">
                  <label for="confirm-new-password">确认新密码</label>
                  <input id="confirm-new-password" v-model="passwordForm.confirmPassword" class="input" type="password" autocomplete="new-password" placeholder="再输入一次" />
                </div>
              </div>
              <div class="password-foot">
                <span>修改成功后，所有设备上的登录都会失效，需要重新登录。</span>
                <button class="btn btn-outline btn-sm" type="submit" :disabled="passwordSaving">
                  <KeyRound :size="14" /> {{ passwordSaving ? '提交中…' : '更新密码' }}
                </button>
              </div>
            </form>
          </div>
        </template>

        <template v-else>
          <div class="account-card surface bookmarks-card">
            <div class="account-card-head">
              <div>
                <span class="eyebrow">SAVED ARTICLES</span>
                <h2>我的收藏 <small>{{ bookmarks.total }}</small></h2>
              </div>
              <Bookmark :size="21" />
            </div>

            <div v-if="bookmarksLoading" class="grid-2 bookmarks-grid">
              <div v-for="item in 2" :key="item" class="skeleton" style="height: 355px"></div>
            </div>
            <div v-else-if="bookmarksError" class="alert error">{{ bookmarksError }}</div>
            <div v-else-if="!bookmarks.records?.length" class="state">
              <span class="state-icon"><Bookmark :size="21" /></span>
              <strong>书架还是空的</strong>
              <p>读到喜欢的文章时点一下“收藏”，它就会出现在这里。</p>
              <RouterLink to="/articles" class="btn btn-outline btn-sm">去读文章</RouterLink>
            </div>
            <template v-else>
              <div class="grid-2 bookmarks-grid">
                <ArticleCard v-for="article in bookmarks.records" :key="article.id" :article="article" compact />
              </div>
              <AppPagination :page="bookmarks.page" :total-pages="bookmarks.totalPages" @change="changeBookmarkPage" />
            </template>
          </div>
        </template>
      </section>
    </div>
  </div>
</template>

<style scoped>
.account-layout {
  display: grid;
  grid-template-columns: 290px minmax(0, 1fr);
  gap: 22px;
  align-items: start;
}
.account-side {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.profile-card {
  padding: 26px 22px 18px;
  text-align: center;
}
.profile-avatar-wrap {
  display: flex;
  justify-content: center;
  margin-bottom: 12px;
}
.profile-avatar {
  width: 86px;
  height: 86px;
  border-radius: 50%;
  object-fit: cover;
  border: 3px solid var(--card);
  box-shadow: 0 0 0 1px var(--line), 0 8px 19px rgba(31, 43, 37, 0.09);
}
.profile-avatar.placeholder {
  display: grid;
  place-items: center;
  background: linear-gradient(145deg, #2d6053, #1e4d45);
  color: #f8f2e2;
  font-family: var(--serif);
  font-size: 34px;
}
.profile-card h2 {
  margin: 0 0 3px;
  font-family: var(--serif);
  font-size: 23px;
}
.profile-username {
  color: var(--muted);
  font-size: 11px;
  margin-bottom: 11px;
}
.membership-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 11px;
  border-radius: 999px;
  background: var(--warm);
  color: #8d4b27;
  font-size: 11px;
  font-weight: 650;
}
.membership-pill.inactive {
  background: rgba(31, 43, 37, 0.06);
  color: var(--muted);
}
.profile-facts {
  display: flex;
  flex-direction: column;
  gap: 9px;
  margin: 23px 0 20px;
  padding: 16px 0;
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
  text-align: left;
}
.profile-facts div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.profile-facts span {
  font-size: 10px;
  color: var(--muted);
}
.profile-facts strong {
  font-size: 12px;
  font-weight: 500;
  color: var(--ink-soft);
  overflow-wrap: anywhere;
}
.side-nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
  text-align: left;
}
.side-nav button {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 10px 11px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--ink-soft);
  font-size: 12px;
  text-align: left;
}
.side-nav button:hover,
.side-nav button.active {
  color: var(--green);
  background: rgba(30, 77, 69, 0.07);
  font-weight: 650;
}
.membership-mini {
  padding: 20px 21px;
}
.membership-mini-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--accent-dark);
  margin-bottom: 6px;
}
.membership-mini-head .eyebrow {
  margin: 0;
  font-size: 9px;
}
.membership-mini strong {
  display: block;
  font-family: var(--serif);
  font-size: 18px;
  margin-bottom: 4px;
}
.membership-mini p {
  color: var(--muted);
  font-size: 11px;
  line-height: 1.75;
  margin-bottom: 5px;
}
.account-main {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}
.account-card {
  padding: 25px 27px;
}
.bookmarks-card {
  min-height: 470px;
}
.account-card-head {
  display: flex;
  justify-content: space-between;
  gap: 15px;
  margin-bottom: 22px;
  color: var(--green);
}
.account-card-head .eyebrow {
  margin-bottom: 5px;
  font-size: 9px;
}
.account-card-head h2 {
  margin: 0;
  font-family: var(--serif);
  font-size: 23px;
  color: var(--ink);
}
.account-card-head h2 small {
  color: var(--accent);
  font-family: Georgia, serif;
  font-size: 15px;
  font-weight: 400;
  margin-left: 4px;
}
.account-alert {
  margin-bottom: 12px;
}
.small-alert {
  margin-bottom: 14px;
}
.avatar-setting {
  display: flex;
  gap: 20px;
  padding-bottom: 21px;
  border-bottom: 1px solid var(--line);
}
.avatar-setting-label {
  width: 50px;
  flex-shrink: 0;
  padding-top: 9px;
  color: var(--ink-soft);
  font-size: 12px;
  font-weight: 650;
}
.avatar-setting-body {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}
.avatar-preview {
  width: 58px;
  height: 58px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}
.avatar-preview.placeholder {
  display: grid;
  place-items: center;
  background: var(--green);
  color: #f8f4ea;
  font-family: var(--serif);
  font-size: 23px;
}
.avatar-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
}
.avatar-actions small {
  width: 100%;
  color: var(--muted);
  font-size: 10px;
}
.nickname-field {
  padding-top: 19px;
}
.nickname-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.nickname-row .input {
  max-width: 350px;
}
.nickname-row .btn {
  min-height: 40px;
  border-radius: 11px;
  flex-shrink: 0;
}
.password-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.password-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 13px;
}
.password-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
  padding-top: 4px;
}
.password-foot span {
  color: var(--muted);
  font-size: 11px;
  line-height: 1.7;
}
.bookmarks-grid {
  gap: 16px;
}
@media (max-width: 880px) {
  .account-layout {
    grid-template-columns: 1fr;
  }
  .account-side {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }
}
@media (max-width: 600px) {
  .account-side {
    grid-template-columns: 1fr;
  }
  .account-card {
    padding: 20px 17px;
  }
  .avatar-setting {
    flex-direction: column;
    gap: 8px;
  }
  .avatar-setting-label {
    padding-top: 0;
  }
  .nickname-row {
    align-items: flex-start;
    flex-direction: column;
  }
  .nickname-row .input {
    max-width: none;
  }
  .password-grid {
    grid-template-columns: 1fr;
  }
  .password-foot {
    align-items: flex-start;
    flex-direction: column;
  }
}
</style>
