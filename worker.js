const SITE_URL = 'https://blogwu.com'
const DEFAULT_API_ORIGIN = 'https://nebu.nat100.top'
const SITEMAP_PAGE_SIZE = 50
const SITEMAP_URLS_PER_FILE = 1000
const SITEMAP_PAGES_PER_FILE = Math.ceil(SITEMAP_URLS_PER_FILE / SITEMAP_PAGE_SIZE)
const STATIC_SITEMAP_PAGES = [
  { path: '/', priority: '1.0' },
  { path: '/articles', priority: '0.9' },
  { path: '/categories', priority: '0.7' },
  { path: '/ai-tools', priority: '0.8' },
  { path: '/ai-knowledge', priority: '0.8' },
  { path: '/ai-prompts', priority: '0.8' },
  { path: '/membership', priority: '0.6' },
]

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

async function fetchArticlePage(apiOrigin, context, page) {
  const response = await fetch(`${apiOrigin}/api/client/articles?page=${page}&pageSize=${SITEMAP_PAGE_SIZE}`, {
    headers: { ...context.headers, Accept: 'application/json' },
  })
  const body = await response.json()
  if (body.code !== 200 || !body.data?.encrypted) {
    throw new Error('文章列表接口返回异常')
  }
  return decryptEnvelope(body.data, context.aesKey)
}

const AI_LIST_SITEMAPS = {
  'ai-tools': {
    apiPath: '/api/client/ai-tools',
    urlPrefix: '/ai-tools/',
    priority: '0.7',
    extraQuery: '',
    lastModified: (record) => record.updatedAt || record.publishedAt,
  },
  'ai-prompts': {
    apiPath: '/api/client/ai-paintings',
    urlPrefix: '/ai-prompts/',
    priority: '0.7',
    extraQuery: '&sort=latest',
    lastModified: (record) => record.sourceUpdatedAt || record.publishedAt,
  },
}

async function fetchClientData(apiOrigin, context, path) {
  const response = await fetch(`${apiOrigin}${path}`, {
    headers: { ...context.headers, Accept: 'application/json' },
  })
  const body = await response.json()
  if (body.code !== 200 || !body.data?.encrypted) {
    throw new Error('公开列表接口返回异常')
  }
  return decryptEnvelope(body.data, context.aesKey)
}

function fetchAiListPage(apiOrigin, context, group, page) {
  const config = AI_LIST_SITEMAPS[group]
  return fetchClientData(
    apiOrigin,
    context,
    `${config.apiPath}?page=${page}&pageSize=${SITEMAP_PAGE_SIZE}${config.extraQuery}`,
  )
}

function collectKnowledgeSlugs(data) {
  const slugs = []
  const seen = new Set()
  const stack = Array.isArray(data?.catalog) ? [...data.catalog] : []
  while (stack.length) {
    const node = stack.pop()
    if (!node) continue
    if (node.articleSlug && !seen.has(node.articleSlug)) {
      seen.add(node.articleSlug)
      slugs.push(node.articleSlug)
    }
    if (Array.isArray(node.children)) stack.push(...node.children)
  }
  return slugs
}

function articlePush(target, records) {
  for (let i = 0; i < records.length; i += 1) {
    target.push(records[i])
  }
}

function sitemapResponse(xml) {
  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=1800',
    },
  })
}

async function cachedSitemapResponse(request, ctx, buildXml) {
  const cache = typeof caches !== 'undefined' && caches.default ? caches.default : null
  if (cache) {
    const cached = await cache.match(request)
    if (cached) return cached
  }
  const xml = await buildXml()
  if (xml === null) return new Response('Not Found', { status: 404 })
  const response = sitemapResponse(xml)
  if (cache && ctx?.waitUntil) ctx.waitUntil(cache.put(request, response.clone()))
  return response
}

async function buildSitemapIndex(apiOrigin) {
  const context = await createEncryptionContext(apiOrigin)
  const [firstPage, toolsFirstPage, promptsFirstPage, knowledge] = await Promise.all([
    fetchArticlePage(apiOrigin, context, 1),
    fetchAiListPage(apiOrigin, context, 'ai-tools', 1),
    fetchAiListPage(apiOrigin, context, 'ai-prompts', 1),
    fetchClientData(apiOrigin, context, '/api/client/ai-knowledge'),
  ])
  const articleParts = Math.max(1, Math.ceil((Number(firstPage.total) || 0) / SITEMAP_URLS_PER_FILE))
  const toolParts = Math.max(1, Math.ceil((Number(toolsFirstPage.total) || 0) / SITEMAP_URLS_PER_FILE))
  const promptParts = Math.max(1, Math.ceil((Number(promptsFirstPage.total) || 0) / SITEMAP_URLS_PER_FILE))
  const knowledgeParts = Math.max(1, Math.ceil(collectKnowledgeSlugs(knowledge).length / SITEMAP_URLS_PER_FILE))
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ]
  const appendSitemap = (url) => {
    lines.push('  <sitemap>')
    lines.push(`    <loc>${escapeXml(url)}</loc>`)
    lines.push('  </sitemap>')
  }
  for (let part = 1; part <= articleParts; part += 1) appendSitemap(`${SITE_URL}/sitemap${part}.xml`)
  for (let part = 1; part <= promptParts; part += 1) appendSitemap(`${SITE_URL}/sitemap-ai-prompts-${part}.xml`)
  for (let part = 1; part <= toolParts; part += 1) appendSitemap(`${SITE_URL}/sitemap-ai-tools-${part}.xml`)
  for (let part = 1; part <= knowledgeParts; part += 1) appendSitemap(`${SITE_URL}/sitemap-ai-knowledge-${part}.xml`)
  lines.push('</sitemapindex>')
  lines.push('')
  return lines.join('\n')
}

async function buildSitemapPart(apiOrigin, partNumber) {
  const context = await createEncryptionContext(apiOrigin)
  const startPage = (partNumber - 1) * SITEMAP_PAGES_PER_FILE + 1
  const firstPage = await fetchArticlePage(apiOrigin, context, startPage)
  const total = Math.max(0, Number(firstPage.total) || 0)
  const partCount = Math.max(1, Math.ceil(total / SITEMAP_URLS_PER_FILE))
  if (partNumber > partCount) return null
  const totalPages = Math.max(1, Number(firstPage.totalPages) || Math.ceil(total / SITEMAP_PAGE_SIZE))
  const endPage = Math.min(totalPages, startPage + SITEMAP_PAGES_PER_FILE - 1)
  const articles = []
  if (Array.isArray(firstPage.records)) articlePush(articles, firstPage.records)
  const remainingPages = Array.from({ length: Math.max(0, endPage - startPage) }, (_, i) => startPage + 1 + i)
  const remainingPagesData = await Promise.all(remainingPages.map((page) => fetchArticlePage(apiOrigin, context, page)))
  for (const pageData of remainingPagesData) {
    if (Array.isArray(pageData.records)) articlePush(articles, pageData.records)
  }
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ]
  if (partNumber === 1) {
    for (const page of STATIC_SITEMAP_PAGES) {
      lines.push('  <url>')
      lines.push(`    <loc>${escapeXml(SITE_URL + page.path)}</loc>`)
      lines.push('    <changefreq>weekly</changefreq>')
      lines.push(`    <priority>${page.priority}</priority>`)
      lines.push('  </url>')
    }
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

async function buildAiListSitemapPart(apiOrigin, group, partNumber) {
  const config = AI_LIST_SITEMAPS[group]
  const context = await createEncryptionContext(apiOrigin)
  const startPage = (partNumber - 1) * SITEMAP_PAGES_PER_FILE + 1
  const firstPage = await fetchAiListPage(apiOrigin, context, group, startPage)
  const total = Math.max(0, Number(firstPage.total) || 0)
  const partCount = Math.max(1, Math.ceil(total / SITEMAP_URLS_PER_FILE))
  if (!Number.isSafeInteger(partNumber) || partNumber < 1 || partNumber > partCount) return null
  const totalPages = Math.max(1, Number(firstPage.totalPages) || Math.ceil(total / SITEMAP_PAGE_SIZE))
  const endPage = Math.min(totalPages, startPage + SITEMAP_PAGES_PER_FILE - 1)
  const records = []
  if (Array.isArray(firstPage.records)) articlePush(records, firstPage.records)
  const remainingPages = Array.from({ length: Math.max(0, endPage - startPage) }, (_, i) => startPage + 1 + i)
  const remainingPagesData = await Promise.all(remainingPages.map((page) => fetchAiListPage(apiOrigin, context, group, page)))
  for (const pageData of remainingPagesData) {
    if (Array.isArray(pageData.records)) articlePush(records, pageData.records)
  }
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ]
  for (const record of records) {
    if (!record.slug) continue
    lines.push('  <url>')
    lines.push(`    <loc>${escapeXml(`${SITE_URL}${config.urlPrefix}${record.slug}`)}</loc>`)
    const lastmod = toW3cTime(config.lastModified(record))
    if (lastmod) lines.push(`    <lastmod>${lastmod}</lastmod>`)
    lines.push('    <changefreq>weekly</changefreq>')
    lines.push(`    <priority>${config.priority}</priority>`)
    lines.push('  </url>')
  }
  lines.push('</urlset>')
  lines.push('')
  return lines.join('\n')
}

async function buildKnowledgeSitemapPart(apiOrigin, partNumber) {
  const context = await createEncryptionContext(apiOrigin)
  const knowledge = await fetchClientData(apiOrigin, context, '/api/client/ai-knowledge')
  const slugs = collectKnowledgeSlugs(knowledge)
  const partCount = Math.max(1, Math.ceil(slugs.length / SITEMAP_URLS_PER_FILE))
  if (!Number.isSafeInteger(partNumber) || partNumber < 1 || partNumber > partCount) return null
  const start = (partNumber - 1) * SITEMAP_URLS_PER_FILE
  const pageSlugs = slugs.slice(start, start + SITEMAP_URLS_PER_FILE)
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ]
  for (const slug of pageSlugs) {
    lines.push('  <url>')
    lines.push(`    <loc>${escapeXml(`${SITE_URL}/ai-knowledge/${slug}`)}</loc>`)
    lines.push('    <changefreq>weekly</changefreq>')
    lines.push('    <priority>0.7</priority>')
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
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    const apiOrigin = String(env.API_ORIGIN || DEFAULT_API_ORIGIN).replace(/\/$/, '')
    try {
      // IndexNow 要求验证文件位于站点根目录，按协议文件名动态转发，key 不写入仓库。
      const indexNowKeyFile = url.pathname.match(/^\/([a-f0-9]{32})\.txt$/)
      if (indexNowKeyFile && (request.method === 'GET' || request.method === 'HEAD')) {
        const keyUrl = new URL(`/api/client/indexnow/key/${indexNowKeyFile[1]}.txt`, apiOrigin)
        return await proxyToBackend(request, apiOrigin, keyUrl)
      }
      if (url.pathname === '/sitemap.xml') {
        return cachedSitemapResponse(request, ctx, () => buildSitemapIndex(apiOrigin))
      }
      // Cloudflare 静态资产默认将 .html 308 到无后缀地址；头条搜索验证要求原路径直接返回验证文件。
      if (url.pathname === '/ByteDanceVerify.html' && (request.method === 'GET' || request.method === 'HEAD')) {
        const assetRequest = new Request(new URL('/ByteDanceVerify', url.origin).toString(), {
          method: request.method,
          headers: request.headers,
        })
        return await env.ASSETS.fetch(assetRequest)
      }
      const sitemapPartMatch = url.pathname.match(/^\/sitemap(\d+)\.xml$/)
      if (sitemapPartMatch) {
        const partNumber = Number(sitemapPartMatch[1])
        if (!Number.isSafeInteger(partNumber) || partNumber < 1) {
          return new Response('Not Found', { status: 404 })
        }
        return cachedSitemapResponse(request, ctx, () => buildSitemapPart(apiOrigin, partNumber))
      }
      const aiSitemapMatch = url.pathname.match(/^\/sitemap-(ai-prompts|ai-tools|ai-knowledge)-(\d+)\.xml$/)
      if (aiSitemapMatch) {
        const group = aiSitemapMatch[1]
        const partNumber = Number(aiSitemapMatch[2])
        return cachedSitemapResponse(request, ctx, () => group === 'ai-knowledge'
          ? buildKnowledgeSitemapPart(apiOrigin, partNumber)
          : buildAiListSitemapPart(apiOrigin, group, partNumber))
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
