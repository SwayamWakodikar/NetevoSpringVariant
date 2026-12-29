import axios from 'axios'

const TOKEN_STORAGE_KEY = 'netevo_token'

export const getStoredToken = () => {
  try {
    return sessionStorage.getItem(TOKEN_STORAGE_KEY)
  } catch {
    return null
  }
}

export const setStoredToken = (token) => {
  try {
    if (token) {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, token)
    } else {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY)
    }
  } catch {
    // ignore storage errors
  }
}

let currentToken = getStoredToken()

export const setAuthToken = (token) => {
  currentToken = token || null
  setStoredToken(currentToken)
}

const api = axios.create({
  baseURL: '',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
})

api.interceptors.request.use((config) => {
  const token = currentToken || getStoredToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error.config?.url || ''
    const isAuthCall =
      requestUrl.startsWith('/api/auth/login') ||
      requestUrl.startsWith('/api/auth/register')

    if (error.response?.status === 401 && !isAuthCall) {
      setAuthToken(null)
      if (!['/login', '/register'].some((p) => window.location.pathname.startsWith(p))) {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

export const getErrorMessage = (error, fallback = 'Something went wrong. Please try again.') => {
  const data = error?.response?.data
  if (typeof data === 'string' && data.trim()) return data
  if (data?.message) return data.message
  if (data?.error) return data.error
  if (error?.message) return error.message
  return fallback
}

// ── Auth API (/api/auth -> localhost:8081) ──────────────────

export const authAPI = {
  register: ({ email, username, password }) =>
    api.post('/api/auth/register', { email, username, password }),

  login: ({ identity, password }) =>
    api.post('/api/auth/login', { identity, password }),
}

// ── User API (/api/user -> localhost:8082) ──────────────────

export const userAPI = {
  getMe: () => api.get('/api/user/me'),
  updateMe: (payload) => api.put('/api/user/me', payload),
  getById: (id) => api.get(`/api/user/${id}`),
  getByUsername: (username) => api.get(`/api/user/by-username/${encodeURIComponent(username)}`),
}

// ── Workspace API (/api/workspace -> localhost:8083) ────────

export const workspaceAPI = {
  list: () => api.get('/api/workspace'),
  get: (id) => api.get(`/api/workspace/${id}`),
  create: ({ workspaceName }) => api.post('/api/workspace', { workspaceName }),
  rename: (id, { workspaceName }) => api.put(`/api/workspace/${id}`, { workspaceName }),
  remove: (id) => api.delete(`/api/workspace/${id}`),
}

// ── Membership API ──────────────────────────────────────────

export const memberAPI = {
  list: (workspaceId) => api.get(`/api/workspace/${workspaceId}/members`),
  add: (workspaceId, { userId, role }) =>
    api.post(`/api/workspace/${workspaceId}/members`, role ? { userId, role } : { userId }),
  updateRole: (workspaceId, userId, { role }) =>
    api.patch(`/api/workspace/${workspaceId}/members/${userId}`, { role }),
  remove: (workspaceId, userId) =>
    api.delete(`/api/workspace/${workspaceId}/members/${userId}`),
}

// ── Project API ─────────────────────────────────────────────

export const projectAPI = {
  list: (workspaceId) => api.get(`/api/workspace/${workspaceId}/projects`),
  get: (workspaceId, projectId) =>
    api.get(`/api/workspace/${workspaceId}/projects/${projectId}`),
  create: (workspaceId, { name, description }) =>
    api.post(`/api/workspace/${workspaceId}/projects`, { name, description: description || null }),
  update: (workspaceId, projectId, { name, description }) =>
    api.put(`/api/workspace/${workspaceId}/projects/${projectId}`, {
      name,
      description: description || null,
    }),
  remove: (workspaceId, projectId) =>
    api.delete(`/api/workspace/${workspaceId}/projects/${projectId}`),
}

// ── Task API ────────────────────────────────────────────────

export const taskAPI = {
  list: (workspaceId, projectId, params = {}) => {
    const cleanParams = {}
    if (params.status) cleanParams.status = params.status
    if (params.assignedTo) cleanParams.assignedTo = params.assignedTo
    return api.get(`/api/workspace/${workspaceId}/projects/${projectId}/tasks`, {
      params: cleanParams,
    })
  },
  get: (workspaceId, projectId, taskId) =>
    api.get(`/api/workspace/${workspaceId}/projects/${projectId}/tasks/${taskId}`),
  create: (workspaceId, projectId, payload) =>
    api.post(`/api/workspace/${workspaceId}/projects/${projectId}/tasks`, payload),
  update: (workspaceId, projectId, taskId, payload) =>
    api.put(`/api/workspace/${workspaceId}/projects/${projectId}/tasks/${taskId}`, payload),
  updateStatus: (workspaceId, projectId, taskId, status) =>
    api.patch(`/api/workspace/${workspaceId}/projects/${projectId}/tasks/${taskId}/status`, {
      status,
    }),
  remove: (workspaceId, projectId, taskId) =>
    api.delete(`/api/workspace/${workspaceId}/projects/${projectId}/tasks/${taskId}`),
}

export default api
