export function formatDate(value, withYear = true) {
  if (!value) return ''
  const date = new Date(String(value).replace(' ', 'T'))
  if (Number.isNaN(date.getTime())) return value
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return withYear ? `${year}.${month}.${day}` : `${month}月${day}日`
}

export function formatDateTime(value) {
  if (!value) return ''
  const date = new Date(String(value).replace(' ', 'T'))
  if (Number.isNaN(date.getTime())) return value
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  return `${date.getFullYear()}.${month}.${day} ${hour}:${minute}`
}

export function formatNumber(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return value || '0'
  if (number >= 10000) return `${(number / 10000).toFixed(1)}w`
  return number.toLocaleString('zh-CN')
}

export function isTrue(value) {
  return value === true || value === 'true'
}

export function statusLabel(status) {
  const map = {
    PENDING: '待处理',
    PAID: '已支付',
    CANCELLED: '已取消',
    REFUNDED: '已退款',
    CLOSED: '已关闭',
    REPLIED: '已回复',
  }
  return map[status] || status || '未知'
}

export function paymentLabel(method) {
  const map = {
    WECHAT: '微信支付',
    ALIPAY: '支付宝',
    MANUAL: '人工确认',
  }
  return map[method] || method || '未选择'
}

export function toneForStatus(status) {
  if (status === 'PAID') return 'success'
  if (status === 'REPLIED') return 'green'
  if (status === 'PENDING') return 'warm'
  if (status === 'CANCELLED' || status === 'CLOSED') return 'muted'
  return 'default'
}

export function errorMessage(error) {
  return error?.message || '操作失败，请稍后重试'
}
