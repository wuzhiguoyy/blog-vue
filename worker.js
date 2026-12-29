const SITE_URL = 'https://blogwu.com'
const DEFAULT_API_ORIGIN = 'https://nebu.nat100.top'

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

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function toW3cTime(value) {
  const text = String(value || '').trim()
  if (!text) return ''
  const iso = text.includes('T') ? text : text.replace(' ', 'T')
  if (iso.endsWith('Z') || iso.includes('+')) return iso
  return `${iso}+08:00`
}

async function createEncryptionContext(apiOrigin) {
  const response = await fetch(`${apiOrigin}/api/crypto/public-key`, {
    headers: { Accept: 'application/json' },
  })
  const body = await response.json()
  if (!response.ok || body.code !== 200 || !body.data?.publicKey || !body.data?.keyId) {
    throw new Error('无法获取后端加密公钥')
  }
  const publicKey = await crypto.subtle.importKey(
    'spki',
    base64UrlToBytes(body.data.publicKey),
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['encrypt'],
  )
  const aesKey = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt'])
  const rawKey = await crypto.subtle.exportKey('raw', aesKey)
  const wrapped = await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, publicKey, rawKey)
  return {
    aesKey,
    headers: {
      'X-Crypto-Key-Id': body.data.keyId,
      'X-Crypto-Key': bytesToBase64Url(new Uint8Array(wrapped)),
    },
  }
}

async function decryptEnvelope(envelope, aesKey) {
  const iv = base64UrlToBytes(envelope.iv)
  const ciphertext = base64UrlToBytes(envelope.ciphertext)
  const tag = base64UrlToBytes(envelope.tag)
  const combined = new Uint8Array(ciphertext.length + tag.length)
  combined.set(ciphertext, 0)
  combined.set(tag, ciphertext.length)
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, aesKey, combined)
  return JSON.parse(new TextDecoder().decode(plain))
}

async function loadPublishedArticles(apiOrigin) {
  const context = await createEncryptionContext(apiOrigin)
  const articles = []
  let page = 1
  let totalPages = 1
  while (page <= totalPages && page <= 100) {
    const response = await fetch(`${apiOrigin}/api/client/articles?page=${page}&pageSize=50`, {
      headers: { ...context.headers, Accept: 'application/json' },
    })
    const body = await response.json()
    if (body.code !== 200 || !body.data?.encrypted) {
      throw new Error('文章列表接口返回异常')
    }
    const pageData = await decryptEnvelope(body.data, context.aesKey)
    if (Array.isArray(pageData.records)) articlePush(articles, pageData.records)
    totalPages = Number(pageData.totalPages) || 1
    page += 1
  }
  return articles
}

function articlePush(target, records) {
  for (let i = 0; i < records.length; i += 1) {
    target.push(records[i])
  }
}

async function buildSitemap(apiOrigin) {
  const articles = await loadPublishedArticles(apiOrigin)
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ]
  const pages = ['/', '/articles', '/categories', '/tags', '/membership']
  for (let i = 0; i < pages.length; i += 1) {
    lines.push('  <url>')
    lines.push(`    <loc>${escapeXml(SITE_URL + pages[i])}</loc>`)
    lines.push('    <changefreq>weekly</changefreq>')
    lines.push(`    <priority>${i === 0 ? '1.0' : i === 1 ? '0.9' : i === 4 ? '0.6' : '0.7'}</priority>`)
    lines.push('  </url>')
  }
  for (let i = 0; i < articles.length; i += 1) {
    const article = articles[i]
    if (!article.slug) continue
    lines.push('  <url>')
    lines.push(`    <loc>${escapeXml(`${SITE_URL}/articles/${article.slug}`)}</loc>`)
    const lastmod = toW3cTime(article.publishedAt)
    if (lastmod) lines.push(`    <lastmod>${lastmod}</lastmod>`)
    lines.push('    <changefreq>weekly</changefreq>')
    lines.push('    <priority>0.8</priority>')
    lines.push('  </url>')
  }
  lines.push('</urlset>')
  lines.push('')
  return lines.join('\n')
}

function proxyToBackend(request, apiOrigin, url) {
  const target = new URL(url.pathname + url.search, apiOrigin)
  const headers = new Headers(request.headers)
  headers.delete('host')
  headers.set('X-Forwarded-Host', url.host)
  headers.set('X-Forwarded-Proto', url.protocol.replace(':', ''))
  const init = {
    method: request.method,
    headers,
    redirect: 'manual',
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    init.body = request.body
  }
  return fetch(target.toString(), init)
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const apiOrigin = String(env.API_ORIGIN || DEFAULT_API_ORIGIN).replace(/\/$/, '')
    try {
      if (url.pathname === '/sitemap.xml') {
        const xml = await buildSitemap(apiOrigin)
        return new Response(xml, {
          status: 200,
          headers: {
            'Content-Type': 'application/xml; charset=utf-8',
            'Cache-Control': 'public, max-age=1800',
          },
        })
      }
      if (url.pathname.startsWith('/api/')) {
        return await proxyToBackend(request, apiOrigin, url)
      }
      return await env.ASSETS.fetch(request)
    } catch (error) {
      return new Response('服务暂时不可用', {
        status: 502,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      })
    }
  },
}
