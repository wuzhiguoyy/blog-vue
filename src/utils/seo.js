export const SITE_URL = String(import.meta.env.VITE_SITE_URL || 'https://blogwu.com').replace(/\/+$/, '')
export const SITE_NAME = '吴哥博客'

export const DEFAULT_DESCRIPTION =
  '吴哥博客是吴哥的个人博客，持续分享 AI 视频、AI 工具、本地部署教程、编程开发、技术实践、读书笔记与个人成长思考，记录真实经验，分享可复用的方法。'

const DEFAULT_IMAGE = '/brand/brand-banner.webp'

function upsertMeta(attribute, key, content) {
  let element = document.head.querySelector(`meta[${attribute}="${key}"]`)
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    document.head.appendChild(element)
  }
  element.setAttribute('content', content)
}

function upsertCanonical(href) {
  let element = document.head.querySelector('link[rel="canonical"]')
  if (!element) {
    element = document.createElement('link')
    element.setAttribute('rel', 'canonical')
    document.head.appendChild(element)
  }
  element.setAttribute('href', href)
}

function updateJsonLd(value) {
  let element = document.getElementById('seo-json-ld')
  if (!value) {
    if (element) element.remove()
    return
  }
  if (!element) {
    element = document.createElement('script')
    element.id = 'seo-json-ld'
    element.type = 'application/ld+json'
    document.head.appendChild(element)
  }
  element.textContent = JSON.stringify(value)
}

function removeArticleMeta() {
  const elements = document.head.querySelectorAll('meta[property^="article:"]')
  for (let i = 0; i < elements.length; i += 1) elements[i].remove()
}

export function absoluteUrl(value) {
  if (!value) return SITE_URL
  if (value.startsWith('http://') || value.startsWith('https://')) return value
  return `${SITE_URL}${value.startsWith('/') ? value : `/${value}`}`
}

export function cleanText(value) {
  return String(value || '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[`*_>#~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function truncate(value, maxLength) {
  const chars = Array.from(value)
  if (chars.length <= maxLength) return value
  return `${chars.slice(0, maxLength - 1).join('')}…`
}

function toIsoTime(value) {
  const text = String(value || '').trim()
  if (!text) return ''
  const iso = text.includes('T') ? text : text.replace(' ', 'T')
  if (iso.endsWith('Z') || iso.includes('+')) return iso
  return `${iso}+08:00`
}

export function setPageSeo(options) {
  const {
    title,
    description = DEFAULT_DESCRIPTION,
    path = '/',
    image = DEFAULT_IMAGE,
    type = 'website',
    noindex = false,
    jsonLd = null,
  } = options
  const fullTitle = title && title.includes(SITE_NAME) ? title : `${title || '首页'} | ${SITE_NAME}`
  const finalDescription = description && description.trim().length >= 30 ? description : DEFAULT_DESCRIPTION
  const canonical = absoluteUrl(path)
  const imageUrl = absoluteUrl(image)

  document.title = fullTitle
  upsertMeta('name', 'description', finalDescription)
  upsertMeta('name', 'robots', noindex ? 'noindex,nofollow' : 'index,follow')
  upsertMeta('name', 'author', '吴哥')
  upsertMeta('property', 'og:site_name', SITE_NAME)
  upsertMeta('property', 'og:locale', 'zh_CN')
  upsertMeta('property', 'og:type', type)
  upsertMeta('property', 'og:title', fullTitle)
  upsertMeta('property', 'og:description', finalDescription)
  upsertMeta('property', 'og:url', canonical)
  upsertMeta('property', 'og:image', imageUrl)
  upsertMeta('name', 'twitter:card', 'summary_large_image')
  upsertMeta('name', 'twitter:title', fullTitle)
  upsertMeta('name', 'twitter:description', finalDescription)
  upsertMeta('name', 'twitter:image', imageUrl)
  upsertCanonical(canonical)
  updateJsonLd(jsonLd)
  if (type !== 'article') removeArticleMeta()
}

export function makeArticleDescription(article, contentMarkdown) {
  const title = cleanText(article.title)
  const summary = cleanText(article.summary)
  const body = cleanText(contentMarkdown)
  let description = summary
  if (body) description = description ? `${description}。${body}` : body
  if (Array.from(description).length < 70) {
    description = description ? `${title}：${description}` : title
  }
  if (Array.from(description).length < 70) {
    description = `${description}。本文来自吴哥博客，分享 AI 工具、本地部署、编程开发与个人成长实践。`
  }
  return truncate(description, 155)
}

export function applyArticleSeo(article, contentMarkdown) {
  const rawTitle = cleanText(article.title)
  const title = Array.from(rawTitle).length > 46 ? rawTitle : `${rawTitle} | ${SITE_NAME}`
  const description = makeArticleDescription(article, contentMarkdown)
  const path = `/articles/${article.slug}`
  const image = article.coverUrl || DEFAULT_IMAGE
  const publishedTime = toIsoTime(article.publishedAt)
  const modifiedTime = toIsoTime(article.updatedAt || article.publishedAt)
  setPageSeo({
    title,
    description,
    path,
    image,
    type: 'article',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: rawTitle,
      description,
      image: [absoluteUrl(image)],
      datePublished: publishedTime,
      dateModified: modifiedTime,
      inLanguage: 'zh-CN',
      author: { '@type': 'Person', name: '吴哥' },
      publisher: {
        '@type': 'Organization',
        name: SITE_NAME,
        logo: { '@type': 'ImageObject', url: absoluteUrl('/brand/avatar.png') },
      },
      mainEntityOfPage: { '@type': 'WebPage', '@id': absoluteUrl(path) },
    },
  })
  if (publishedTime) upsertMeta('property', 'article:published_time', publishedTime)
  if (modifiedTime) upsertMeta('property', 'article:modified_time', modifiedTime)
}
