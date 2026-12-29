let cachedPublicKey = null
let fetchingPublicKey = null

function assertSecureContext() {
  if (!window.crypto || !window.crypto.subtle) {
    throw new Error('当前页面不是安全上下文，请使用 localhost 或 HTTPS 访问后再试')
  }
}

function bytesToBase64Url(bytes) {
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize))
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function base64UrlToBytes(value) {
  let normalized = String(value).replace(/-/g, '+').replace(/_/g, '/')
  while (normalized.length % 4 !== 0) normalized += '='
  const binary = atob(normalized)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

async function loadServerPublicKey() {
  assertSecureContext()
  const response = await fetch('/api/crypto/public-key', { headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error('无法获取接口加密公钥')
  const body = await response.json()
  if (!body || body.code !== 200 || !body.data?.publicKey || !body.data?.keyId) {
    throw new Error(body?.message || '接口加密公钥无效')
  }
  const key = await crypto.subtle.importKey(
    'spki',
    base64UrlToBytes(body.data.publicKey),
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['encrypt'],
  )
  return { keyId: body.data.keyId, key, loadedAt: Date.now() }
}

async function getServerPublicKey(force = false) {
  if (!force && cachedPublicKey && Date.now() - cachedPublicKey.loadedAt < 5 * 60 * 1000) {
    return cachedPublicKey
  }
  if (!fetchingPublicKey || force) {
    fetchingPublicKey = loadServerPublicKey()
      .then((result) => {
        cachedPublicKey = result
        return result
      })
      .finally(() => {
        fetchingPublicKey = null
      })
  }
  return fetchingPublicKey
}

export async function createEncryptionContext() {
  assertSecureContext()
  const aesKey = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt'])
  const rawKey = await crypto.subtle.exportKey('raw', aesKey)
  let serverKey = await getServerPublicKey()
  let encryptedKey
  try {
    encryptedKey = await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, serverKey.key, rawKey)
  } catch (error) {
    cachedPublicKey = null
    serverKey = await getServerPublicKey(true)
    encryptedKey = await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, serverKey.key, rawKey)
  }
  return {
    aesKey,
    keyId: serverKey.keyId,
    encryptedKey: bytesToBase64Url(new Uint8Array(encryptedKey)),
  }
}

export async function encryptJsonBody(payload, aesKey) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const plain = new TextEncoder().encode(JSON.stringify(payload))
  const combined = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, plain))
  const tag = combined.slice(combined.length - 16)
  const ciphertext = combined.slice(0, combined.length - 16)
  return {
    iv: bytesToBase64Url(iv),
    ciphertext: bytesToBase64Url(ciphertext),
    tag: bytesToBase64Url(tag),
  }
}

export function isEncryptedEnvelope(value) {
  return Boolean(
    value && typeof value === 'object'
    && value.encrypted === 'true'
    && typeof value.iv === 'string'
    && typeof value.ciphertext === 'string'
    && typeof value.tag === 'string',
  )
}

export async function decryptResponseEnvelope(envelope, aesKey) {
  const iv = base64UrlToBytes(envelope.iv)
  const ciphertext = base64UrlToBytes(envelope.ciphertext)
  const tag = base64UrlToBytes(envelope.tag)
  const combined = new Uint8Array(ciphertext.length + tag.length)
  combined.set(ciphertext, 0)
  combined.set(tag, ciphertext.length)
  const plainBuffer = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, aesKey, combined)
  return JSON.parse(new TextDecoder().decode(plainBuffer))
}
