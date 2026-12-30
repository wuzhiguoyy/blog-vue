export const AI_TOOL_CATEGORY_ORDER = [
  'ai-writing',
  'ai-image',
  'ai-video',
  'ai-office',
  'ai-developer',
  'ai-agent',
  'ai-chat',
  'ai-audio',
  'ai-design',
  'ai-model',
  'ai-learning',
  'ai-search',
  'ai-content-check',
  'ai-apps',
]

const AI_TOOL_THEMES = [
  { ink: '#0d6b5d', soft: '#dff4ed' },
  { ink: '#ad542c', soft: '#ffeadc' },
  { ink: '#61479a', soft: '#eee6ff' },
  { ink: '#8a6312', soft: '#fbf1d3' },
  { ink: '#155f84', soft: '#e0f1f9' },
  { ink: '#436343', soft: '#e7f1e3' },
  { ink: '#315cb1', soft: '#e4ebff' },
  { ink: '#9d3e70', soft: '#ffe5f0' },
  { ink: '#745235', soft: '#f3e9de' },
  { ink: '#3e5a72', soft: '#e5eef5' },
  { ink: '#3d6a47', soft: '#e5f2e4' },
  { ink: '#116a74', soft: '#ddf2f5' },
  { ink: '#a34531', soft: '#fce4de' },
  { ink: '#68489f', soft: '#eee5fa' },
]

export function aiToolTheme(slug) {
  const index = AI_TOOL_CATEGORY_ORDER.indexOf(slug)
  return AI_TOOL_THEMES[index >= 0 ? index : 13]
}

export function formatToolCount(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number.toLocaleString('zh-CN') : '0'
}
