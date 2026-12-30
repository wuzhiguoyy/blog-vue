<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ChevronRight, RefreshCw, ShieldCheck } from 'lucide-vue-next'
import {
  hideSecurityChallenge,
  requestSecurityChallenge,
  securityChallenge,
  verifySecurityChallenge,
} from '../api/http'

const trackRef = ref(null)
const handleRef = ref(null)
const position = ref(0)
const travelPx = ref(220)
const dragging = ref(false)
const submitting = ref(false)
const localError = ref('')
let startX = 0
let startPosition = 0
let startTime = 0
let moved = false
let trail = []
let reloadTimer = 0

function measureTrack() {
  if (!trackRef.value || !handleRef.value) return
  travelPx.value = Math.max(120, trackRef.value.clientWidth - handleRef.value.clientWidth)
}

function stopListeners() {
  window.removeEventListener('pointermove', onPointerMove)
  window.removeEventListener('pointerup', onPointerUp)
  window.removeEventListener('pointercancel', onPointerCancel)
}

function resetProgress() {
  stopListeners()
  dragging.value = false
  position.value = 0
  moved = false
  trail = []
  localError.value = ''
}

function startDrag(event) {
  if (submitting.value || securityChallenge.passed || !securityChallenge.challenge) return
  if (event.button !== undefined && event.button !== 0 && event.pointerType === 'mouse') return
  event.preventDefault()
  measureTrack()
  dragging.value = true
  startX = event.clientX
  startPosition = position.value
  startTime = performance.now()
  moved = false
  trail = [{ x: Math.round(startPosition), t: 0 }]
  localError.value = ''
  window.addEventListener('pointermove', onPointerMove, { passive: false })
  window.addEventListener('pointerup', onPointerUp)
  window.addEventListener('pointercancel', onPointerCancel)
  handleRef.value?.focus?.()
}

function onPointerMove(event) {
  if (!dragging.value) return
  event.preventDefault()
  const delta = ((event.clientX - startX) / travelPx.value) * 100
  position.value = Math.round(Math.min(100, Math.max(0, startPosition + delta)) * 10) / 10
  moved = true
  const elapsed = Math.round(performance.now() - startTime)
  const previous = trail[trail.length - 1]
  if (!previous || elapsed - previous.t >= 8 || Math.round(position.value) !== previous.x) {
    trail.push({ x: Math.round(position.value), t: elapsed })
    if (trail.length > 239) trail.shift()
  }
}

function onPointerCancel() {
  stopListeners()
  dragging.value = false
  localError.value = '拖动已中断，请重试'
}

function onPointerUp() {
  if (!dragging.value) return
  stopListeners()
  dragging.value = false
  const elapsed = Math.max(0, Math.round(performance.now() - startTime))
  if (!moved || position.value < 3) {
    localError.value = '请按住滑块向右拖动，把拼图块对齐缺口'
    position.value = 0
    return
  }
  const finalX = Math.round(position.value)
  const previous = trail[trail.length - 1]
  if (!previous || previous.t !== elapsed || previous.x !== finalX) trail.push({ x: finalX, t: elapsed })
  submitAnswer(finalX, elapsed)
}

async function submitAnswer(positionValue, duration) {
  if (submitting.value || !securityChallenge.challenge) return
  submitting.value = true
  const activeChallenge = securityChallenge.challenge.challengeId
  try {
    await verifySecurityChallenge({
      challengeId: activeChallenge,
      position: positionValue,
      durationMs: duration,
      trail: trail.slice(0, 240),
    })
    reloadTimer = window.setTimeout(() => window.location.reload(), 550)
  } catch (error) {
    localError.value = error.message || '验证未通过，请重新拖动'
    position.value = 0
    moved = false
    trail = []
    try {
      await requestSecurityChallenge(true)
      await nextTick()
      measureTrack()
    } catch {
      localError.value = error.message || '验证未通过，请稍后重试'
    }
  } finally {
    submitting.value = false
  }
}

function renewChallenge() {
  resetProgress()
  requestSecurityChallenge(true).catch(() => {})
}

function closeDialog() {
  if (submitting.value || securityChallenge.passed) return
  hideSecurityChallenge()
}

watch(
  () => securityChallenge.challenge?.challengeId,
  async () => {
    resetProgress()
    await nextTick()
    measureTrack()
  },
)

watch(
  () => securityChallenge.visible,
  async (visible) => {
    if (visible) {
      await nextTick()
      measureTrack()
    }
  },
)

onMounted(() => {
  window.addEventListener('resize', measureTrack)
})

onBeforeUnmount(() => {
  stopListeners()
  window.removeEventListener('resize', measureTrack)
  window.clearTimeout(reloadTimer)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="captcha-fade">
      <div v-if="securityChallenge.visible" class="captcha-overlay" @click.self="closeDialog">
        <section class="captcha-card" role="dialog" aria-modal="true" aria-labelledby="captcha-title">
          <button v-if="!securityChallenge.passed" type="button" class="captcha-close" aria-label="关闭安全验证" :disabled="submitting" @click="closeDialog">×</button>
          <div class="captcha-symbol"><ShieldCheck :size="25" /></div>
          <template v-if="securityChallenge.passed">
            <h2 id="captcha-title">验证通过</h2>
            <p class="captcha-subtitle">已确认当前浏览器，稍后自动继续。</p>
            <div class="captcha-success"><ShieldCheck :size="26" /> <span>安全通行证已保存</span></div>
          </template>
          <template v-else-if="securityChallenge.loading || !securityChallenge.challenge">
            <h2 id="captcha-title">正在准备验证</h2>
            <p class="captcha-subtitle">请稍候，正在生成一次性滑块题目。</p>
            <div class="captcha-loading"><RefreshCw :size="18" class="spin" /><span>正在加载…</span></div>
            <p v-if="securityChallenge.error" class="captcha-error">{{ securityChallenge.error }}</p>
            <button v-if="securityChallenge.error" type="button" class="captcha-retry" @click="requestSecurityChallenge(true)">重新加载</button>
          </template>
          <template v-else>
            <h2 id="captcha-title">安全验证</h2>
            <p class="captcha-subtitle">检测到异常访问环境，请拖动滑块，把拼图块对齐到右侧缺口。</p>
            <div class="captcha-scene" aria-hidden="true">
              <span class="scene-code">HUMAN CHECK</span>
              <span class="scene-title">拖到缺口，证明你在操作</span>
              <div class="puzzle-rail" :style="{ width: travelPx + 'px' }">
                <div class="puzzle-gap" :style="{ left: securityChallenge.challenge.target + '%' }"></div>
                <div class="puzzle-piece" :class="{ dragging }" :style="{ left: position + '%' }"><span></span></div>
              </div>
            </div>
            <div ref="trackRef" class="captcha-track" :class="{ dragging, submitting }">
              <div class="track-fill" :style="{ width: position + '%' }"></div>
              <span class="track-hint">按住滑块向右拖动</span>
              <button
                ref="handleRef"
                type="button"
                class="slider-handle"
                :style="{ left: (position / 100) * travelPx + 'px' }"
                :aria-label="`向右拖动到 ${securityChallenge.challenge.target}% 位置完成验证`"
                :aria-valuenow="Math.round(position)"
                aria-valuemin="0"
                aria-valuemax="100"
                role="slider"
                :disabled="submitting"
                @pointerdown="startDrag"
                @keydown.right.prevent="position = Math.min(100, position + 5)"
                @keydown.left.prevent="position = Math.max(0, position - 5)"
                @keydown.enter.prevent="submitAnswer(Math.round(position), 420)"
              ><ChevronRight :size="23" /></button>
            </div>
            <p v-if="localError" class="captcha-error" role="alert">{{ localError }}</p>
            <div class="captcha-foot">
              <span>验证题目 3 分钟内有效，通过后 12 小时内不再重复验证</span>
              <button type="button" :disabled="submitting" @click="renewChallenge">换一题</button>
            </div>
          </template>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.captcha-overlay { position: fixed; inset: 0; z-index: 200; display: grid; place-items: center; padding: 20px; background: rgba(10, 29, 25, 0.66); backdrop-filter: blur(5px); }
.captcha-card { position: relative; width: min(420px, 100%); padding: 29px 26px 22px; border: 1px solid rgba(255, 252, 242, 0.8); border-radius: 22px; background: #fffdf7; color: #244236; box-shadow: 0 28px 80px rgba(5, 24, 18, 0.36); }
.captcha-close { position: absolute; top: 11px; right: 12px; display: grid; place-items: center; width: 31px; height: 31px; border: 0; border-radius: 50%; background: #eef2eb; color: #6f8278; font-size: 23px; line-height: 1; cursor: pointer; }
.captcha-symbol { display: grid; place-items: center; width: 48px; height: 48px; margin-bottom: 14px; border-radius: 14px; background: #e7f2eb; color: var(--green); }
.captcha-card h2 { margin: 0 0 6px; color: #203d31; font-family: var(--serif); font-size: 29px; line-height: 1.3; }
.captcha-subtitle { margin: 0 0 18px; color: #6d8578; font-size: 12.5px; line-height: 1.8; }
.captcha-scene { position: relative; height: 148px; overflow: hidden; margin-bottom: 13px; border-radius: 16px; background: radial-gradient(circle at 15% 20%, rgba(242, 185, 120, 0.48), transparent 31%), linear-gradient(130deg, #1a5041, #24705e 55%, #3a8d73); color: #f8f4e7; }
.captcha-scene::before, .captcha-scene::after { content: ''; position: absolute; border: 1px solid rgba(255, 249, 235, 0.18); border-radius: 50%; pointer-events: none; }
.captcha-scene::before { width: 190px; height: 190px; right: -52px; top: -85px; box-shadow: 0 0 0 25px rgba(255, 255, 255, 0.035), 0 0 0 52px rgba(255, 255, 255, 0.022); }
.captcha-scene::after { width: 110px; height: 110px; left: -47px; bottom: -72px; }
.scene-code { position: absolute; top: 18px; left: 17px; color: #efbf96; font-size: 8.5px; font-weight: 750; letter-spacing: 0.17em; }
.scene-title { position: absolute; top: 34px; left: 17px; font-family: var(--serif); font-size: 17px; font-weight: 650; }
.puzzle-rail { position: absolute; left: 0; bottom: 28px; height: 46px; }
.puzzle-gap, .puzzle-piece { position: absolute; top: 0; width: 45px; height: 45px; transform: translateX(-50%); border-radius: 11px; }
.puzzle-gap { border: 2px dashed rgba(255, 245, 221, 0.76); background: rgba(8, 36, 28, 0.23); box-shadow: inset 0 0 12px rgba(0, 0, 0, 0.17); }
.puzzle-piece { padding: 3px; background: linear-gradient(145deg, #ffd9a8, #e89451); box-shadow: 0 5px 14px rgba(3, 23, 17, 0.29); transition: box-shadow 0.15s ease; }
.puzzle-piece.dragging { box-shadow: 0 7px 20px rgba(3, 23, 17, 0.45); }
.puzzle-piece span { display: block; width: 100%; height: 100%; border-radius: 7px; background: repeating-linear-gradient(-45deg, rgba(255, 249, 231, 0.34) 0 3px, transparent 3px 7px); }
.captcha-track { position: relative; height: 48px; overflow: hidden; border: 1px solid #d8e4da; border-radius: 999px; background: #edf3ed; user-select: none; touch-action: none; }
.track-fill { position: absolute; inset: 0 auto 0 0; border-radius: inherit; background: linear-gradient(90deg, #cde5d6, #e4f0e2); }
.track-hint { position: absolute; left: 57px; right: 10px; top: 50%; transform: translateY(-50%); color: #80978a; font-size: 11px; text-align: center; pointer-events: none; }
.slider-handle { position: absolute; top: 1px; left: 0; display: grid; place-items: center; width: 46px; height: 44px; padding: 0; border: 0; border-radius: 50%; background: var(--green); color: #fffdf5; box-shadow: 0 4px 10px rgba(24, 67, 52, 0.27); cursor: grab; touch-action: none; }
.slider-handle:active, .captcha-track.dragging .slider-handle { cursor: grabbing; }
.slider-handle:focus-visible { outline: 3px solid rgba(224, 157, 95, 0.58); outline-offset: 2px; }
.slider-handle:disabled { cursor: wait; opacity: 0.75; }
.captcha-error { margin: 11px 0 0; color: #b34c31; font-size: 11.5px; line-height: 1.6; }
.captcha-foot { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; margin-top: 13px; color: #91a298; font-size: 10px; line-height: 1.7; }
.captcha-foot button { flex: 0 0 auto; padding: 0; border: 0; background: transparent; color: var(--green); font-size: 10.5px; cursor: pointer; }
.captcha-foot button:disabled { opacity: 0.5; cursor: wait; }
.captcha-loading, .captcha-success { display: flex; align-items: center; justify-content: center; gap: 10px; min-height: 140px; border: 1px solid #dde9df; border-radius: 15px; background: #f1f7f1; color: #3f6756; font-size: 13px; }
.captcha-success { color: var(--green); font-weight: 650; }
.captcha-retry { padding: 7px 15px; border: 1px solid var(--green); border-radius: 999px; background: transparent; color: var(--green); cursor: pointer; }
.captcha-fade-enter-active, .captcha-fade-leave-active { transition: opacity 0.18s ease; }
.captcha-fade-enter-from, .captcha-fade-leave-to { opacity: 0; }
@media (max-width: 460px) {
  .captcha-card { padding: 25px 17px 19px; border-radius: 18px; }
  .captcha-card h2 { font-size: 25px; }
  .captcha-scene { height: 132px; }
  .captcha-foot { flex-direction: column; gap: 4px; }
}
</style>
