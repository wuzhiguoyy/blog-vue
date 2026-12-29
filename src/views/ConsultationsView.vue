<script setup>
import { onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { CheckCircle2, Clock3, ImagePlus, MessageSquareText, RefreshCw, Send, Trash2, UserRound, X } from 'lucide-vue-next'
import { consultationApi, fileApi } from '../api'
import { auth } from '../stores/auth'
import { formatDateTime, statusLabel, toneForStatus } from '../utils/format'
import AuthedImage from '../components/AuthedImage.vue'
import AppPagination from '../components/AppPagination.vue'

const router = useRouter()

const content = ref('')
const uploadedImages = ref([])
const uploadingImages = ref(false)
const submitting = ref(false)
const formError = ref('')
const formMessage = ref('')
const fileInput = ref(null)

const list = ref({ records: [], total: '0', page: '1', pageSize: '5', totalPages: '0' })
const listLoading = ref(true)
const listError = ref('')
const statusFilter = ref('')

const detailOpen = ref(false)
const detailLoading = ref(false)
const detailError = ref('')
const detailItem = ref(null)

const statusTabs = [
  { value: '', label: '全部' },
  { value: 'PENDING', label: '待回复' },
  { value: 'REPLIED', label: '已回复' },
  { value: 'CLOSED', label: '已关闭' },
]

function consultStatus(status) {
  if (status === 'PENDING') return '待回复'
  if (status === 'REPLIED') return '已回复'
  if (status === 'CLOSED') return '已关闭'
  return statusLabel(status)
}

async function loadConsultations(page = '1') {
  if (!auth.token) return
  listLoading.value = true
  listError.value = ''
  try {
    list.value = await consultationApi.list({
      page: String(page),
      pageSize: '5',
      status: statusFilter.value || undefined,
    })
  } catch (err) {
    listError.value = err.message
  } finally {
    listLoading.value = false
  }
}

async function onFilesSelected(event) {
  const files = Array.from(event.target.files || [])
  event.target.value = ''
  if (!files.length) return
  formError.value = ''
  formMessage.value = ''
  if (uploadedImages.value.length + files.length > 9) {
    formError.value = '咨询图片最多上传 9 张'
    return
  }
  uploadingImages.value = true
  try {
    for (const file of files) {
      if (!['image/jpeg', 'image/png', 'image/gif'].includes(file.type)) {
        formError.value = `${file.name} 不是支持的图片格式`
        continue
      }
      if (file.size > 8 * 1024 * 1024) {
        formError.value = `${file.name} 超过 8MB`
        continue
      }
      try {
        const media = await fileApi.uploadImage(file, 'CONSULTATION')
        uploadedImages.value.push({ id: media.id, name: file.name })
      } catch (err) {
        formError.value = `${file.name} 上传失败：${err.message}`
      }
    }
  } finally {
    uploadingImages.value = false
  }
}

function removeUploadedImage(index) {
  uploadedImages.value.splice(index, 1)
}

async function submitConsultation() {
  formError.value = ''
  formMessage.value = ''
  const text = content.value.trim()
  if (!text) {
    formError.value = '请描述你想咨询的问题'
    return
  }
  if (text.length > 2000) {
    formError.value = '咨询内容不能超过 2000 个字符'
    return
  }
  submitting.value = true
  try {
    await consultationApi.create({
      content: text,
      imageFileIds: uploadedImages.value.map((item) => item.id),
    })
    content.value = ''
    uploadedImages.value = []
    formMessage.value = '咨询已提交，回复后会显示在这里'
    await loadConsultations('1')
  } catch (err) {
    formError.value = err.message
  } finally {
    submitting.value = false
  }
}

async function openDetail(id) {
  detailOpen.value = true
  detailLoading.value = true
  detailError.value = ''
  detailItem.value = null
  try {
    detailItem.value = await consultationApi.detail(id)
  } catch (err) {
    detailError.value = err.message
  } finally {
    detailLoading.value = false
  }
}

function closeDetail() {
  detailOpen.value = false
  detailItem.value = null
  detailError.value = ''
}

async function closeConsultation(item) {
  if (!window.confirm('关闭后这条咨询将不能再继续沟通，确定关闭吗？')) return
  listError.value = ''
  try {
    const updated = await consultationApi.close(item.id)
    const next = []
    for (const record of list.value.records) {
      next.push(record.id === updated.id ? updated : record)
    }
    list.value = { ...list.value, records: next }
    if (detailItem.value?.id === updated.id) detailItem.value = updated
  } catch (err) {
    listError.value = err.message
  }
}

function selectStatus(value) {
  statusFilter.value = value
  loadConsultations('1')
}

function changePage(page) {
  loadConsultations(String(page))
}

watch(
  () => auth.token,
  (token) => {
    if (token) loadConsultations('1')
  },
)

onMounted(() => {
  if (!auth.token) {
    router.push({ path: '/login', query: { redirect: '/consultations' } })
    return
  }
  loadConsultations('1')
})
</script>

<template>
  <div class="container page consultations-page">
    <header class="page-heading">
      <span class="eyebrow">ONE-TO-ONE</span>
      <h1 class="page-title">一对一咨询</h1>
      <p class="page-lead">遇到具体的问题？把它写下来，配上截图或图片，我会在看到后认真回复。</p>
    </header>

    <div class="consult-layout">
      <aside class="consult-aside">
        <div class="consult-form-card surface">
          <div class="form-card-head">
            <span class="eyebrow">ASK A QUESTION</span>
            <h2>发起一次咨询</h2>
            <p>描述越具体，越容易得到有用的回答。</p>
          </div>
          <div v-if="formError" class="alert error">{{ formError }}</div>
          <div v-if="formMessage" class="alert success">{{ formMessage }}</div>
          <form class="consult-form" @submit.prevent="submitConsultation">
            <div class="field">
              <label for="consult-content">问题描述</label>
              <textarea
                id="consult-content"
                v-model="content"
                class="textarea"
                rows="8"
                maxlength="2000"
                placeholder="可以说明背景、你尝试过什么，以及希望得到怎样的建议…"
              ></textarea>
              <span class="field-hint char-count">{{ content.length }} / 2000</span>
            </div>

            <div class="field">
              <label>图片 <span class="optional">可选，最多 9 张</span></label>
              <input ref="fileInput" type="file" hidden multiple accept="image/jpeg,image/png,image/gif" @change="onFilesSelected" />
              <button
                type="button"
                class="upload-zone"
                :disabled="uploadingImages || uploadedImages.length >= 9"
                @click="fileInput.click()"
              >
                <span class="upload-icon"><ImagePlus :size="20" /></span>
                <span>{{ uploadingImages ? '正在上传图片…' : '点击上传图片' }}</span>
                <small>JPG、PNG、GIF，单张最大 8MB</small>
              </button>
            </div>

            <div v-if="uploadedImages.length" class="uploaded-images">
              <div v-for="(image, index) in uploadedImages" :key="image.id" class="uploaded-image">
                <AuthedImage :file-id="image.id" :alt="image.name" />
                <button type="button" aria-label="移除图片" @click="removeUploadedImage(index)"><X :size="13" /></button>
              </div>
            </div>

            <button class="btn btn-primary submit-consult" type="submit" :disabled="submitting || uploadingImages">
              <span v-if="submitting" class="spinner"></span>
              <Send v-else :size="15" />
              {{ submitting ? '提交中…' : '提交咨询' }}
            </button>
            <p class="privacy-copy">只有你本人可以查看这条咨询及其图片。</p>
          </form>
        </div>
      </aside>

      <section class="consult-main">
        <div class="consult-list-head">
          <div>
            <span class="eyebrow">MY QUESTIONS</span>
            <h2>我的咨询</h2>
          </div>
          <button class="btn btn-ghost btn-sm" type="button" :disabled="listLoading" @click="loadConsultations(list.page)">
            <RefreshCw :size="14" :class="{ spinning: listLoading }" /> 刷新
          </button>
        </div>

        <div class="consult-tabs">
          <button
            v-for="tab in statusTabs"
            :key="tab.value"
            type="button"
            class="tab"
            :class="{ active: statusFilter === tab.value }"
            @click="selectStatus(tab.value)"
          >
            {{ tab.label }}
          </button>
        </div>

        <div v-if="listError" class="alert error list-alert">{{ listError }}</div>
        <div v-if="listLoading" class="state surface"><span class="spinner"></span><span>正在加载咨询记录…</span></div>
        <div v-else-if="!list.records?.length" class="state surface">
          <span class="state-icon"><MessageSquareText :size="22" /></span>
          <strong>还没有咨询记录</strong>
          <p>如果正有一个具体的问题，可以从左边写下第一条。</p>
        </div>
        <div v-else class="consult-list">
          <article v-for="item in list.records" :key="item.id" class="consult-card surface">
            <div class="consult-card-head">
              <span class="badge" :class="toneForStatus(item.status)">{{ consultStatus(item.status) }}</span>
              <time>{{ formatDateTime(item.createdAt) }}</time>
            </div>
            <p class="consult-content">{{ item.content }}</p>
            <div v-if="item.images?.length" class="consult-images">
              <div v-for="image in item.images" :key="image.id" class="consult-image">
                <AuthedImage :file-id="image.id" alt="咨询图片" />
              </div>
            </div>
            <div v-if="item.adminReply" class="reply-box">
              <div class="reply-head"><UserRound :size="15" /> <span>回复</span> <time>{{ formatDateTime(item.repliedAt) }}</time></div>
              <p>{{ item.adminReply }}</p>
            </div>
            <div class="consult-card-foot">
              <button class="btn btn-ghost btn-sm" type="button" @click="openDetail(item.id)">查看详情</button>
              <button v-if="item.status !== 'CLOSED'" class="btn btn-danger btn-sm" type="button" @click="closeConsultation(item)">关闭咨询</button>
              <span v-if="item.status === 'CLOSED'" class="closed-note"><CheckCircle2 :size="13" /> 已关闭</span>
            </div>
          </article>
          <AppPagination :page="list.page" :total-pages="list.totalPages" @change="changePage" />
        </div>
      </section>
    </div>

    <Teleport to="body">
      <Transition name="modal">
        <div v-if="detailOpen" class="modal-overlay" @click.self="closeDetail">
          <div class="modal consult-detail-modal">
            <div class="modal-head">
              <div>
                <span class="eyebrow">CONSULTATION DETAIL</span>
                <h2>咨询详情</h2>
              </div>
              <button class="icon-close" type="button" @click="closeDetail"><X :size="19" /></button>
            </div>
            <div class="modal-body">
              <div v-if="detailLoading" class="state"><span class="spinner"></span><span>正在加载咨询…</span></div>
              <div v-else-if="detailError" class="alert error">{{ detailError }}</div>
              <template v-else-if="detailItem">
                <div class="detail-top">
                  <span class="badge" :class="toneForStatus(detailItem.status)">{{ consultStatus(detailItem.status) }}</span>
                  <time>{{ formatDateTime(detailItem.createdAt) }}</time>
                </div>
                <p class="detail-content">{{ detailItem.content }}</p>
                <div v-if="detailItem.images?.length" class="detail-images">
                  <div v-for="image in detailItem.images" :key="image.id" class="detail-image">
                    <AuthedImage :file-id="image.id" alt="咨询图片" />
                  </div>
                </div>
                <div v-if="detailItem.adminReply" class="reply-box">
                  <div class="reply-head"><UserRound :size="15" /> <span>回复</span> <time>{{ formatDateTime(detailItem.repliedAt) }}</time></div>
                  <p>{{ detailItem.adminReply }}</p>
                </div>
                <div v-else class="waiting-reply"><Clock3 :size="15" /> 还没有回复，请耐心等待。</div>
                <div class="modal-actions">
                  <button v-if="detailItem.status !== 'CLOSED'" class="btn btn-danger" type="button" @click="closeConsultation(detailItem)">关闭咨询</button>
                  <button class="btn btn-outline" type="button" @click="closeDetail">关闭</button>
                </div>
              </template>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.consult-layout {
  display: grid;
  grid-template-columns: minmax(300px, 0.78fr) minmax(0, 1.22fr);
  gap: 23px;
  align-items: start;
}
.consult-aside {
  position: sticky;
  top: 95px;
}
.consult-form-card {
  padding: 25px 24px 22px;
}
.form-card-head h2 {
  margin: 0 0 6px;
  font-family: var(--serif);
  font-size: 25px;
}
.form-card-head p {
  margin: 0 0 20px;
  color: var(--muted);
  font-size: 12px;
}
.form-card-head .eyebrow {
  margin-bottom: 7px;
  font-size: 9px;
}
.consult-form {
  display: flex;
  flex-direction: column;
  gap: 15px;
}
.char-count {
  text-align: right;
}
.optional {
  margin-left: 4px;
  color: var(--muted);
  font-weight: 400;
  font-size: 10px;
}
.upload-zone {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 17px 10px;
  border: 1px dashed rgba(30, 77, 69, 0.3);
  border-radius: 11px;
  background: rgba(30, 77, 69, 0.025);
  color: var(--green);
  font-size: 12px;
  transition: all 0.18s;
}
.upload-zone:hover:not(:disabled) {
  border-color: var(--green);
  background: rgba(30, 77, 69, 0.06);
}
.upload-zone:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.upload-icon {
  display: inline-grid;
  place-items: center;
  width: 37px;
  height: 37px;
  border-radius: 50%;
  background: rgba(30, 77, 69, 0.08);
}
.upload-zone small {
  color: var(--muted);
  font-size: 10px;
}
.uploaded-images {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.uploaded-image {
  position: relative;
  width: 66px;
  height: 66px;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid var(--line);
}
.uploaded-image :deep(.authed-image) {
  width: 100%;
  height: 100%;
}
.uploaded-image button {
  position: absolute;
  top: 3px;
  right: 3px;
  width: 20px;
  height: 20px;
  display: grid;
  place-items: center;
  border: 0;
  border-radius: 50%;
  background: rgba(22, 31, 27, 0.72);
  color: #fff;
}
.submit-consult {
  width: 100%;
  min-height: 44px;
}
.privacy-copy {
  margin: -4px 0 0;
  text-align: center;
  color: var(--muted);
  font-size: 10px;
}
.consult-list-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 15px;
  margin-bottom: 15px;
}
.consult-list-head .eyebrow {
  margin-bottom: 5px;
  font-size: 9px;
}
.consult-list-head h2 {
  margin: 0;
  font-family: var(--serif);
  font-size: 26px;
}
.consult-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-bottom: 14px;
}
.consult-tabs .tab {
  border: 1px solid transparent;
}
.consult-tabs .tab:not(.active):hover {
  background: rgba(255, 253, 248, 0.55);
  border-color: var(--line);
}
.list-alert {
  margin-bottom: 12px;
}
.consult-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.consult-card {
  padding: 20px 22px 15px;
}
.consult-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.consult-card-head time,
.detail-top time {
  color: var(--muted);
  font-size: 10px;
}
.consult-content {
  margin: 13px 0 14px;
  color: var(--ink-soft);
  font-size: 14px;
  line-height: 1.85;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.consult-images,
.detail-images {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(95px, 1fr));
  gap: 8px;
  margin-bottom: 14px;
}
.consult-image,
.detail-image {
  aspect-ratio: 1 / 0.82;
  border-radius: 9px;
  overflow: hidden;
  border: 1px solid var(--line);
}
.consult-image :deep(.authed-image),
.detail-image :deep(.authed-image) {
  width: 100%;
  height: 100%;
}
.reply-box {
  margin: 4px 0 13px;
  padding: 13px 15px;
  border-left: 3px solid var(--accent);
  border-radius: 0 10px 10px 0;
  background: rgba(197, 90, 56, 0.05);
}
.reply-head {
  display: flex;
  align-items: center;
  gap: 5px;
  color: var(--accent-dark);
  font-size: 11px;
  font-weight: 650;
}
.reply-head time {
  margin-left: auto;
  color: var(--muted);
  font-weight: 400;
  font-size: 10px;
}
.reply-box p {
  margin: 8px 0 0;
  color: var(--ink-soft);
  font-size: 13px;
  line-height: 1.85;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.consult-card-foot {
  display: flex;
  align-items: center;
  gap: 6px;
  padding-top: 10px;
  border-top: 1px solid var(--line);
}
.consult-card-foot .btn {
  min-height: 30px;
  padding: 4px 10px;
  font-size: 11px;
}
.closed-note {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--muted);
  font-size: 11px;
}
.consult-detail-modal {
  width: min(660px, 100%);
}
.detail-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}
.detail-content {
  margin: 15px 0;
  color: var(--ink-soft);
  font-size: 15px;
  line-height: 1.9;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.waiting-reply {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 15px 0;
  padding: 11px 13px;
  border-radius: 9px;
  background: rgba(31, 43, 37, 0.04);
  color: var(--muted);
  font-size: 12px;
}
.spinning {
  animation: spin 0.8s linear infinite;
}
@media (max-width: 900px) {
  .consult-layout {
    grid-template-columns: 1fr;
  }
  .consult-aside {
    position: static;
  }
  .consult-form-card {
    max-width: 680px;
  }
}
@media (max-width: 600px) {
  .consult-card {
    padding: 17px 16px 12px;
  }
}
</style>
