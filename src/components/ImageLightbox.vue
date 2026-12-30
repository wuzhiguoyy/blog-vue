<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-vue-next'

const props = defineProps({
  open: { type: Boolean, default: false },
  src: { type: String, default: '' },
  alt: { type: String, default: '' },
  sourceWidth: { type: Number, default: 0 },
})
const emit = defineEmits(['update:open'])

const MAX_ZOOM = 6

const zoom = ref(1)
const fit = ref(1)
const offset = ref({ x: 0, y: 0 })
const dragging = ref(false)
const naturalWidth = ref(0)
const naturalHeight = ref(0)
const closeButton = ref(null)

let dragState = null
let movedDuringDrag = false
let suppressStageClick = false
let previousFocus = null

const zoomPercent = computed(() => Math.round(zoom.value * 100))

const imageStyle = computed(() => {
  if (!naturalWidth.value || !naturalHeight.value) return {}
  return {
    width: `${Math.max(1, Math.round(naturalWidth.value * fit.value * zoom.value))}px`,
    height: `${Math.max(1, Math.round(naturalHeight.value * fit.value * zoom.value))}px`,
    maxWidth: 'none',
    maxHeight: 'none',
    transform: `translate3d(${offset.value.x}px, ${offset.value.y}px, 0)`,
  }
})

function close() {
  emit('update:open', false)
}

function visibleArea() {
  const mobile = window.innerWidth <= 640
  return {
    width: Math.max(120, window.innerWidth - (mobile ? 24 : 56)),
    height: Math.max(120, window.innerHeight - 132),
  }
}

function clampViewerOffset() {
  if (zoom.value <= 1.001) {
    offset.value = { x: 0, y: 0 }
    return
  }
  const area = visibleArea()
  const maxX = Math.max(0, (naturalWidth.value * fit.value * zoom.value - area.width) / 2)
  const maxY = Math.max(0, (naturalHeight.value * fit.value * zoom.value - area.height) / 2)
  offset.value = {
    x: Math.max(-maxX, Math.min(maxX, offset.value.x)),
    y: Math.max(-maxY, Math.min(maxY, offset.value.y)),
  }
}

function recomputeFit() {
  if (!naturalWidth.value || !naturalHeight.value) {
    fit.value = 1
    return
  }
  const area = visibleArea()
  fit.value = Math.min(area.width / naturalWidth.value, area.height / naturalHeight.value, 2.4)
  clampViewerOffset()
}

function resetView() {
  zoom.value = 1
  offset.value = { x: 0, y: 0 }
  dragState = null
  dragging.value = false
}

function setZoom(nextZoom, pivotX = 0, pivotY = 0) {
  const next = Math.max(1, Math.min(MAX_ZOOM, nextZoom))
  const previous = zoom.value
  if (Math.abs(next - previous) < 0.001) return
  if (next <= 1.001) {
    zoom.value = 1
    offset.value = { x: 0, y: 0 }
    return
  }
  const ratio = next / previous
  // Keep the point under the cursor (or viewport center) anchored while zooming.
  offset.value = {
    x: pivotX - (pivotX - offset.value.x) * ratio,
    y: pivotY - (pivotY - offset.value.y) * ratio,
  }
  zoom.value = next
  clampViewerOffset()
}

function zoomBy(delta) {
  setZoom(zoom.value + delta)
}

function onWheel(event) {
  const factor = event.deltaY < 0 ? 1.14 : 1 / 1.14
  setZoom(
    zoom.value * factor,
    event.clientX - window.innerWidth / 2,
    event.clientY - window.innerHeight / 2,
  )
}

function onDoubleClick(event) {
  if (event.target !== event.currentTarget && event.target?.tagName !== 'IMG') return
  if (zoom.value > 1.01) resetView()
  else setZoom(2)
}

function onPointerDown(event) {
  if (event.pointerType === 'mouse' && event.button !== 0) return
  if (zoom.value <= 1.001) return
  dragState = {
    id: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    originX: offset.value.x,
    originY: offset.value.y,
  }
  movedDuringDrag = false
  dragging.value = true
  event.currentTarget.setPointerCapture?.(event.pointerId)
}

function onPointerMove(event) {
  if (!dragState || event.pointerId !== dragState.id) return
  const dx = event.clientX - dragState.startX
  const dy = event.clientY - dragState.startY
  if (Math.abs(dx) + Math.abs(dy) > 3) movedDuringDrag = true
  offset.value = { x: dragState.originX + dx, y: dragState.originY + dy }
  clampViewerOffset()
}

function finishDrag(event) {
  if (!dragState || event.pointerId !== dragState.id) return
  dragState = null
  dragging.value = false
  if (movedDuringDrag) {
    suppressStageClick = true
    setTimeout(() => {
      suppressStageClick = false
    }, 0)
  }
}

function onStageClick(event) {
  if (event.target !== event.currentTarget) return
  if (suppressStageClick) {
    suppressStageClick = false
    return
  }
  close()
}

function onImageLoad(event) {
  const image = event.currentTarget
  if (!image.naturalWidth || !image.naturalHeight) return
  naturalWidth.value = image.naturalWidth
  naturalHeight.value = image.naturalHeight
  resetView()
  recomputeFit()
  // Very tall infographics can fit the whole height only by becoming narrower
  // than their inline thumbnail. Open those at least 20% wider than in the
  // article, while ordinary screenshots keep the clean fit-to-screen view.
  if (props.sourceWidth > 0) {
    const fittedWidth = naturalWidth.value * fit.value
    zoom.value = Math.max(1, Math.min(MAX_ZOOM, (props.sourceWidth * 1.2) / fittedWidth))
    clampViewerOffset()
  }
}

function handleResize() {
  if (!props.open) return
  recomputeFit()
}

function handleKeydown(event) {
  if (!props.open) return
  if (event.key === 'Escape') {
    event.preventDefault()
    close()
  } else if (event.key === '+' || event.key === '=') {
    event.preventDefault()
    zoomBy(0.25)
  } else if (event.key === '-') {
    event.preventDefault()
    zoomBy(-0.25)
  } else if (event.key === '0') {
    event.preventDefault()
    resetView()
  }
}

watch(
  () => props.open,
  async (open) => {
    if (open) {
      previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
      naturalWidth.value = 0
      naturalHeight.value = 0
      fit.value = 1
      resetView()
      await nextTick()
      closeButton.value?.focus({ preventScroll: true })
    } else {
      dragState = null
      dragging.value = false
      const target = previousFocus
      previousFocus = null
      if (target?.isConnected) nextTick(() => target.focus({ preventScroll: true }))
    }
  },
)

onMounted(() => {
  window.addEventListener('resize', handleResize, { passive: true })
  window.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="image-lightbox">
      <div
        v-if="open && src"
        class="image-lightbox"
        role="dialog"
        aria-modal="true"
        aria-label="图片预览"
        @click.self="close"
      >
        <header class="image-lightbox-top" @click.stop>
          <div class="image-lightbox-title">
            <span>IMAGE PREVIEW</span>
            <p>{{ alt || '正文图片' }}</p>
          </div>
          <div class="image-lightbox-actions" aria-label="图片缩放控制">
            <button type="button" aria-label="缩小图片" title="缩小（-）" :disabled="zoom <= 1" @click="zoomBy(-0.25)">
              <ZoomOut :size="18" />
            </button>
            <span class="image-lightbox-percent" aria-live="polite">{{ zoomPercent }}%</span>
            <button type="button" aria-label="放大图片" title="放大（+）" :disabled="zoom >= MAX_ZOOM" @click="zoomBy(0.25)">
              <ZoomIn :size="18" />
            </button>
            <button type="button" aria-label="重置图片缩放" title="重置为适应屏幕（0）" @click="resetView">
              <RotateCcw :size="17" />
            </button>
            <button ref="closeButton" type="button" class="image-lightbox-close" aria-label="关闭图片预览" title="关闭（Esc）" @click="close">
              <X :size="20" />
            </button>
          </div>
        </header>

        <div
          class="image-lightbox-stage"
          :class="{ zoomed: zoom > 1.001, dragging }"
          @click="onStageClick"
          @wheel.prevent="onWheel"
          @dblclick="onDoubleClick"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="finishDrag"
          @pointercancel="finishDrag"
        >
          <img
            :key="src"
            :src="src"
            :alt="alt || '图片预览'"
            class="image-lightbox-image"
            :style="imageStyle"
            draggable="false"
            @load="onImageLoad"
            @dragstart.prevent
          />
        </div>

        <p class="image-lightbox-hint">
          <span class="hint-desktop">滚轮缩放 · 拖动查看 · 双击切换 · Esc 关闭</span>
          <span class="hint-touch">使用按钮缩放 · 放大后拖动查看</span>
        </p>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.image-lightbox {
  position: fixed;
  inset: 0;
  z-index: 6000;
  overflow: hidden;
  color: #f0f5ef;
  background:
    radial-gradient(circle at 50% 38%, rgba(39, 105, 87, 0.3), transparent 54%),
    rgba(5, 17, 14, 0.96);
  backdrop-filter: blur(16px);
  overscroll-behavior: contain;
}

.image-lightbox-top {
  position: absolute;
  inset: 0 0 auto;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 15px 23px 22px;
  background: linear-gradient(180deg, rgba(4, 15, 12, 0.93), transparent);
  pointer-events: auto;
}

.image-lightbox-title {
  min-width: 0;
}

.image-lightbox-title span {
  display: block;
  color: #e6b68b;
  font-size: 9px;
  font-weight: 750;
  letter-spacing: 0.19em;
}

.image-lightbox-title p {
  max-width: min(54vw, 630px);
  margin: 4px 0 0;
  overflow: hidden;
  color: rgba(239, 247, 241, 0.86);
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.5;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.image-lightbox-actions {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 4px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 15px;
  background: rgba(255, 255, 255, 0.08);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.16);
  backdrop-filter: blur(10px);
}

.image-lightbox-actions button {
  display: grid;
  place-items: center;
  width: 39px;
  height: 39px;
  padding: 0;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: #e3eee8;
  cursor: pointer;
  transition: background 0.17s ease, color 0.17s ease, opacity 0.17s ease;
}

.image-lightbox-actions button:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.14);
  color: #fff;
}

.image-lightbox-actions button:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.image-lightbox-actions button:focus-visible {
  outline: 2px solid #ffd1a8;
  outline-offset: 2px;
}

.image-lightbox-actions .image-lightbox-close {
  margin-left: 3px;
  background: rgba(244, 158, 103, 0.15);
  color: #ffd0a5;
}

.image-lightbox-actions .image-lightbox-close:hover {
  background: rgba(244, 158, 103, 0.27);
  color: #fff4e9;
}

.image-lightbox-percent {
  min-width: 48px;
  color: #eff7f1;
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  text-align: center;
}

.image-lightbox-stage {
  position: absolute;
  inset: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  padding: 78px 28px 50px;
  cursor: zoom-out;
  touch-action: none;
  user-select: none;
}

.image-lightbox-image {
  display: block;
  flex: 0 0 auto;
  max-width: calc(100vw - 56px);
  max-height: calc(100vh - 132px);
  margin: 0;
  border-radius: 8px;
  box-shadow: 0 24px 85px rgba(0, 0, 0, 0.52);
  cursor: zoom-in;
  pointer-events: auto;
  user-select: none;
  -webkit-user-drag: none;
  transition: opacity 0.16s ease;
}

.image-lightbox-stage.zoomed {
  cursor: grab;
}

.image-lightbox-stage.zoomed .image-lightbox-image {
  cursor: grab;
}

.image-lightbox-stage.dragging,
.image-lightbox-stage.dragging .image-lightbox-image {
  cursor: grabbing;
}

.image-lightbox-hint {
  position: absolute;
  left: 50%;
  bottom: 12px;
  z-index: 2;
  width: max-content;
  max-width: calc(100% - 24px);
  margin: 0;
  padding: 6px 13px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 999px;
  background: rgba(4, 17, 14, 0.72);
  color: rgba(231, 243, 236, 0.85);
  font-size: 10.5px;
  letter-spacing: 0.03em;
  line-height: 1.45;
  text-align: center;
  white-space: nowrap;
  transform: translateX(-50%);
  pointer-events: none;
  backdrop-filter: blur(8px);
}

.image-lightbox-hint .hint-touch {
  display: none;
}

.image-lightbox-enter-active,
.image-lightbox-leave-active {
  transition: opacity 0.19s ease;
}

.image-lightbox-enter-active .image-lightbox-image,
.image-lightbox-leave-active .image-lightbox-image {
  transition: opacity 0.19s ease, width 0.17s ease, height 0.17s ease;
}

.image-lightbox-enter-from,
.image-lightbox-leave-to {
  opacity: 0;
}

@media (max-width: 640px) {
  .image-lightbox-top {
    gap: 8px;
    padding: 10px 9px 18px;
  }
  .image-lightbox-title p {
    display: none;
  }
  .image-lightbox-title span {
    font-size: 8px;
    letter-spacing: 0.12em;
  }
  .image-lightbox-actions {
    gap: 1px;
    padding: 3px;
    border-radius: 13px;
  }
  .image-lightbox-actions button {
    width: 36px;
    height: 36px;
  }
  .image-lightbox-percent {
    min-width: 41px;
    font-size: 11px;
  }
  .image-lightbox-stage {
    padding: 67px 12px 48px;
  }
  .image-lightbox-image {
    max-width: calc(100vw - 24px);
    max-height: calc(100vh - 132px);
    border-radius: 5px;
  }
  .image-lightbox-hint {
    bottom: 10px;
    font-size: 9.5px;
    letter-spacing: 0;
  }
  .image-lightbox-hint .hint-desktop {
    display: none;
  }
  .image-lightbox-hint .hint-touch {
    display: inline;
  }
}
</style>
