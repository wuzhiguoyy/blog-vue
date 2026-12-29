<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowRight, CalendarDays, Check, Clock3, Crown, RefreshCw, Sparkles, X } from 'lucide-vue-next'
import { membershipApi } from '../api'
import { auth } from '../stores/auth'
import { formatDate, formatDateTime, isTrue, paymentLabel, statusLabel, toneForStatus } from '../utils/format'
import AppPagination from '../components/AppPagination.vue'

const route = useRoute()
const router = useRouter()

const plans = ref([])
const plansLoading = ref(true)
const plansError = ref('')

const orders = ref({ records: [], total: '0', page: '1', pageSize: '6', totalPages: '0' })
const ordersLoading = ref(false)
const ordersError = ref('')
const ordersPage = ref('1')
const orderFilter = ref('')

const modalOpen = ref(false)
const selectedPlan = ref(null)
const paymentMethod = ref('WECHAT')
const creatingOrder = ref(false)
const orderError = ref('')
const createdOrder = ref(null)

const detailOpen = ref(false)
const detailOrder = ref(null)
const detailLoading = ref(false)
const detailError = ref('')

const paymentMethods = [
  { value: 'WECHAT', label: '微信支付', hint: '支付渠道接入后使用' },
  { value: 'ALIPAY', label: '支付宝', hint: '支付渠道接入后使用' },
  { value: 'MANUAL', label: '人工确认', hint: '线下或人工处理' },
]
const orderTabs = [
  { value: '', label: '全部' },
  { value: 'PENDING', label: '待处理' },
  { value: 'PAID', label: '已支付' },
  { value: 'CANCELLED', label: '已取消' },
  { value: 'CLOSED', label: '已关闭' },
]
const selectedPlanPrice = computed(() => selectedPlan.value?.price || '0.00')

async function loadPlans() {
  plansLoading.value = true
  plansError.value = ''
  try {
    plans.value = (await membershipApi.plans()) || []
  } catch (err) {
    plansError.value = err.message
  } finally {
    plansLoading.value = false
  }
}

async function loadOrders(page = '1') {
  if (!auth.token) {
    orders.value = { records: [], total: '0', page: '1', pageSize: '6', totalPages: '0' }
    return
  }
  ordersLoading.value = true
  ordersError.value = ''
  try {
    ordersPage.value = String(page)
    orders.value = await membershipApi.orders({
      page: ordersPage.value,
      pageSize: '6',
      status: orderFilter.value || undefined,
    })
  } catch (err) {
    ordersError.value = err.message
  } finally {
    ordersLoading.value = false
  }
}

function openCheckout(plan) {
  if (!auth.token) {
    router.push({ path: '/login', query: { redirect: route.fullPath } })
    return
  }
  selectedPlan.value = plan
  paymentMethod.value = 'WECHAT'
  orderError.value = ''
  createdOrder.value = null
  modalOpen.value = true
}

function closeCheckout() {
  modalOpen.value = false
  if (createdOrder.value) loadOrders('1')
}

async function createOrder() {
  creatingOrder.value = true
  orderError.value = ''
  try {
    createdOrder.value = await membershipApi.createOrder({
      planId: selectedPlan.value.id,
      paymentMethod: paymentMethod.value,
    })
  } catch (err) {
    orderError.value = err.message
  } finally {
    creatingOrder.value = false
  }
}

async function cancelOrder(order) {
  if (!window.confirm(`确定取消订单 ${order.orderNo} 吗？`)) return
  ordersError.value = ''
  try {
    const updated = await membershipApi.cancelOrder(order.orderNo)
    replaceOrder(updated)
  } catch (err) {
    ordersError.value = err.message
  }
}

function replaceOrder(updated) {
  const next = []
  for (const item of orders.value.records) {
    next.push(item.orderNo === updated.orderNo ? updated : item)
  }
  orders.value = { ...orders.value, records: next }
  if (detailOrder.value?.orderNo === updated.orderNo) detailOrder.value = updated
}

async function openOrderDetail(orderNo) {
  detailOpen.value = true
  detailLoading.value = true
  detailError.value = ''
  detailOrder.value = null
  try {
    detailOrder.value = await membershipApi.order(orderNo)
  } catch (err) {
    detailError.value = err.message
  } finally {
    detailLoading.value = false
  }
}

function closeDetail() {
  detailOpen.value = false
  detailOrder.value = null
}

function selectOrderStatus(value) {
  orderFilter.value = value
  loadOrders('1')
}

function changeOrderPage(page) {
  loadOrders(String(page))
}

watch(
  () => auth.token,
  (token) => {
    if (token) {
      loadOrders('1')
    } else {
      orders.value = { records: [], total: '0', page: '1', pageSize: '6', totalPages: '0' }
      modalOpen.value = false
    }
  },
)

onMounted(() => {
  loadPlans()
  if (auth.token) loadOrders('1')
})
</script>

<template>
  <div class="container page membership-page">
    <header class="page-heading plans-heading">
      <span class="eyebrow">MEMBERSHIP</span>
      <h1 class="page-title">让阅读再走远一点</h1>
      <p class="page-lead">会员用来支持持续写作，也解锁完整的会员文章。没有自动续费，没有隐藏扣款，选择适合你的节奏就好。</p>
    </header>

    <div v-if="plansLoading" class="grid-3">
      <div v-for="item in 3" :key="item" class="skeleton" style="height: 480px"></div>
    </div>
    <div v-else-if="plansError" class="state surface">
      <span class="state-icon"><RefreshCw :size="21" /></span>
      <strong>会员方案加载失败</strong>
      <p>{{ plansError }}</p>
      <button class="btn btn-outline btn-sm" @click="loadPlans">重试</button>
    </div>
    <div v-else-if="!plans.length" class="state surface">
      <span class="state-icon"><Crown :size="22" /></span>
      <strong>会员方案正在准备中</strong>
      <p>稍后再来看看，或者先继续读几篇文章。</p>
    </div>
    <div v-else class="plans-grid">
      <article
        v-for="plan in plans"
        :key="plan.id"
        class="plan-card"
        :class="{ recommended: isTrue(plan.recommended) }"
      >
        <span v-if="plan.badge" class="plan-badge"><Sparkles :size="12" /> {{ plan.badge }}</span>
        <span v-if="isTrue(plan.recommended)" class="plan-mark"><Crown :size="22" /></span>
        <div class="plan-top">
          <h2>{{ plan.name }}</h2>
          <p>{{ plan.tagline }}</p>
        </div>
        <div class="plan-price">
          <span class="currency">¥</span><strong>{{ plan.price }}</strong>
          <del v-if="plan.originalPrice && plan.originalPrice !== plan.price">¥{{ plan.originalPrice }}</del>
        </div>
        <div class="plan-duration">
          <CalendarDays :size="14" />
          {{ plan.durationDays ? `${plan.durationDays} 天有效` : '永久有效' }}
        </div>
        <ul class="plan-benefits">
          <li v-for="(benefit, index) in plan.benefits" :key="index">
            <span><Check :size="13" /></span>{{ benefit }}
          </li>
        </ul>
        <button class="btn plan-cta" :class="isTrue(plan.recommended) ? 'btn-primary' : 'btn-outline'" @click="openCheckout(plan)">
          {{ auth.token ? '选择这个方案' : '登录后开通' }} <ArrowRight :size="15" />
        </button>
      </article>
    </div>

    <div class="membership-note">
      <strong>关于支付</strong>
      <p>当前版本尚未接入真实支付渠道。创建订单后订单会保持“待处理”，不会自动变成“已支付”；具体开通方式以人工确认为准。</p>
    </div>

    <section class="orders-section">
      <div class="section-heading">
        <div>
          <span class="eyebrow">MY ORDERS</span>
          <h2>我的会员订单</h2>
          <p>订单状态和金额以服务端记录为准。</p>
        </div>
        <button v-if="auth.token" class="btn btn-ghost btn-sm" type="button" :disabled="ordersLoading" @click="loadOrders(ordersPage)">
          <RefreshCw :size="14" :class="{ spinning: ordersLoading }" /> 刷新
        </button>
      </div>

      <div v-if="!auth.token" class="orders-login surface">
        <Crown :size="22" />
        <div>
          <strong>登录后查看你的订单</strong>
          <p>登录后可以创建会员订单、查询状态和取消待处理订单。</p>
        </div>
        <RouterLink :to="{ path: '/login', query: { redirect: route.fullPath } }" class="btn btn-primary btn-sm">登录</RouterLink>
      </div>

      <template v-else>
        <div class="order-tabs">
          <button
            v-for="item in orderTabs"
            :key="item.value"
            type="button"
            class="tab"
            :class="{ active: orderFilter === item.value }"
            @click="selectOrderStatus(item.value)"
          >
            {{ item.label }}
          </button>
        </div>
        <div v-if="ordersError" class="alert error orders-alert">{{ ordersError }}</div>
        <div v-if="ordersLoading" class="state surface"><span class="spinner"></span><span>正在加载订单…</span></div>
        <div v-else-if="!orders.records?.length" class="state surface">
          <span class="state-icon"><Clock3 :size="22" /></span>
          <strong>还没有订单</strong>
          <p>选择一个会员方案，创建你的第一笔订单。</p>
        </div>
        <div v-else class="orders-list">
          <article v-for="order in orders.records" :key="order.orderNo" class="order-row surface">
            <div class="order-main">
              <div class="order-title-line">
                <h3>{{ order.planName }}</h3>
                <span class="badge" :class="toneForStatus(order.status)">{{ statusLabel(order.status) }}</span>
              </div>
              <p class="order-no">订单号 {{ order.orderNo }}</p>
              <div class="order-facts">
                <span>¥{{ order.amount }}</span>
                <span>{{ paymentLabel(order.paymentMethod) }}</span>
                <span>创建于 {{ formatDateTime(order.createdAt) }}</span>
              </div>
            </div>
            <div class="order-actions">
              <button class="btn btn-outline btn-sm" @click="openOrderDetail(order.orderNo)">查看详情</button>
              <button v-if="order.status === 'PENDING'" class="btn btn-danger btn-sm" @click="cancelOrder(order)">取消订单</button>
            </div>
          </article>
          <AppPagination :page="orders.page" :total-pages="orders.totalPages" @change="changeOrderPage" />
        </div>
      </template>
    </section>

    <Teleport to="body">
      <Transition name="modal">
        <div v-if="modalOpen" class="modal-overlay" @click.self="closeCheckout">
          <div class="modal checkout-modal">
            <div class="modal-head">
              <div>
                <span class="eyebrow">{{ createdOrder ? 'ORDER CREATED' : 'CHECKOUT' }}</span>
                <h2>{{ createdOrder ? '订单已创建' : '确认会员方案' }}</h2>
              </div>
              <button class="icon-close" type="button" @click="closeCheckout"><X :size="19" /></button>
            </div>
            <div class="modal-body">
              <template v-if="!createdOrder">
                <div class="checkout-plan">
                  <div>
                    <strong>{{ selectedPlan?.name }}</strong>
                    <p>{{ selectedPlan?.tagline }}</p>
                  </div>
                  <span class="checkout-price">¥{{ selectedPlanPrice }}</span>
                </div>
                <div class="field payment-field">
                  <label>支付方式</label>
                  <div class="payment-options">
                    <label v-for="method in paymentMethods" :key="method.value" class="payment-option" :class="{ active: paymentMethod === method.value }">
                      <input v-model="paymentMethod" type="radio" :value="method.value" />
                      <span><strong>{{ method.label }}</strong><small>{{ method.hint }}</small></span>
                    </label>
                  </div>
                </div>
                <div v-if="orderError" class="alert error">{{ orderError }}</div>
                <div class="alert info checkout-info">
                  提交后会生成一笔 <strong>待处理</strong> 订单，不会自动扣款。支付渠道尚未接入，请等待后续人工确认。
                </div>
                <div class="modal-actions">
                  <button class="btn btn-ghost" type="button" @click="closeCheckout">先不创建</button>
                  <button class="btn btn-primary" type="button" :disabled="creatingOrder" @click="createOrder">
                    <span v-if="creatingOrder" class="spinner"></span>
                    {{ creatingOrder ? '创建中…' : '创建待处理订单' }}
                  </button>
                </div>
              </template>
              <template v-else>
                <div class="created-mark"><Check :size="25" /></div>
                <p class="created-lead">订单已经创建，当前状态为“待处理”。</p>
                <div class="created-details surface">
                  <div><span>订单号</span><strong>{{ createdOrder.orderNo }}</strong></div>
                  <div><span>方案</span><strong>{{ createdOrder.planName }}</strong></div>
                  <div><span>金额</span><strong>¥{{ createdOrder.amount }}</strong></div>
                  <div><span>支付方式</span><strong>{{ paymentLabel(createdOrder.paymentMethod) }}</strong></div>
                  <div><span>创建时间</span><strong>{{ formatDateTime(createdOrder.createdAt) }}</strong></div>
                </div>
                <div class="alert info">在线支付渠道还没有接入，这个订单不会自动变成已支付。你可以在“我的会员订单”中查看或取消它。</div>
                <div class="modal-actions">
                  <button class="btn btn-outline" type="button" @click="closeCheckout">查看我的订单</button>
                </div>
              </template>
            </div>
          </div>
        </div>
      </Transition>

      <Transition name="modal">
        <div v-if="detailOpen" class="modal-overlay" @click.self="closeDetail">
          <div class="modal">
            <div class="modal-head">
              <div>
                <span class="eyebrow">ORDER DETAIL</span>
                <h2>订单详情</h2>
              </div>
              <button class="icon-close" type="button" @click="closeDetail"><X :size="19" /></button>
            </div>
            <div class="modal-body">
              <div v-if="detailLoading" class="state"><span class="spinner"></span><span>正在查询订单…</span></div>
              <div v-else-if="detailError" class="alert error">{{ detailError }}</div>
              <template v-else-if="detailOrder">
                <div class="created-details surface">
                  <div><span>订单号</span><strong>{{ detailOrder.orderNo }}</strong></div>
                  <div><span>方案</span><strong>{{ detailOrder.planName }}</strong></div>
                  <div><span>金额</span><strong>¥{{ detailOrder.amount }}</strong></div>
                  <div><span>状态</span><strong><span class="badge" :class="toneForStatus(detailOrder.status)">{{ statusLabel(detailOrder.status) }}</span></strong></div>
                  <div><span>支付方式</span><strong>{{ paymentLabel(detailOrder.paymentMethod) }}</strong></div>
                  <div><span>创建时间</span><strong>{{ formatDateTime(detailOrder.createdAt) }}</strong></div>
                  <div><span>待处理截止</span><strong>{{ formatDateTime(detailOrder.expiresAt) || '—' }}</strong></div>
                  <div v-if="detailOrder.paidAt"><span>支付时间</span><strong>{{ formatDateTime(detailOrder.paidAt) }}</strong></div>
                </div>
                <div v-if="detailOrder.payUrl" class="alert info">支付地址：{{ detailOrder.payUrl }}</div>
                <div class="modal-actions">
                  <button v-if="detailOrder.status === 'PENDING'" class="btn btn-danger" type="button" @click="cancelOrder(detailOrder)">取消订单</button>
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
.plans-heading {
  max-width: 770px;
}
.plans-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
  align-items: stretch;
}
.plan-card {
  position: relative;
  display: flex;
  flex-direction: column;
  padding: 30px 26px 25px;
  border: 1px solid var(--line);
  border-radius: 20px;
  background: rgba(255, 253, 248, 0.68);
  overflow: hidden;
  transition: all 0.25s ease;
}
.plan-card:hover {
  transform: translateY(-4px);
  box-shadow: var(--shadow);
}
.plan-card.recommended {
  border-color: rgba(30, 77, 69, 0.35);
  background:
    radial-gradient(circle at 100% 0%, rgba(231, 186, 135, 0.16), transparent 14rem),
    rgba(255, 253, 248, 0.9);
  box-shadow: 0 18px 38px rgba(30, 77, 69, 0.1);
}
.plan-badge {
  position: absolute;
  left: 20px;
  top: 16px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 9px;
  border-radius: 999px;
  background: var(--accent);
  color: #fffaf2;
  font-size: 10px;
  font-weight: 650;
}
.plan-mark {
  position: absolute;
  right: 19px;
  top: 18px;
  color: rgba(197, 90, 56, 0.28);
}
.plan-top {
  min-height: 104px;
  padding-top: 25px;
}
.plan-top h2 {
  margin: 0 0 6px;
  font-family: var(--serif);
  font-size: 26px;
}
.plan-top p {
  margin: 0;
  color: var(--ink-soft);
  font-size: 12px;
  line-height: 1.8;
}
.plan-price {
  display: flex;
  align-items: baseline;
  gap: 4px;
  margin-top: 12px;
}
.plan-price .currency {
  font-family: Georgia, serif;
  color: var(--accent-dark);
  font-size: 20px;
}
.plan-price strong {
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 46px;
  font-weight: 500;
  line-height: 1;
  letter-spacing: -0.03em;
}
.plan-price del {
  margin-left: 8px;
  color: var(--muted);
  font-size: 12px;
}
.plan-duration {
  display: flex;
  align-items: center;
  gap: 5px;
  margin: 11px 0 18px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--line);
  color: var(--muted);
  font-size: 11px;
}
.plan-benefits {
  list-style: none;
  margin: 0 0 25px;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  flex: 1;
}
.plan-benefits li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  color: var(--ink-soft);
  font-size: 12px;
  line-height: 1.7;
}
.plan-benefits li > span {
  display: inline-grid;
  place-items: center;
  width: 19px;
  height: 19px;
  border-radius: 50%;
  background: rgba(30, 77, 69, 0.08);
  color: var(--green);
  flex-shrink: 0;
  margin-top: 1px;
}
.plan-card.recommended .plan-benefits li > span {
  background: rgba(30, 77, 69, 0.12);
}
.plan-cta {
  width: 100%;
  margin-top: auto;
}
.membership-note {
  display: flex;
  gap: 20px;
  margin-top: 22px;
  padding: 15px 19px;
  border-radius: 12px;
  background: rgba(255, 253, 248, 0.45);
  border: 1px dashed rgba(31, 43, 37, 0.15);
}
.membership-note strong {
  flex-shrink: 0;
  color: var(--ink-soft);
  font-size: 12px;
}
.membership-note p {
  margin: 0;
  color: var(--muted);
  font-size: 11px;
  line-height: 1.75;
}
.orders-section {
  margin-top: 60px;
}
.orders-login {
  display: flex;
  align-items: center;
  gap: 15px;
  padding: 19px 22px;
}
.orders-login > svg {
  color: var(--accent-dark);
  flex-shrink: 0;
}
.orders-login div {
  flex: 1;
}
.orders-login strong {
  font-family: var(--serif);
  font-size: 17px;
}
.orders-login p {
  margin: 3px 0 0;
  color: var(--muted);
  font-size: 11px;
}
.order-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: 15px;
}
.order-tabs .tab {
  border: 1px solid transparent;
}
.order-tabs .tab:not(.active):hover {
  border-color: var(--line);
  background: rgba(255, 253, 248, 0.55);
}
.orders-alert {
  margin-bottom: 12px;
}
.orders-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.order-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
  padding: 18px 21px;
}
.order-main {
  min-width: 0;
}
.order-title-line {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
}
.order-title-line h3 {
  margin: 0;
  font-family: var(--serif);
  font-size: 19px;
}
.order-no {
  margin: 4px 0 8px;
  color: var(--muted);
  font-family: 'SFMono-Regular', Consolas, monospace;
  font-size: 10px;
  overflow-wrap: anywhere;
}
.order-facts {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  color: var(--ink-soft);
  font-size: 11px;
}
.order-facts span:first-child {
  color: var(--accent-dark);
  font-family: Georgia, serif;
  font-size: 16px;
}
.order-actions {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-shrink: 0;
}
.order-actions .btn {
  min-height: 32px;
  padding: 5px 11px;
  font-size: 11px;
}
.spinning {
  animation: spin 0.8s linear infinite;
}
.checkout-modal {
  width: min(580px, 100%);
}
.checkout-plan {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
  padding: 15px 17px;
  margin-bottom: 17px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: rgba(239, 235, 225, 0.45);
}
.checkout-plan strong {
  font-family: var(--serif);
  font-size: 19px;
}
.checkout-plan p {
  margin: 2px 0 0;
  color: var(--muted);
  font-size: 11px;
}
.checkout-price {
  font-family: Georgia, serif;
  font-size: 26px;
  color: var(--accent-dark);
  white-space: nowrap;
}
.payment-field {
  margin-bottom: 15px;
}
.payment-options {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.payment-option {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 10px;
  border: 1px solid var(--line);
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.18s;
}
.payment-option.active {
  border-color: rgba(30, 77, 69, 0.5);
  background: rgba(30, 77, 69, 0.055);
}
.payment-option input {
  accent-color: var(--green);
  margin-top: 3px;
  flex-shrink: 0;
}
.payment-option span {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.payment-option strong {
  font-size: 12px;
}
.payment-option small {
  font-size: 9px;
  color: var(--muted);
  line-height: 1.5;
}
.checkout-info {
  margin-top: 12px;
}
.modal-actions {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 9px;
  margin-top: 20px;
}
.created-mark {
  width: 52px;
  height: 52px;
  display: grid;
  place-items: center;
  margin: 5px auto 10px;
  border-radius: 50%;
  background: var(--green);
  color: #f9f5eb;
}
.created-lead {
  text-align: center;
  color: var(--ink-soft);
  font-size: 13px;
  margin-bottom: 16px;
}
.created-details {
  margin-bottom: 15px;
  padding: 8px 17px;
  box-shadow: none;
}
.created-details > div {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 15px;
  padding: 9px 0;
  border-bottom: 1px solid rgba(31, 43, 37, 0.06);
  font-size: 12px;
}
.created-details > div:last-child {
  border-bottom: 0;
}
.created-details span {
  color: var(--muted);
  flex-shrink: 0;
}
.created-details strong {
  font-weight: 500;
  text-align: right;
  overflow-wrap: anywhere;
}
.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.18s ease;
}
.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}
@media (max-width: 950px) {
  .plans-grid {
    grid-template-columns: 1fr;
    max-width: 500px;
  }
  .plan-top {
    min-height: 0;
  }
}
@media (max-width: 700px) {
  .order-row {
    align-items: flex-start;
    flex-direction: column;
  }
  .payment-options {
    grid-template-columns: 1fr;
  }
  .membership-note {
    flex-direction: column;
    gap: 5px;
  }
  .order-actions {
    width: 100%;
  }
}
</style>
