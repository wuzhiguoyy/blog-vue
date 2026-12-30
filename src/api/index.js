import http from './http'

function pathParam(value) {
  return encodeURIComponent(String(value))
}

export const contentApi = {
  home: () => http.get('/home'),
  categories: () => http.get('/categories'),
  articles: (params) => http.get('/articles', { params }),
  article: (slug) => http.get(`/articles/${pathParam(slug)}`),
  comments: (articleId, params) => http.get(`/articles/${pathParam(articleId)}/comments`, { params }),
}

export const aiToolApi = {
  categories: () => http.get('/ai-tools/categories'),
  list: (params) => http.get('/ai-tools', { params }),
  detail: (slug) => http.get(`/ai-tools/${pathParam(slug)}`),
}

export const aiKnowledgeApi = {
  overview: () => http.get('/ai-knowledge'),
  article: (slug) => http.get(`/ai-knowledge/articles/${pathParam(slug)}`),
}

export const aiPaintingApi = {
  meta: () => http.get('/ai-paintings/meta'),
  list: (params) => http.get('/ai-paintings', { params }),
  detail: (slug) => http.get(`/ai-paintings/${pathParam(slug)}`),
}

export const authApi = {
  register: (payload) => http.post('/auth/register', payload),
  login: (payload) => http.post('/auth/login', payload),
  logout: () => http.post('/auth/logout'),
  me: () => http.get('/auth/me'),
  updateProfile: (payload) => http.put('/auth/me', payload),
  changePassword: (payload) => http.put('/auth/password', payload),
}

export const commentApi = {
  create: (articleId, payload) => http.post(`/articles/${pathParam(articleId)}/comments`, payload),
  remove: (commentId) => http.delete(`/comments/${pathParam(commentId)}`),
}

export const bookmarkApi = {
  add: (articleId) => http.put(`/articles/${pathParam(articleId)}/bookmark`),
  remove: (articleId) => http.delete(`/articles/${pathParam(articleId)}/bookmark`),
  list: (params) => http.get('/me/bookmarks', { params }),
}

export const membershipApi = {
  plans: () => http.get('/membership/plans'),
  createOrder: (payload) => http.post('/membership/orders', payload),
  orders: (params) => http.get('/membership/orders', { params }),
  order: (orderNo) => http.get(`/membership/orders/${pathParam(orderNo)}`),
  cancelOrder: (orderNo) => http.post(`/membership/orders/${pathParam(orderNo)}/cancel`),
}

export const consultationApi = {
  create: (payload) => http.post('/consultations', payload),
  list: (params) => http.get('/consultations', { params }),
  detail: (id) => http.get(`/consultations/${pathParam(id)}`),
  close: (id) => http.post(`/consultations/${pathParam(id)}/close`),
}

export const fileApi = {
  uploadImage: (file, purpose) => {
    const form = new FormData()
    form.append('file', file)
    return http.post('/files/images', form, { params: { purpose } })
  },
  mediaBlob: (fileId) => http.get(`/media/${pathParam(fileId)}`, { responseType: 'blob' }),
}
