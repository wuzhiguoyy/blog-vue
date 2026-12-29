import { reactive } from 'vue'
import { authApi } from '../api'
import { TOKEN_KEY } from '../api/http'

export const auth = reactive({
  token: localStorage.getItem(TOKEN_KEY) || '',
  user: null,
  ready: false,
})

export function setSession(data) {
  auth.token = data.token
  auth.user = data.user
  auth.ready = true
  localStorage.setItem(TOKEN_KEY, data.token)
}

export function clearSession() {
  auth.token = ''
  auth.user = null
  auth.ready = true
  localStorage.removeItem(TOKEN_KEY)
}

export async function refreshMe(force = false) {
  if (!auth.token) {
    auth.user = null
    auth.ready = true
    return null
  }
  if (auth.user && !force) {
    return auth.user
  }
  try {
    auth.user = await authApi.me()
  } catch (error) {
    if (error.status === 401 || error.status === 403) {
      clearSession()
    } else {
      throw error
    }
  } finally {
    auth.ready = true
  }
  return auth.user
}

export async function logout() {
  try {
    if (auth.token) {
      await authApi.logout()
    }
  } finally {
    clearSession()
  }
}

window.addEventListener('wuge-auth-expired', () => {
  auth.token = ''
  auth.user = null
  auth.ready = true
})
