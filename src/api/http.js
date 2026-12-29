import axios from 'axios'
import { createEncryptionContext, decryptResponseEnvelope, encryptJsonBody, isEncryptedEnvelope } from './crypto'

export const TOKEN_KEY = 'wuge_blog_token'

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || ''
}

export function clearLocalToken() {
  localStorage.removeItem(TOKEN_KEY)
}

const http = axios.create({
  baseURL: '/api/client',
  timeout: 20000,
})

http.interceptors.request.use(async (config) => {
  const token = getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  const url = config.url || ''
  if (url.startsWith('/media/') && (config.method || 'get').toLowerCase() === 'get') {
    return config
  }
  const context = await createEncryptionContext()
  config.headers['X-Crypto-Key-Id'] = context.keyId
  config.headers['X-Crypto-Key'] = context.encryptedKey
  config.__aesKey = context.aesKey
  const data = config.data
  if (data !== undefined && data !== null && !(data instanceof FormData) && !(data instanceof Blob)) {
    config.data = await encryptJsonBody(data, context.aesKey)
  }
  return config
})

http.interceptors.response.use(
  async (response) => {
    if (response.config.responseType === 'blob') {
      return response.data
    }
    const body = response.data
    if (body && typeof body === 'object' && 'code' in body && body.code !== 200) {
      const error = new Error(body.message || '请求失败')
      error.code = body.code
      error.status = response.status
      throw error
    }
    let data = body && typeof body === 'object' && 'data' in body ? body.data : body
    if (isEncryptedEnvelope(data)) {
      if (!response.config.__aesKey) {
        throw new Error('缺少响应解密上下文，请刷新页面后重试')
      }
      try {
        data = await decryptResponseEnvelope(data, response.config.__aesKey)
      } catch (error) {
        const decryptedError = new Error('响应数据解密失败，请刷新页面后重试')
        decryptedError.code = 'DECRYPT_FAILED'
        throw decryptedError
      }
    }
    return data
  },
  (error) => {
    const status = error.response?.status || 0
    let message = '网络开小差了，请检查后端服务是否已启动'
    let code = status
    const body = error.response?.data
    if (body && typeof body === 'object' && !(body instanceof Blob)) {
      message = body.message || message
      code = body.code || status
    } else if (error.code === 'ECONNABORTED') {
      message = '请求超时，请稍后重试'
    } else if (!error.response && error.message && (error.message.includes('加密') || error.message.includes('公钥') || error.message.includes('安全上下文'))) {
      message = error.message
    } else if (status === 401) {
      message = '请先登录或重新登录'
    } else if (status === 403) {
      message = '当前账号没有权限执行此操作'
    } else if (status === 404) {
      message = '请求的内容不存在'
    } else if (status >= 500) {
      message = '服务暂时不可用，请稍后重试'
    }
    if (status === 401) {
      clearLocalToken()
      window.dispatchEvent(new Event('wuge-auth-expired'))
    }
    const apiError = new Error(message)
    apiError.status = status
    apiError.code = code
    return Promise.reject(apiError)
  },
)

export default http
