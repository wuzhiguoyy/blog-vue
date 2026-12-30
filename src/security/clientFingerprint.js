const VISITOR_KEY = 'wuge_client_visitor_id'
const FINGERPRINT_KEY = 'wuge_client_fingerprint'
const CLEARANCE_KEY = 'wuge_security_clearance'

let signalsPromise = null

function bytesToHex(bytes) {
  let text = ''
  for (let i = 0; i < bytes.length; i += 1) text += bytes[i].toString(16).padStart(2, '0')
  return text
}

function bytesToBase64Url(bytes) {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i])
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function fallbackHash(text) {
  let hash = 2166136261
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(16).padStart(8, '0').repeat(8)
}

async function digest(text) {
  if (globalThis.crypto?.subtle) {
    const value = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
    return bytesToHex(new Uint8Array(value))
  }
  return fallbackHash(text)
}

function getVisitorId() {
  try {
    const existing = localStorage.getItem(VISITOR_KEY)
    if (existing && /^[a-f0-9]{32}$/.test(existing)) return existing
    const bytes = crypto.getRandomValues(new Uint8Array(16))
    const id = bytesToHex(bytes)
    localStorage.setItem(VISITOR_KEY, id)
    return id
  } catch {
    return bytesToHex(crypto.getRandomValues(new Uint8Array(16)))
  }
}

function getWebglInfo() {
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl')
    if (!gl) return { renderer: 'webgl-unavailable', vendor: '' }
    const extension = gl.getExtension('WEBGL_debug_renderer_info')
    const renderer = extension ? gl.getParameter(extension.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
    const vendor = extension ? gl.getParameter(extension.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR)
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return { renderer: String(renderer || '').slice(0, 180), vendor: String(vendor || '').slice(0, 120) }
  } catch {
    return { renderer: '', vendor: '' }
  }
}

async function getCanvasHash() {
  try {
    const canvas = document.createElement('canvas')
    canvas.width = 240
    canvas.height = 56
    const ctx = canvas.getContext('2d')
    if (!ctx) return ''
    ctx.textBaseline = 'top'
    ctx.font = '15px Arial'
    ctx.fillStyle = '#1e6b59'
    ctx.fillRect(0, 0, 240, 56)
    ctx.fillStyle = '#f3c58c'
    ctx.fillText('wuge-blog-security-2026', 8, 6)
    ctx.strokeStyle = '#c6f1bf'
    ctx.beginPath()
    ctx.arc(180, 30, 19, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.55)'
    ctx.fillRect(100, 28, 78, 10)
    return await digest(canvas.toDataURL())
  } catch {
    return ''
  }
}

function detectAutomation() {
  try {
    return Boolean(
      window.__playwright__ ||
      window.__puppeteer_evaluation_script__ ||
      window.callPhantom ||
      window._phantom ||
      window.__nightmare ||
      document.documentElement?.getAttribute('webdriver') ||
      window.cdc_adoQpoasnfa76pfcZLmcfl_Array,
    )
  } catch {
    return true
  }
}

async function createSignals() {
  const [canvasHash, webgl] = await Promise.all([getCanvasHash(), Promise.resolve(getWebglInfo())])
  const stable = [
    navigator.userAgent,
    navigator.platform,
    navigator.language,
    (navigator.languages || []).join(','),
    String(navigator.hardwareConcurrency || 0),
    String(navigator.deviceMemory || 0),
    String(screen.width || 0),
    String(screen.height || 0),
    String(window.devicePixelRatio || 0),
    Intl.DateTimeFormat().resolvedOptions().timeZone || '',
    webgl.renderer,
    webgl.vendor,
    canvasHash,
  ].join('|')
  let fingerprint = ''
  try {
    fingerprint = localStorage.getItem(FINGERPRINT_KEY) || ''
  } catch {
    // 隐私模式下退回本次计算值。
  }
  if (!/^[a-f0-9]{64}$/.test(fingerprint)) {
    fingerprint = await digest(stable)
    try {
      localStorage.setItem(FINGERPRINT_KEY, fingerprint)
    } catch {
      // 忽略无法持久化的情况。
    }
  }
  return {
    fingerprint,
    payload: {
      v: 1,
      id: getVisitorId(),
      hw: Number(navigator.hardwareConcurrency || 0),
      mem: Number(navigator.deviceMemory || 0),
      languages: (navigator.languages || [navigator.language]).filter(Boolean).join(',').slice(0, 120),
      screenWidth: Number(screen.width || 0),
      screenHeight: Number(screen.height || 0),
      touchPoints: Number(navigator.maxTouchPoints || 0),
      webdriver: Boolean(navigator.webdriver),
      automation: detectAutomation(),
      renderer: webgl.renderer,
      vendor: webgl.vendor,
      canvas: canvasHash,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || '',
    },
  }
}

function getClientSignals() {
  if (!signalsPromise) signalsPromise = createSignals().catch(() => ({ fingerprint: fallbackHash(String(Date.now())).slice(0, 64), payload: {} }))
  return signalsPromise
}

export function getStoredClearance() {
  try {
    const value = JSON.parse(localStorage.getItem(CLEARANCE_KEY) || 'null')
    if (value?.token && value.expiresAt > Date.now() + 5000) return value
    localStorage.removeItem(CLEARANCE_KEY)
  } catch {
    localStorage.removeItem(CLEARANCE_KEY)
  }
  return null
}

export function saveClearance(token, expiresInSeconds) {
  localStorage.setItem(CLEARANCE_KEY, JSON.stringify({
    token,
    expiresAt: Date.now() + Math.max(1, Number(expiresInSeconds) || 1) * 1000,
  }))
}

export async function getSecurityHeaders() {
  const signals = await getClientSignals()
  const payload = JSON.stringify(signals.payload)
  const headers = {
    'X-Client-Fingerprint': signals.fingerprint,
    'X-Client-Signals': bytesToBase64Url(new TextEncoder().encode(payload)),
  }
  const clearance = getStoredClearance()
  if (clearance) headers['X-Security-Clearance'] = clearance.token
  return headers
}
