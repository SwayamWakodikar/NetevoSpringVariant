import { useState, useEffect, useCallback, useMemo, lazy, Suspense } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Plus, Users, FolderKanban, CheckSquare, FileText, Table2, LogOut,
  Trash2, Edit2, X, Loader2, AlertCircle, Calendar, Search,
  RefreshCw, UserPlus, ChevronRight, ChevronDown, Hash, Layers,
  Home, ArrowUpRight, LayoutList, Columns3, Lock, PanelLeftClose,
  PanelLeftOpen, Check, ChevronsUpDown, Settings, Copy, Keyboard,
  Sun, Moon, Inbox, ArrowUpDown
} from 'lucide-react'
import { useToast } from '../components/Toast'
import { useAuth } from '../context/AuthContext'
import {
  workspaceAPI,
  memberAPI,
  projectAPI,
  taskAPI,
  userAPI,
  getErrorMessage,
} from '../lib/api'
import * as Y from 'yjs'
import { WebsocketProvider } from 'y-websocket'

const CollaborativeEditor = lazy(() => import('../components/CollaborativeEditor'))
const CollaborativeSheet = lazy(() => import('../components/CollaborativeSheet'))

const STATUS_OPTIONS = ['TODO', 'IN_PROGRESS', 'DONE']
const PRIORITY_OPTIONS = ['LOW', 'MEDIUM', 'HIGH']
const ROLE_OPTIONS = ['OWNER', 'ADMIN', 'MEMBER']

const WORKSPACE_COLORS = ['#2563eb', '#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#71717a']
const AVATAR_COLORS = ['#2563eb', '#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#52525b']

function getColorForId(str, palette) {
  if (!str) return palette[0]
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0
  }
  return palette[Math.abs(hash) % palette.length]
}

const STATUS_META = {
  TODO: { label: 'To Do', dot: 'bg-text-muted', className: 'text-text-secondary bg-bg-tertiary border-border-default' },
  IN_PROGRESS: { label: 'In Progress', dot: 'bg-status-orange', className: 'text-status-orange bg-[rgba(246,176,60,0.12)] border-[rgba(246,176,60,0.3)]' },
  DONE: { label: 'Done', dot: 'bg-status-green', className: 'text-status-green bg-[rgba(51,204,133,0.12)] border-[rgba(51,204,133,0.3)]' },
}

const PRIORITY_META = {
  LOW: { label: 'Low', dot: 'bg-accent-primary', className: 'text-accent-hover bg-accent-soft border-[rgba(37,99,235,0.28)]' },
  MEDIUM: { label: 'Medium', dot: 'bg-status-orange', className: 'text-status-orange bg-[rgba(246,176,60,0.1)] border-[rgba(246,176,60,0.25)]' },
  HIGH: { label: 'High', dot: 'bg-status-red', className: 'text-[#f87171] bg-[rgba(220,59,59,0.12)] border-[rgba(220,59,59,0.28)]' },
}

function Modal({ title, onClose, children }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4 animate-[fadeIn_0.15s_ease]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-border-default bg-bg-popover shadow-[0_16px_40px_-12px_rgba(0,0,0,0.75)] animate-[fadeInUp_0.18s_ease_both]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-border-default">
          <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-text-muted hover:text-text-primary hover:bg-bg-elevated"
          >
            <X size={15} />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}

function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-[rgba(220,59,59,0.3)] bg-[rgba(220,59,59,0.06)] p-8 text-center">
      <AlertCircle size={20} className="text-status-red" />
      <p className="text-sm text-text-secondary max-w-md">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-border-default bg-bg-tertiary text-text-primary hover:bg-bg-elevated"
        >
          <RefreshCw size={12} /> Retry
        </button>
      )}
    </div>
  )
}

function LoadingState({ label = 'Loading…' }) {
  return (
    <div className="flex flex-col gap-3 py-6" aria-label={label}>
      <div className="skeleton h-4 w-40" />
      <div className="skeleton h-12 w-full" />
      <div className="skeleton h-12 w-full" />
      <div className="skeleton h-12 w-4/5" />
    </div>
  )
}

function getDueMeta(dueDate, status) {
  if (!dueDate || status === 'DONE') return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(`${dueDate}T00:00:00`)
  const diffDays = Math.round((due - today) / (1000 * 60 * 60 * 24))
  if (diffDays < 0) return { label: `Overdue (${dueDate})`, className: 'text-[#f87171] bg-[rgba(220,59,59,0.12)] border-[rgba(220,59,59,0.3)]' }
  if (diffDays === 0) return { label: 'Due today', className: 'text-status-orange bg-[rgba(246,176,60,0.12)] border-[rgba(246,176,60,0.3)]' }
  return { label: dueDate, className: 'text-text-faint bg-transparent border-transparent' }
}

const PRIORITY_RANK = { HIGH: 0, MEDIUM: 1, LOW: 2 }

export default function DashboardPage() {
  const navigate = useNavigate()
  const { addToast } = useToast()
  const { user, token, logout, updateUser } = useAuth()

  // Workspaces
  const [workspaces, setWorkspaces] = useState([])
  const [wsLoading, setWsLoading] = useState(true)
  const [wsError, setWsError] = useState('')
  const [activeWorkspaceId, setActiveWorkspaceId] = useState(null)
  const [expandedWorkspaces, setExpandedWorkspaces] = useState({})
  const [wsSummaries, setWsSummaries] = useState({})
  const [wsSearch, setWsSearch] = useState('')

  // Projects
  const [projects, setProjects] = useState([])
  const [projLoading, setProjLoading] = useState(false)
  const [projError, setProjError] = useState('')
  const [activeProjectId, setActiveProjectId] = useState(null)
  const [projSearch, setProjSearch] = useState('')
  const [projSummaries, setProjSummaries] = useState({})

  // Members
  const [members, setMembers] = useState([])
  const [membersLoading, setMembersLoading] = useState(false)
  const [membersError, setMembersError] = useState('')
  const [userCache, setUserCache] = useState({})

  // App Preferences (persisted in localStorage)
  const [prefs, setPrefs] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('netevo_prefs') || '{}')
      return {
        defaultTaskView: saved.defaultTaskView === 'board' ? 'board' : 'list',
        defaultProjectTab: ['doc', 'tasks', 'sheet'].includes(saved.defaultProjectTab)
          ? saved.defaultProjectTab
          : 'doc',
        sidebarDefaultOpen: saved.sidebarDefaultOpen !== false,
      }
    } catch {
      return { defaultTaskView: 'list', defaultProjectTab: 'doc', sidebarDefaultOpen: true }
    }
  })

  const updatePref = (key, value) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: value }
      try {
        localStorage.setItem('netevo_prefs', JSON.stringify(next))
      } catch {
        // ignore
      }
      return next
    })
  }

  // Profile form
  const [profileForm, setProfileForm] = useState({ username: '', email: '' })
  const [profileSaving, setProfileSaving] = useState(false)
  const [idCopied, setIdCopied] = useState(false)

  // Multiple Docs & Sheets per project (synced via Yjs room `${projectId}-pages`)
  const [docPages, setDocPages] = useState([])
  const [sheetPages, setSheetPages] = useState([])
  const [activeDocRoomId, setActiveDocRoomId] = useState(null)
  const [activeSheetRoomId, setActiveSheetRoomId] = useState(null)
  const [pagesDocRef, setPagesDocRef] = useState(null)

  useEffect(() => {
    if (!activeWorkspaceId || !activeProjectId || !token) {
      setDocPages([])
      setSheetPages([])
      setActiveDocRoomId(null)
      setActiveSheetRoomId(null)
      setPagesDocRef(null)
      return
    }

    const defaultDoc = {
      id: activeProjectId,
      title: 'Main doc',
    }
    const defaultSheet = { id: `${activeProjectId}-sheet`, title: 'Sheet 1' }

    const doc = new Y.Doc()
    const provider = new WebsocketProvider(
      `ws://localhost:8084/ws/documents/${activeWorkspaceId}`,
      `${activeProjectId}-pages`,
      doc,
      { params: { token }, disableBc: true }
    )
    const yDocs = doc.getArray('docs')
    const ySheets = doc.getArray('sheets')

    const syncPages = () => {
      const extraDocs = yDocs.toArray()
      const extraSheets = ySheets.toArray()
      setDocPages([defaultDoc, ...extraDocs])
      setSheetPages([defaultSheet, ...extraSheets])
    }

    yDocs.observe(syncPages)
    ySheets.observe(syncPages)
    syncPages()
    setActiveDocRoomId(defaultDoc.id)
    setActiveSheetRoomId(defaultSheet.id)
    setPagesDocRef(doc)

    return () => {
      yDocs.unobserve(syncPages)
      ySheets.unobserve(syncPages)
      provider.destroy()
      doc.destroy()
      setPagesDocRef(null)
    }
  }, [activeWorkspaceId, activeProjectId, token])

  const handleAddDocPage = () => {
    setPageTitleInput('')
    setPageModal({ type: 'doc' })
  }

  const handleAddSheetPage = () => {
    setPageTitleInput('')
    setPageModal({ type: 'sheet' })
  }

  const handleSaveNewPage = (e) => {
    e.preventDefault()
    if (!pagesDocRef || !activeProjectId || !pageModal) return
    const title = pageTitleInput.trim()
    if (!title) {
      addToast(`Please enter a ${pageModal.type === 'doc' ? 'document' : 'sheet'} name.`, 'warning')
      return
    }
    if (pageModal.renameId) {
      const arr = pagesDocRef.getArray(pageModal.type === 'doc' ? 'docs' : 'sheets')
      const list = arr.toArray()
      const idx = list.findIndex((p) => p.id === pageModal.renameId)
      if (idx >= 0) {
        arr.delete(idx, 1)
        arr.insert(idx, [{ id: pageModal.renameId, title }])
      }
      addToast(`Renamed to "${title}".`, 'success')
    } else if (pageModal.type === 'doc') {
      const id = `${activeProjectId}-doc-${Date.now().toString(36)}`
      pagesDocRef.getArray('docs').push([{ id, title }])
      setActiveDocRoomId(id)
      setActiveTab('doc')
      addToast(`Created doc "${title}".`, 'success')
    } else {
      const id = `${activeProjectId}-sheet-${Date.now().toString(36)}`
      pagesDocRef.getArray('sheets').push([{ id, title }])
      setActiveSheetRoomId(id)
      setActiveTab('sheet')
      addToast(`Created sheet "${title}".`, 'success')
    }
    setPageModal(null)
    setPageTitleInput('')
  }

  useEffect(() => {
    if (user) {
      setProfileForm({
        username: user.username || '',
        email: user.email || '',
      })
    }
  }, [user])

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    const updateUsername = profileForm.username.trim()
    const updateEmail = profileForm.email.trim()
    if (!updateUsername || !updateEmail) {
      addToast('Username and email are required.', 'warning')
      return
    }
    setProfileSaving(true)
    try {
      const res = await userAPI.updateMe({ updateUsername, updateEmail })
      const updated = res.data
      updateUser(updated)
      setUserCache((prev) => ({ ...prev, [updated.id]: updated }))
      addToast('Profile updated.', 'success')
    } catch (err) {
      addToast(getErrorMessage(err, 'Failed to update profile.'), 'error')
    } finally {
      setProfileSaving(false)
    }
  }

  const handleCopyUserId = async () => {
    if (!user?.id) return
    try {
      await navigator.clipboard.writeText(user.id)
      setIdCopied(true)
      addToast('User ID copied.', 'success')
      setTimeout(() => setIdCopied(false), 1800)
    } catch {
      addToast('Could not copy User ID.', 'error')
    }
  }

  // Tasks
  const [tasks, setTasks] = useState([])
  const [tasksLoading, setTasksLoading] = useState(false)
  const [tasksError, setTasksError] = useState('')
  const [taskStatusFilter, setTaskStatusFilter] = useState('ALL')
  const [taskSearch, setTaskSearch] = useState('')
  const [taskViewMode, setTaskViewMode] = useState('list') // 'list' | 'board'

  // Active view: 'home' | 'my-tasks' | 'projects' | 'tasks' | 'doc' | 'sheet' | 'members' | 'profile'
  const [activeTab, setActiveTab] = useState('home')

  // Chrome UI
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [cmdOpen, setCmdOpen] = useState(false)
  const [cmdQuery, setCmdQuery] = useState('')
  const [cmdActiveIdx, setCmdActiveIdx] = useState(0)
  const [wsMenuOpen, setWsMenuOpen] = useState(false)

  // Theme (dark / light, persisted)
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('netevo_theme') === 'light' ? 'light' : 'dark'
    } catch {
      return 'dark'
    }
  })

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'light') {
      root.classList.add('light')
    } else {
      root.classList.remove('light')
    }
    try {
      localStorage.setItem('netevo_theme', theme)
    } catch {
      // ignore
    }
  }, [theme])

  // Task sorting, quick inline add, drag-and-drop
  const [taskSort, setTaskSort] = useState('default') // 'default' | 'dueDate' | 'priority'
  const [quickTaskTitle, setQuickTaskTitle] = useState('')
  const [dragTaskId, setDragTaskId] = useState(null)
  const [dragOverCol, setDragOverCol] = useState(null)

  // My Tasks across all workspaces/projects
  const [myTasks, setMyTasks] = useState([])
  const [myTasksLoading, setMyTasksLoading] = useState(false)

  // Modals
  const [wsModal, setWsModal] = useState(null)
  const [wsNameInput, setWsNameInput] = useState('')
  const [wsSaving, setWsSaving] = useState(false)

  const [projModal, setProjModal] = useState(null)
  const [projForm, setProjForm] = useState({ name: '', description: '' })
  const [projSaving, setProjSaving] = useState(false)

  const [taskModal, setTaskModal] = useState(null)
  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    priority: 'MEDIUM',
    status: 'TODO',
    dueDate: '',
    assignedTo: '',
  })
  const [taskSaving, setTaskSaving] = useState(false)

  const [memberModalOpen, setMemberModalOpen] = useState(false)
  const [memberForm, setMemberForm] = useState({ username: '', role: 'MEMBER' })
  const [memberSaving, setMemberSaving] = useState(false)

  const [pageModal, setPageModal] = useState(null) // { type: 'doc' | 'sheet' }
  const [pageTitleInput, setPageTitleInput] = useState('')

  const [confirmModal, setConfirmModal] = useState(null) // { title, message, confirmLabel, onConfirm }
  const [confirmBusy, setConfirmBusy] = useState(false)

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) || null
  const activeProject = projects.find((p) => p.id === activeProjectId) || null
  const currentMembership = members.find((m) => m.userId === user?.id) || null
  const currentRole = currentMembership?.role || (activeWorkspace?.ownerId === user?.id ? 'OWNER' : 'MEMBER')
  const canManageWorkspace = currentRole === 'OWNER' || currentRole === 'ADMIN'
  const activeWsColor = activeWorkspace
    ? getColorForId(activeWorkspace.id, WORKSPACE_COLORS)
    : WORKSPACE_COLORS[1]
  const userInitials = (user?.username || user?.email || 'U').slice(0, 2).toUpperCase()

  // JWT expiry warning (fires 5 minutes before exp)
  useEffect(() => {
    if (!token) return
    try {
      const parts = token.split('.')
      if (parts.length !== 3) return
      const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')))
      if (!payload?.exp) return
      const msLeft = payload.exp * 1000 - Date.now()
      const warnDelay = msLeft - 5 * 60 * 1000
      if (msLeft <= 0) {
        addToast('Your session has expired. Please sign in again.', 'warning')
        logout()
        navigate('/login')
        return
      }
      if (warnDelay <= 0) {
        addToast('Your session expires in less than 5 minutes.', 'warning')
        return
      }
      const timer = setTimeout(() => {
        addToast('Your session expires in 5 minutes. Save any changes soon.', 'warning')
      }, warnDelay)
      return () => clearTimeout(timer)
    } catch {
      // ignore malformed token
    }
  }, [token, addToast, logout, navigate])

  // Keyboard shortcuts (Ctrl+K, Ctrl+\, Esc)
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCmdOpen((open) => !open)
        setCmdQuery('')
      } else if ((e.metaKey || e.ctrlKey) && e.key === '\\') {
        e.preventDefault()
        setSidebarOpen((open) => !open)
      } else if (e.key === 'Escape') {
        setCmdOpen(false)
        setWsMenuOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // Seed current user into cache
  useEffect(() => {
    if (user?.id) {
      setUserCache((prev) => ({ ...prev, [user.id]: user }))
    }
  }, [user])

  const resolveUsers = useCallback(
    async (userIds) => {
      const missing = [...new Set(userIds.filter(Boolean))].filter((id) => !userCache[id])
      if (missing.length === 0) return
      const results = await Promise.allSettled(missing.map((id) => userAPI.getById(id)))
      const updates = {}
      results.forEach((res, idx) => {
        if (res.status === 'fulfilled' && res.value?.data) {
          updates[missing[idx]] = res.value.data
        }
      })
      if (Object.keys(updates).length > 0) {
        setUserCache((prev) => ({ ...prev, ...updates }))
      }
    },
    [userCache]
  )

  const getUserLabel = (userId) => {
    if (!userId) return 'Unassigned'
    const u = userCache[userId]
    return u ? u.username || u.email : `${userId.slice(0, 8)}…`
  }

  const getUserInitials = (userId) => {
    if (!userId) return '—'
    const u = userCache[userId]
    return (u?.username || u?.email || userId).slice(0, 2).toUpperCase()
  }

  // ── Data loaders ──
  const loadWorkspaces = useCallback(async () => {
    setWsLoading(true)
    setWsError('')
    try {
      const res = await workspaceAPI.list()
      const list = Array.isArray(res.data) ? res.data : []
      setWorkspaces(list)
      setActiveWorkspaceId((prev) => {
        const nextId = prev && list.some((w) => w.id === prev) ? prev : list[0]?.id || null
        if (nextId) setExpandedWorkspaces((exp) => ({ ...exp, [nextId]: true }))
        return nextId
      })
    } catch (err) {
      setWsError(getErrorMessage(err, 'Failed to load workspaces.'))
    } finally {
      setWsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadWorkspaces()
  }, [loadWorkspaces])

  const loadWorkspaceSummaries = useCallback(async (wsList) => {
    if (!wsList?.length) return
    const loadingPatch = {}
    wsList.forEach((ws) => {
      loadingPatch[ws.id] = { loading: true, projectCount: 0, memberCount: 0, projects: [] }
    })
    setWsSummaries((prev) => ({ ...loadingPatch, ...prev }))

    await Promise.allSettled(
      wsList.map(async (ws) => {
        try {
          const [projRes, memRes] = await Promise.all([
            projectAPI.list(ws.id),
            memberAPI.list(ws.id),
          ])
          const projList = Array.isArray(projRes.data) ? projRes.data : []
          const memList = Array.isArray(memRes.data) ? memRes.data : []
          setWsSummaries((prev) => ({
            ...prev,
            [ws.id]: {
              loading: false,
              projectCount: projList.length,
              memberCount: memList.length,
              projects: projList,
            },
          }))
        } catch {
          setWsSummaries((prev) => ({
            ...prev,
            [ws.id]: { loading: false, error: true, projectCount: 0, memberCount: 0, projects: [] },
          }))
        }
      })
    )
  }, [])

  useEffect(() => {
    if (workspaces.length > 0 && activeTab === 'home') {
      loadWorkspaceSummaries(workspaces)
    }
  }, [workspaces, activeTab, loadWorkspaceSummaries])

  const loadProjects = useCallback(async (workspaceId) => {
    if (!workspaceId) {
      setProjects([])
      setActiveProjectId(null)
      return
    }
    setProjLoading(true)
    setProjError('')
    try {
      const res = await projectAPI.list(workspaceId)
      const list = Array.isArray(res.data) ? res.data : []
      setProjects(list)
      setActiveProjectId((prev) =>
        prev && list.some((p) => p.id === prev) ? prev : list[0]?.id || null
      )
    } catch (err) {
      setProjError(getErrorMessage(err, 'Failed to load projects.'))
      setProjects([])
      setActiveProjectId(null)
    } finally {
      setProjLoading(false)
    }
  }, [])

  const loadProjectSummaries = useCallback(async (workspaceId, projList) => {
    if (!workspaceId || !projList?.length) return
    await Promise.allSettled(
      projList.map(async (proj) => {
        try {
          const res = await taskAPI.list(workspaceId, proj.id)
          const list = Array.isArray(res.data) ? res.data : []
          setProjSummaries((prev) => ({
            ...prev,
            [proj.id]: {
              total: list.length,
              todo: list.filter((t) => t.status === 'TODO').length,
              inProgress: list.filter((t) => t.status === 'IN_PROGRESS').length,
              done: list.filter((t) => t.status === 'DONE').length,
            },
          }))
        } catch {
          setProjSummaries((prev) => ({ ...prev, [proj.id]: { error: true } }))
        }
      })
    )
  }, [])

  useEffect(() => {
    if (activeWorkspaceId && projects.length > 0) {
      loadProjectSummaries(activeWorkspaceId, projects)
    }
  }, [activeWorkspaceId, projects, loadProjectSummaries])

  const loadMembers = useCallback(
    async (workspaceId) => {
      if (!workspaceId) {
        setMembers([])
        return
      }
      setMembersLoading(true)
      setMembersError('')
      try {
        const res = await memberAPI.list(workspaceId)
        const list = Array.isArray(res.data) ? res.data : []
        setMembers(list)
        resolveUsers(list.map((m) => m.userId))
      } catch (err) {
        setMembersError(getErrorMessage(err, 'Failed to load members.'))
        setMembers([])
      } finally {
        setMembersLoading(false)
      }
    },
    [resolveUsers]
  )

  useEffect(() => {
    if (activeWorkspaceId) {
      loadProjects(activeWorkspaceId)
      loadMembers(activeWorkspaceId)
    } else {
      setProjects([])
      setActiveProjectId(null)
      setMembers([])
    }
  }, [activeWorkspaceId, loadProjects, loadMembers])

  const loadTasks = useCallback(
    async (workspaceId, projectId, statusFilter) => {
      if (!workspaceId || !projectId) {
        setTasks([])
        return
      }
      setTasksLoading(true)
      setTasksError('')
      try {
        const params = statusFilter && statusFilter !== 'ALL' ? { status: statusFilter } : {}
        const res = await taskAPI.list(workspaceId, projectId, params)
        const list = Array.isArray(res.data) ? res.data : []
        setTasks(list)
        resolveUsers(list.flatMap((t) => [t.assignedTo, t.createdBy]))
      } catch (err) {
        setTasksError(getErrorMessage(err, 'Failed to load tasks.'))
        setTasks([])
      } finally {
        setTasksLoading(false)
      }
    },
    [resolveUsers]
  )

  useEffect(() => {
    if (activeWorkspaceId && activeProjectId) {
      loadTasks(activeWorkspaceId, activeProjectId, taskStatusFilter)
    } else {
      setTasks([])
    }
  }, [activeWorkspaceId, activeProjectId, taskStatusFilter, loadTasks])

  // Computed filters
  const filteredWorkspaces = useMemo(() => {
    const q = wsSearch.trim().toLowerCase()
    return q ? workspaces.filter((w) => w.workspaceName?.toLowerCase().includes(q)) : workspaces
  }, [workspaces, wsSearch])

  const filteredProjects = useMemo(() => {
    const q = projSearch.trim().toLowerCase()
    return q
      ? projects.filter(
          (p) =>
            p.name?.toLowerCase().includes(q) ||
            p.description?.toLowerCase().includes(q)
        )
      : projects
  }, [projects, projSearch])

  const filteredTasks = useMemo(() => {
    const q = taskSearch.trim().toLowerCase()
    const base = q
      ? tasks.filter(
          (t) =>
            t.title?.toLowerCase().includes(q) ||
            t.description?.toLowerCase().includes(q)
        )
      : [...tasks]

    if (taskSort === 'dueDate') {
      base.sort((a, b) => {
        if (!a.dueDate && !b.dueDate) return 0
        if (!a.dueDate) return 1
        if (!b.dueDate) return -1
        return a.dueDate.localeCompare(b.dueDate)
      })
    } else if (taskSort === 'priority') {
      base.sort((a, b) => (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9))
    }
    return base
  }, [tasks, taskSearch, taskSort])

  // Load all tasks assigned to current user across all workspaces
  const loadMyTasks = useCallback(async () => {
    if (!user?.id || workspaces.length === 0) {
      setMyTasks([])
      return
    }
    setMyTasksLoading(true)
    try {
      const collected = []
      await Promise.allSettled(
        workspaces.map(async (ws) => {
          const pRes = await projectAPI.list(ws.id)
          const pList = Array.isArray(pRes.data) ? pRes.data : []
          await Promise.allSettled(
            pList.map(async (proj) => {
              const tRes = await taskAPI.list(ws.id, proj.id, { assignedTo: user.id })
              const tList = Array.isArray(tRes.data) ? tRes.data : []
              tList.forEach((t) =>
                collected.push({
                  ...t,
                  workspaceId: ws.id,
                  workspaceName: ws.workspaceName,
                  projectId: proj.id,
                  projectName: proj.name,
                })
              )
            })
          )
        })
      )
      setMyTasks(collected)
    } finally {
      setMyTasksLoading(false)
    }
  }, [user?.id, workspaces])

  useEffect(() => {
    if (activeTab === 'my-tasks') {
      loadMyTasks()
    }
  }, [activeTab, loadMyTasks])

  const handleQuickAddTask = async (e) => {
    e.preventDefault()
    const title = quickTaskTitle.trim()
    if (!title || !activeWorkspaceId || !activeProjectId) return
    setQuickTaskTitle('')
    try {
      await taskAPI.create(activeWorkspaceId, activeProjectId, {
        title,
        priority: 'MEDIUM',
        assignedTo: user?.id || null,
      })
      addToast('Task added.', 'success')
      loadTasks(activeWorkspaceId, activeProjectId, taskStatusFilter)
      loadProjectSummaries(activeWorkspaceId, projects)
    } catch (err) {
      addToast(getErrorMessage(err, 'Failed to add task.'), 'error')
    }
  }

  const handleRenameDocOrSheet = (type, page) => {
    if (!pagesDocRef || page.id === activeProjectId || page.id === `${activeProjectId}-sheet`) return
    setPageTitleInput(page.title)
    setPageModal({ type, renameId: page.id })
  }

  const handleDeleteDocOrSheet = (type, page) => {
    if (!pagesDocRef || page.id === activeProjectId || page.id === `${activeProjectId}-sheet`) return
    setConfirmModal({
      title: `Delete ${type === 'doc' ? 'document' : 'sheet'}`,
      message: `Remove "${page.title}" from this project?`,
      confirmLabel: 'Delete',
      onConfirm: async () => {
        const arr = pagesDocRef.getArray(type === 'doc' ? 'docs' : 'sheets')
        const idx = arr.toArray().findIndex((p) => p.id === page.id)
        if (idx >= 0) arr.delete(idx, 1)
        if (type === 'doc' && activeDocRoomId === page.id) setActiveDocRoomId(activeProjectId)
        if (type === 'sheet' && activeSheetRoomId === page.id) setActiveSheetRoomId(`${activeProjectId}-sheet`)
        addToast(`Deleted "${page.title}".`, 'success')
      },
    })
  }

  const globalTotals = useMemo(() => {
    let totalProjects = 0
    let totalMembers = 0
    workspaces.forEach((ws) => {
      const s = wsSummaries[ws.id]
      if (s && !s.loading && !s.error) {
        totalProjects += s.projectCount
        totalMembers += s.memberCount
      }
    })
    return { totalWorkspaces: workspaces.length, totalProjects, totalMembers }
  }, [workspaces, wsSummaries])

  // ── Handlers ──
  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const openCreateWorkspace = () => {
    setWsNameInput('')
    setWsModal({ mode: 'create' })
  }

  const openRenameWorkspace = (ws) => {
    setWsNameInput(ws.workspaceName)
    setWsModal({ mode: 'rename', workspace: ws })
  }

  const handleSaveWorkspace = async (e) => {
    e.preventDefault()
    const name = wsNameInput.trim()
    if (!name) return addToast('Workspace name is required.', 'warning')
    setWsSaving(true)
    try {
      if (wsModal.mode === 'create') {
        const res = await workspaceAPI.create({ workspaceName: name })
        setWorkspaces((prev) => [...prev, res.data])
        setActiveWorkspaceId(res.data.id)
        setExpandedWorkspaces((exp) => ({ ...exp, [res.data.id]: true }))
        setActiveTab('projects')
        addToast('Workspace created.', 'success')
      } else {
        const res = await workspaceAPI.rename(wsModal.workspace.id, { workspaceName: name })
        setWorkspaces((prev) => prev.map((w) => (w.id === wsModal.workspace.id ? res.data : w)))
        addToast('Workspace renamed.', 'success')
      }
      setWsModal(null)
    } catch (err) {
      addToast(getErrorMessage(err, 'Failed to save workspace.'), 'error')
    } finally {
      setWsSaving(false)
    }
  }

  const handleDeleteWorkspace = (ws) => {
    setConfirmModal({
      title: 'Delete workspace',
      message: `Are you sure you want to delete "${ws.workspaceName}"? All projects, tasks, and membership data inside it will be permanently removed.`,
      confirmLabel: 'Delete workspace',
      onConfirm: async () => {
        try {
          await workspaceAPI.remove(ws.id)
          const remaining = workspaces.filter((w) => w.id !== ws.id)
          setWorkspaces(remaining)
          if (activeWorkspaceId === ws.id) setActiveWorkspaceId(remaining[0]?.id || null)
          addToast('Workspace deleted.', 'success')
        } catch (err) {
          addToast(getErrorMessage(err, 'Failed to delete workspace.'), 'error')
        }
      },
    })
  }

  const openCreateProject = () => {
    setProjForm({ name: '', description: '' })
    setProjModal({ mode: 'create' })
  }

  const openEditProject = (proj) => {
    setProjForm({ name: proj.name || '', description: proj.description || '' })
    setProjModal({ mode: 'edit', project: proj })
  }

  const handleSaveProject = async (e) => {
    e.preventDefault()
    if (!activeWorkspaceId) return
    const name = projForm.name.trim()
    if (!name) return addToast('Project name is required.', 'warning')
    setProjSaving(true)
    try {
      if (projModal.mode === 'create') {
        const res = await projectAPI.create(activeWorkspaceId, {
          name,
          description: projForm.description.trim(),
        })
        setProjects((prev) => [...prev, res.data])
        setActiveProjectId(res.data.id)
        setExpandedWorkspaces((exp) => ({ ...exp, [activeWorkspaceId]: true }))
        setActiveTab('doc')
        addToast('Project created.', 'success')
      } else {
        const res = await projectAPI.update(activeWorkspaceId, projModal.project.id, {
          name,
          description: projForm.description.trim(),
        })
        setProjects((prev) => prev.map((p) => (p.id === projModal.project.id ? res.data : p)))
        addToast('Project updated.', 'success')
      }
      setProjModal(null)
    } catch (err) {
      addToast(getErrorMessage(err, 'Failed to save project.'), 'error')
    } finally {
      setProjSaving(false)
    }
  }

  const handleDeleteProject = (proj) => {
    if (!activeWorkspaceId) return
    setConfirmModal({
      title: 'Delete project',
      message: `Are you sure you want to delete "${proj.name}"? Tasks inside this project will be permanently removed.`,
      confirmLabel: 'Delete project',
      onConfirm: async () => {
        try {
          await projectAPI.remove(activeWorkspaceId, proj.id)
          const remaining = projects.filter((p) => p.id !== proj.id)
          setProjects(remaining)
          if (activeProjectId === proj.id) setActiveProjectId(remaining[0]?.id || null)
          addToast('Project deleted.', 'success')
        } catch (err) {
          addToast(getErrorMessage(err, 'Failed to delete project.'), 'error')
        }
      },
    })
  }

  const openCreateTask = () => {
    setTaskForm({
      title: '',
      description: '',
      priority: 'MEDIUM',
      status: 'TODO',
      dueDate: '',
      assignedTo: '',
    })
    setTaskModal({ mode: 'create' })
  }

  const openEditTask = (task) => {
    setTaskForm({
      title: task.title || '',
      description: task.description || '',
      priority: task.priority || 'MEDIUM',
      status: task.status || 'TODO',
      dueDate: task.dueDate || '',
      assignedTo: task.assignedTo || '',
    })
    setTaskModal({ mode: 'edit', task })
  }

  const handleSaveTask = async (e) => {
    e.preventDefault()
    if (!activeWorkspaceId || !activeProjectId) return
    const title = taskForm.title.trim()
    if (!title) return addToast('Task title is required.', 'warning')
    setTaskSaving(true)
    try {
      if (taskModal.mode === 'create') {
        await taskAPI.create(activeWorkspaceId, activeProjectId, {
          title,
          description: taskForm.description.trim() || null,
          priority: taskForm.priority,
          dueDate: taskForm.dueDate || null,
          assignedTo: taskForm.assignedTo || null,
        })
        addToast('Task created.', 'success')
      } else {
        const isAssignee = taskModal.task.assignedTo === user?.id
        const payload = {
          title,
          description: taskForm.description.trim() || null,
          priority: taskForm.priority,
          dueDate: taskForm.dueDate || null,
          assignedTo: taskForm.assignedTo || null,
        }
        if (isAssignee) payload.status = taskForm.status
        await taskAPI.update(activeWorkspaceId, activeProjectId, taskModal.task.id, payload)
        addToast('Task updated.', 'success')
      }
      setTaskModal(null)
      loadTasks(activeWorkspaceId, activeProjectId, taskStatusFilter)
      loadProjectSummaries(activeWorkspaceId, projects)
    } catch (err) {
      addToast(getErrorMessage(err, 'Failed to save task.'), 'error')
    } finally {
      setTaskSaving(false)
    }
  }

  const handleTaskStatusChange = async (task, newStatus) => {
    if (!activeWorkspaceId || !activeProjectId) return
    try {
      await taskAPI.updateStatus(activeWorkspaceId, activeProjectId, task.id, newStatus)
      addToast('Task status updated.', 'success')
      loadTasks(activeWorkspaceId, activeProjectId, taskStatusFilter)
      loadProjectSummaries(activeWorkspaceId, projects)
    } catch (err) {
      addToast(getErrorMessage(err, 'Failed to update task status.'), 'error')
    }
  }

  const handleDeleteTask = (task) => {
    if (!activeWorkspaceId || !activeProjectId) return
    setConfirmModal({
      title: 'Delete task',
      message: `Are you sure you want to delete "${task.title}"? This action cannot be undone.`,
      confirmLabel: 'Delete task',
      onConfirm: async () => {
        try {
          await taskAPI.remove(activeWorkspaceId, activeProjectId, task.id)
          setTasks((prev) => prev.filter((t) => t.id !== task.id))
          addToast('Task deleted.', 'success')
          loadProjectSummaries(activeWorkspaceId, projects)
        } catch (err) {
          addToast(getErrorMessage(err, 'Failed to delete task.'), 'error')
        }
      },
    })
  }

  const handleAddMember = async (e) => {
    e.preventDefault()
    if (!activeWorkspaceId) return
    const username = memberForm.username.trim()
    if (!username) return addToast('Username is required.', 'warning')
    setMemberSaving(true)
    try {
      const userRes = await userAPI.getByUsername(username)
      const targetUser = userRes.data
      await memberAPI.add(activeWorkspaceId, { userId: targetUser.id, role: memberForm.role })
      setUserCache((prev) => ({ ...prev, [targetUser.id]: targetUser }))
      setMemberModalOpen(false)
      setMemberForm({ username: '', role: 'MEMBER' })
      addToast(`Added ${targetUser.username}.`, 'success')
      loadMembers(activeWorkspaceId)
    } catch (err) {
      addToast(getErrorMessage(err, 'Failed to add member.'), 'error')
    } finally {
      setMemberSaving(false)
    }
  }

  const handleUpdateMemberRole = async (member, newRole) => {
    if (!activeWorkspaceId) return
    try {
      await memberAPI.updateRole(activeWorkspaceId, member.userId, { role: newRole })
      setMembers((prev) =>
        prev.map((m) => (m.userId === member.userId ? { ...m, role: newRole } : m))
      )
      addToast('Member role updated.', 'success')
    } catch (err) {
      addToast(getErrorMessage(err, 'Failed to update member role.'), 'error')
    }
  }

  const handleRemoveMember = (member) => {
    if (!activeWorkspaceId) return
    setConfirmModal({
      title: 'Remove member',
      message: `Remove ${getUserLabel(member.userId)} from this workspace? They will lose access to its projects, docs, and sheets.`,
      confirmLabel: 'Remove member',
      onConfirm: async () => {
        try {
          await memberAPI.remove(activeWorkspaceId, member.userId)
          setMembers((prev) => prev.filter((m) => m.userId !== member.userId))
          addToast('Member removed.', 'success')
        } catch (err) {
          addToast(getErrorMessage(err, 'Failed to remove member.'), 'error')
        }
      },
    })
  }

  const showMiddlePane =
    sidebarOpen &&
    activeWorkspace &&
    activeTab !== 'home' &&
    activeTab !== 'my-tasks' &&
    activeTab !== 'members' &&
    activeTab !== 'profile'

  return (
    <div className="flex h-screen bg-bg-primary text-text-primary overflow-hidden">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 backdrop-blur-xs md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ══════════════════════════════════════════════════
          PANE 1 — LEFT NAVIGATION SIDEBAR (exact 3-pane)
          ══════════════════════════════════════════════════ */}
      <aside
        className={`shrink-0 border-border-muted bg-bg-primary flex flex-col select-none transition-all duration-200 overflow-hidden z-40 fixed inset-y-0 left-0 md:static ${
          sidebarOpen ? 'w-[228px] border-r translate-x-0' : 'w-0 border-r-0 -translate-x-full md:translate-x-0'
        }`}
      >
        {/* Workspace Switcher */}
        <div className="relative px-3 py-2.5 border-b border-border-muted">
          <button
            type="button"
            onClick={() => setWsMenuOpen((o) => !o)}
            className="w-full flex items-center justify-between gap-2 px-1.5 py-1 rounded-md hover:bg-bg-tertiary transition-colors text-left"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-md bg-accent-primary text-accent-fg flex items-center justify-center shrink-0">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <path d="M4 4L12 8L20 4V16L12 20L4 16V4Z" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
                  <path d="M12 8V20" stroke="currentColor" strokeWidth="2.4" />
                </svg>
              </div>
              <div className="min-w-0">
                <p className="text-[0.8125rem] font-semibold text-text-primary truncate leading-tight">
                  {activeWorkspace ? activeWorkspace.workspaceName : 'Netevo'}
                </p>
                <p className="text-[11px] text-text-faint truncate leading-tight">
                  {members.length > 0 ? `${members.length} members` : 'Workspace'}
                </p>
              </div>
            </div>
            <ChevronsUpDown size={13} className="text-text-faint shrink-0" />
          </button>

          {/* Switcher popover */}
          {wsMenuOpen && (
            <div className="absolute left-2 right-2 top-[54px] z-40 rounded-lg border border-border-default bg-bg-popover shadow-[0_16px_40px_-12px_rgba(0,0,0,0.75)] p-1.5 flex flex-col gap-0.5">
              <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-text-faint">
                Workspaces
              </p>
              {workspaces.map((ws) => (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => {
                    setActiveWorkspaceId(ws.id)
                    setExpandedWorkspaces((exp) => ({ ...exp, [ws.id]: true }))
                    setActiveTab('projects')
                    setWsMenuOpen(false)
                  }}
                  className={`flex items-center gap-2 px-2 py-1.5 rounded-md text-xs text-left ${
                    ws.id === activeWorkspaceId
                      ? 'bg-accent-soft text-text-primary font-medium'
                      : 'text-text-secondary hover:bg-bg-elevated'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-sm shrink-0"
                    style={{ backgroundColor: getColorForId(ws.id, WORKSPACE_COLORS) }}
                  />
                  <span className="truncate flex-1">{ws.workspaceName}</span>
                  {ws.id === activeWorkspaceId && <Check size={12} className="text-accent-primary" />}
                </button>
              ))}
              <div className="h-px bg-border-muted my-1" />
              <button
                type="button"
                onClick={() => {
                  setWsMenuOpen(false)
                  openCreateWorkspace()
                }}
                className="flex items-center gap-2 px-2 py-1.5 rounded-md text-xs text-text-secondary hover:bg-bg-elevated"
              >
                <Plus size={12} /> New workspace
              </button>
            </div>
          )}
        </div>

        {/* Nav items */}
        <div className="flex-1 overflow-y-auto px-2 py-2.5 flex flex-col gap-4">
          {/* Primary actions */}
          <div className="flex flex-col gap-0.5">
            <button
              type="button"
              onClick={() => {
                setCmdOpen(true)
                setCmdQuery('')
              }}
              className="flex items-center justify-between px-2 py-1.5 rounded-md text-[0.8125rem] text-text-secondary hover:bg-bg-tertiary hover:text-text-primary"
            >
              <span className="flex items-center gap-2.5">
                <Search size={14} className="text-text-muted" /> Search
              </span>
              <span className="kbd">Ctrl+K</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className={`flex items-center gap-2.5 px-2 py-1.5 rounded-md text-[0.8125rem] ${
                activeTab === 'home'
                  ? 'bg-accent-soft text-text-primary font-medium'
                  : 'text-text-secondary hover:bg-bg-tertiary hover:text-text-primary'
              }`}
            >
              <Home size={14} className={activeTab === 'home' ? 'text-accent-primary' : 'text-text-muted'} />
              Home
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('my-tasks')}
              className={`flex items-center gap-2.5 px-2 py-1.5 rounded-md text-[0.8125rem] ${
                activeTab === 'my-tasks'
                  ? 'bg-accent-soft text-text-primary font-medium'
                  : 'text-text-secondary hover:bg-bg-tertiary hover:text-text-primary'
              }`}
            >
              <Inbox size={14} className={activeTab === 'my-tasks' ? 'text-accent-primary' : 'text-text-muted'} />
              My Tasks
            </button>
            {activeWorkspace && (
              <button
                type="button"
                onClick={openCreateProject}
                className="flex items-center gap-2.5 px-2 py-1.5 rounded-md text-[0.8125rem] text-text-secondary hover:bg-bg-tertiary hover:text-text-primary"
              >
                <Plus size={14} className="text-text-muted" /> New project
              </button>
            )}
          </div>

          {/* Workspaces tree */}
          <div>
            <div className="flex items-center justify-between px-2 mb-1">
              <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-text-faint">
                Workspaces
              </span>
              <button
                type="button"
                onClick={openCreateWorkspace}
                className="text-text-faint hover:text-text-primary"
                title="New workspace"
              >
                <Plus size={12} />
              </button>
            </div>

            {wsLoading ? (
              <p className="px-2 py-1.5 text-[11px] text-text-faint">Loading…</p>
            ) : wsError ? (
              <p className="px-2 py-1.5 text-[11px] text-status-red">{wsError}</p>
            ) : workspaces.length === 0 ? (
              <p className="px-2 py-1.5 text-[11px] text-text-faint">No workspaces yet</p>
            ) : (
              <div className="flex flex-col gap-0.5">
                {workspaces.map((ws) => {
                  const isActive = ws.id === activeWorkspaceId
                  const isExpanded = isActive && expandedWorkspaces[ws.id] !== false
                  const dotColor = getColorForId(ws.id, WORKSPACE_COLORS)
                  return (
                    <div key={ws.id}>
                      <div
                        onClick={() => {
                          if (isActive && activeTab !== 'home' && activeTab !== 'members') {
                            setExpandedWorkspaces((exp) => ({ ...exp, [ws.id]: !isExpanded }))
                          } else {
                            setActiveWorkspaceId(ws.id)
                            setExpandedWorkspaces((exp) => ({ ...exp, [ws.id]: true }))
                            setActiveTab('projects')
                          }
                        }}
                        className={`group flex items-center justify-between px-1.5 py-1.5 rounded-md text-[0.8125rem] cursor-pointer ${
                          isActive && activeTab === 'projects'
                            ? 'bg-bg-tertiary text-text-primary font-medium'
                            : 'text-text-secondary hover:bg-bg-tertiary hover:text-text-primary'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          {isExpanded ? (
                            <ChevronDown size={12} className="text-text-faint shrink-0" />
                          ) : (
                            <ChevronRight size={12} className="text-text-faint shrink-0" />
                          )}
                          <span
                            className="w-2 h-2 rounded-sm shrink-0"
                            style={{ backgroundColor: dotColor }}
                          />
                          <span className="truncate">{ws.workspaceName}</span>
                        </div>
                        {canManageWorkspace && (
                          <div className="hidden group-hover:flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                openRenameWorkspace(ws)
                              }}
                              className="p-0.5 rounded hover:bg-bg-elevated text-text-faint hover:text-text-primary"
                            >
                              <Edit2 size={11} />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleDeleteWorkspace(ws)
                              }}
                              className="p-0.5 rounded hover:bg-[rgba(220,59,59,0.2)] text-text-faint hover:text-status-red"
                            >
                              <Trash2 size={11} />
                            </button>
                          </div>
                        )}
                      </div>

                      {isExpanded && (
                        <div className="ml-4 pl-2 border-l border-border-muted my-0.5 flex flex-col gap-0.5">
                          {projects.length === 0 ? (
                            <button
                              type="button"
                              onClick={openCreateProject}
                              className="px-2 py-1 text-left text-[11px] text-text-faint hover:text-text-secondary"
                            >
                              + Add project
                            </button>
                          ) : (
                            projects.map((proj) => {
                              const isProjActive =
                                proj.id === activeProjectId &&
                                (activeTab === 'tasks' || activeTab === 'doc' || activeTab === 'sheet')
                              return (
                                <button
                                  key={proj.id}
                                  type="button"
                                  onClick={() => {
                                    setActiveProjectId(proj.id)
                                    if (activeTab === 'home' || activeTab === 'members' || activeTab === 'projects') {
                                      setActiveTab('doc')
                                    }
                                  }}
                                  className={`flex items-center gap-2 px-2 py-1 rounded-md text-[0.78125rem] text-left truncate ${
                                    isProjActive
                                      ? 'bg-accent-soft text-text-primary font-medium'
                                      : 'text-text-muted hover:bg-bg-tertiary hover:text-text-primary'
                                  }`}
                                >
                                  <FileText size={12} className={isProjActive ? 'text-accent-primary shrink-0' : 'text-text-faint shrink-0'} />
                                  <span className="truncate">{proj.name}</span>
                                </button>
                              )
                            })
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer links + user */}
        <div className="border-t border-border-muted p-2 flex flex-col gap-1">
          {activeWorkspace && (
            <button
              type="button"
              onClick={() => setActiveTab('members')}
              className={`flex items-center justify-between px-2 py-1.5 rounded-md text-[0.8125rem] ${
                activeTab === 'members'
                  ? 'bg-accent-soft text-text-primary font-medium'
                  : 'text-text-muted hover:bg-bg-tertiary hover:text-text-primary'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Users size={14} /> Members
              </span>
              <span className="text-[11px] text-text-faint">{members.length}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`flex items-center gap-2.5 px-2 py-1.5 rounded-md text-[0.8125rem] ${
              activeTab === 'profile'
                ? 'bg-accent-soft text-text-primary font-medium'
                : 'text-text-muted hover:bg-bg-tertiary hover:text-text-primary'
            }`}
          >
            <Settings size={14} /> Settings
          </button>
          <div
            onClick={() => setActiveTab('profile')}
            className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-md hover:bg-bg-tertiary cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div
                className="w-6 h-6 rounded-full text-[10px] font-bold text-accent-fg flex items-center justify-center shrink-0"
                style={{ backgroundColor: getColorForId(user?.id || user?.username, AVATAR_COLORS) }}
              >
                {userInitials}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-text-primary truncate leading-tight">
                  {user?.username || 'User'}
                </p>
                <p className="text-[10px] text-text-faint truncate leading-tight">
                  {user?.email || ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                handleLogout()
              }}
              title="Sign out"
              className="p-1 rounded text-text-faint hover:text-status-red"
            >
              <LogOut size={13} />
            </button>
          </div>
        </div>
      </aside>

      {/* ══════════════════════════════════════════════════
          PANE 2 — MIDDLE PROJECTS LIST PANE (exact 3-pane)
          ══════════════════════════════════════════════════ */}
      {showMiddlePane && (
        <section className="hidden lg:flex w-[300px] shrink-0 border-r border-border-muted bg-bg-primary flex-col overflow-hidden">
          {/* Header */}
          <div className="h-12 px-4 flex items-center justify-between border-b border-border-muted shrink-0">
            <h2 className="text-[0.875rem] font-semibold text-text-primary">All projects</h2>
            <button
              type="button"
              onClick={openCreateProject}
              className="inline-flex items-center gap-1 text-xs font-medium text-text-muted hover:text-text-primary"
            >
              <Plus size={13} /> New
            </button>
          </div>

          {/* Search */}
          <div className="px-3 py-2.5 border-b border-border-muted shrink-0">
            <div className="relative flex items-center">
              <Search size={13} className="absolute left-2.5 text-text-faint pointer-events-none" />
              <input
                type="text"
                value={projSearch}
                onChange={(e) => setProjSearch(e.target.value)}
                placeholder="Filter projects…"
                className="w-full bg-bg-tertiary border border-border-default rounded-md pl-8 pr-2.5 py-1.5 text-xs text-text-primary placeholder:text-text-faint focus:border-accent-primary focus:outline-none"
              />
            </div>
          </div>

          {/* Stacked project list */}
          <div className="flex-1 overflow-y-auto divide-y divide-border-muted">
            {projLoading ? (
              <LoadingState label="Loading projects…" />
            ) : projError ? (
              <div className="p-4 text-xs text-status-red">{projError}</div>
            ) : filteredProjects.length === 0 ? (
              <div className="p-6 text-center text-xs text-text-faint">
                {projSearch ? 'No matching projects.' : 'No projects yet.'}
              </div>
            ) : (
              filteredProjects.map((proj) => {
                const isSelected = proj.id === activeProjectId && activeTab !== 'projects'
                const pSum = projSummaries[proj.id]
                const initials = (proj.name || 'P').slice(0, 2).toUpperCase()
                const badgeBg = getColorForId(proj.id, AVATAR_COLORS)
                return (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => {
                      setActiveProjectId(proj.id)
                      if (activeTab === 'projects') setActiveTab('doc')
                    }}
                    className={`w-full text-left px-4 py-3.5 transition-colors flex flex-col gap-1.5 border-l-2 ${
                      isSelected
                        ? 'bg-accent-soft border-l-accent-primary'
                        : 'border-l-transparent hover:bg-bg-secondary'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <FileText
                        size={14}
                        className={`mt-0.5 shrink-0 ${isSelected ? 'text-accent-hover' : 'text-text-faint'}`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[0.8125rem] font-semibold text-text-primary truncate leading-snug">
                          {proj.name}
                        </p>
                        <p className="text-xs text-text-muted line-clamp-2 mt-0.5 leading-relaxed">
                          {proj.description || 'Collaborative project workspace.'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pl-6 pt-1">
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-text-faint">
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: activeWsColor }}
                        />
                        <span>{activeWorkspace.workspaceName}</span>
                        {pSum && !pSum.error && (
                          <>
                            <span>·</span>
                            <span>{pSum.total} tasks</span>
                          </>
                        )}
                      </span>
                      <span
                        className="w-5 h-5 rounded-full text-[9px] font-bold text-accent-fg flex items-center justify-center shrink-0"
                        style={{ backgroundColor: badgeBg }}
                      >
                        {initials}
                      </span>
                    </div>
                  </button>
                )
              })
            )}
          </div>

          <div className="px-4 py-2 border-t border-border-muted text-[11px] text-text-faint shrink-0">
            Showing {filteredProjects.length} of {projects.length}
          </div>
        </section>
      )}

      {/* ══════════════════════════════════════════════════
          PANE 3 — MAIN CONTENT / EDITOR CANVAS
          ══════════════════════════════════════════════════ */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden bg-bg-primary">
        {/* Global Topbar (matching reference banner) */}
        <header className="h-12 shrink-0 px-4 border-b border-border-muted bg-bg-primary flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setSidebarOpen((o) => !o)}
              title={sidebarOpen ? 'Toggle sidebar (Ctrl+\\)' : 'Show sidebar (Ctrl+\\)'}
              className="p-1.5 rounded-md text-text-muted hover:text-text-primary hover:bg-bg-tertiary shrink-0"
            >
              {sidebarOpen ? <PanelLeftClose size={15} /> : <PanelLeftOpen size={15} />}
            </button>

            <button
              type="button"
              onClick={() => {
                setCmdOpen(true)
                setCmdQuery('')
              }}
              className="flex items-center justify-between gap-3 w-full max-w-md px-3 py-1.5 rounded-md border border-border-default bg-bg-tertiary text-xs text-text-muted hover:border-[#363b49] hover:text-text-secondary"
            >
              <span className="flex items-center gap-2 truncate">
                <Search size={13} className="shrink-0" />
                <span className="truncate">Search workspaces, projects, commands…</span>
              </span>
              <span className="kbd shrink-0">Ctrl+K</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="p-1.5 rounded-md text-text-muted hover:text-text-primary hover:bg-bg-tertiary"
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            {activeWorkspace && (
              <button
                type="button"
                onClick={() => setActiveTab('members')}
                title="Workspace members"
                className="p-1.5 rounded-md text-text-muted hover:text-text-primary hover:bg-bg-tertiary"
              >
                <Users size={15} />
              </button>
            )}
          </div>
        </header>

        {/* Sub-Header (breadcrumb + member stack + mode switcher) */}
        {activeWorkspace && activeTab !== 'home' && (
          <div className="h-11 shrink-0 px-5 border-b border-border-muted bg-bg-primary flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0 text-xs">
              <button
                type="button"
                onClick={() => setActiveTab('projects')}
                className="text-text-muted hover:text-text-primary truncate"
              >
                {activeWorkspace.workspaceName}
              </button>
              <ChevronRight size={13} className="text-text-faint shrink-0" />
              <span className="font-medium text-text-primary truncate">
                {activeTab === 'members'
                  ? 'Members'
                  : activeTab === 'my-tasks'
                    ? 'My Tasks'
                    : activeTab === 'profile'
                      ? 'Profile & Settings'
                      : activeTab === 'projects'
                        ? 'Projects'
                        : activeProject?.name || 'Select a project'}
              </span>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {/* Overlapping Member Avatar Stack (matching reference) */}
              {members.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('members')}
                  title="Manage members"
                  className="hidden sm:flex -space-x-2"
                >
                  {members.slice(0, 4).map((m) => (
                    <span
                      key={m.userId}
                      className="w-6 h-6 rounded-full ring-2 ring-bg-primary text-[9px] font-bold text-accent-fg flex items-center justify-center"
                      style={{ backgroundColor: getColorForId(m.userId, AVATAR_COLORS) }}
                    >
                      {getUserInitials(m.userId)}
                    </span>
                  ))}
                </button>
              )}

              {activeProject && activeTab !== 'members' && activeTab !== 'projects' && activeTab !== 'profile' && (
                <>
                  <div className="flex items-center rounded-md border border-border-default bg-bg-tertiary p-0.5">
                    {[
                      { key: 'doc', label: 'Doc', icon: FileText },
                      { key: 'tasks', label: 'Tasks', icon: CheckSquare },
                      { key: 'sheet', label: 'Sheet', icon: Table2 },
                    ].map(({ key, label, icon: Icon }) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setActiveTab(key)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                          activeTab === key
                            ? 'bg-accent-primary text-accent-fg font-semibold'
                            : 'text-text-muted hover:text-text-primary'
                        }`}
                      >
                        <Icon size={12} /> {label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => openEditProject(activeProject)}
                    title="Edit project"
                    className="p-1.5 rounded-md text-text-muted hover:text-text-primary hover:bg-bg-tertiary"
                  >
                    <Edit2 size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteProject(activeProject)}
                    title="Delete project"
                    className="p-1.5 rounded-md text-text-muted hover:text-status-red hover:bg-[rgba(220,59,59,0.12)]"
                  >
                    <Trash2 size={13} />
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* Canvas Body */}
        {activeTab === 'doc' && activeWorkspace && activeProject ? (
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Multi-doc page tabs */}
            <div className="flex items-center gap-1 px-4 py-1.5 border-b border-border-muted bg-bg-secondary/60 overflow-x-auto shrink-0">
              {docPages.map((pg) => {
                const isDefault = pg.id === activeProjectId
                const isActive = (activeDocRoomId || activeProjectId) === pg.id
                return (
                  <div
                    key={pg.id}
                    onClick={() => setActiveDocRoomId(pg.id)}
                    onDoubleClick={() => handleRenameDocOrSheet('doc', pg)}
                    title={isDefault ? pg.title : 'Double-click to rename'}
                    className={`group inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-accent-soft text-accent-hover border border-[rgba(37,99,235,0.3)]'
                        : 'text-text-muted hover:text-text-primary hover:bg-bg-tertiary border border-transparent'
                    }`}
                  >
                    <FileText size={11} />
                    <span>{pg.title}</span>
                    {!isDefault && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDeleteDocOrSheet('doc', pg)
                        }}
                        title="Delete doc"
                        className="opacity-0 group-hover:opacity-100 hover:text-status-red ml-0.5"
                      >
                        <X size={10} />
                      </button>
                    )}
                  </div>
                )
              })}
              <button
                type="button"
                onClick={handleAddDocPage}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] text-text-faint hover:text-text-primary hover:bg-bg-tertiary whitespace-nowrap"
              >
                <Plus size={11} /> New doc
              </button>
            </div>
            <div className="flex-1 overflow-hidden">
              <Suspense fallback={<div className="p-10"><LoadingState label="Loading editor…" /></div>}>
                <CollaborativeEditor
                  key={`${activeWorkspaceId}:${activeDocRoomId || activeProjectId}`}
                  workspaceId={activeWorkspaceId}
                  projectId={activeProjectId}
                  roomId={activeDocRoomId || activeProjectId}
                  title={docPages.find((p) => p.id === (activeDocRoomId || activeProjectId))?.title}
                  token={token}
                  project={activeProject}
                  user={user}
                />
              </Suspense>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-8 lg:px-12 py-8">
            {wsLoading ? (
              <LoadingState label="Loading workspaces…" />
            ) : wsError ? (
              <ErrorState message={wsError} onRetry={loadWorkspaces} />
            ) : !activeWorkspace ? (
              <div className="flex flex-col items-center justify-center h-full text-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-accent-soft text-accent-primary flex items-center justify-center">
                  <Layers size={24} />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-text-primary mb-1">No workspaces yet</h2>
                  <p className="text-sm text-text-muted max-w-sm">
                    Create your first workspace to collaborate on docs, tasks, and spreadsheets.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openCreateWorkspace}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold bg-accent-primary text-accent-fg hover:bg-accent-hover"
                >
                  <Plus size={14} /> New workspace
                </button>
              </div>
            ) : activeTab === 'home' ? (
              /* ── HOME VIEW ── */
              <div className="max-w-5xl mx-auto flex flex-col gap-6 animate-[fadeInUp_0.2s_ease_both]">
                <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-border-muted">
                  <div>
                    <h1 className="text-3xl font-bold tracking-[-0.025em] text-text-primary">
                      Welcome back, {user?.username || 'there'}
                    </h1>
                    <p className="text-sm text-text-muted mt-1">
                      Your workspaces and live project summaries.
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <div className="relative flex items-center w-52">
                      <Search size={13} className="absolute left-2.5 text-text-faint pointer-events-none" />
                      <input
                        type="text"
                        value={wsSearch}
                        onChange={(e) => setWsSearch(e.target.value)}
                        placeholder="Search workspaces…"
                        className="w-full bg-bg-tertiary border border-border-default rounded-md pl-8 pr-3 py-1.5 text-xs text-text-primary placeholder:text-text-faint focus:border-accent-primary focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={openCreateWorkspace}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-accent-primary text-accent-fg hover:bg-accent-hover"
                    >
                      <Plus size={14} /> New workspace
                    </button>
                  </div>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { label: 'Workspaces', value: globalTotals.totalWorkspaces, icon: Layers },
                    { label: 'Total projects', value: globalTotals.totalProjects, icon: FolderKanban },
                    { label: 'Member seats', value: globalTotals.totalMembers, icon: Users },
                  ].map(({ label, value, icon: Icon }) => (
                    <div
                      key={label}
                      className="rounded-lg border border-border-default bg-bg-secondary px-4 py-3.5 flex items-center gap-3"
                    >
                      <div className="w-8 h-8 rounded-md bg-accent-soft text-accent-primary flex items-center justify-center shrink-0">
                        <Icon size={15} />
                      </div>
                      <div>
                        <p className="text-lg font-bold text-text-primary leading-none">{value}</p>
                        <p className="text-[11px] text-text-muted mt-1">{label}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Workspace Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                  {filteredWorkspaces.map((ws) => {
                    const accent = getColorForId(ws.id, WORKSPACE_COLORS)
                    const summary = wsSummaries[ws.id]
                    const isOwner = ws.ownerId === user?.id
                    return (
                      <div
                        key={ws.id}
                        onClick={() => {
                          setActiveWorkspaceId(ws.id)
                          setExpandedWorkspaces((exp) => ({ ...exp, [ws.id]: true }))
                          setActiveTab('projects')
                        }}
                        className="group relative rounded-lg border border-border-default bg-bg-secondary hover:bg-bg-tertiary cursor-pointer flex flex-col overflow-hidden transition-colors"
                      >
                        <div
                          className="pointer-events-none absolute inset-0"
                          style={{
                            background: `radial-gradient(circle at 100% 100%, ${accent}28 0%, transparent 62%)`,
                          }}
                        />
                        <div className="relative p-4 flex-1 flex flex-col gap-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="w-7 h-7 rounded-md flex items-center justify-center text-[11px] font-bold text-accent-fg shrink-0"
                                style={{ backgroundColor: accent }}
                              >
                                {(ws.workspaceName || 'W').slice(0, 2).toUpperCase()}
                              </span>
                              <div className="min-w-0">
                                <h3 className="text-sm font-semibold text-text-primary truncate">
                                  {ws.workspaceName}
                                </h3>
                                <p className="text-[11px] text-text-faint">
                                  {isOwner ? 'Owner' : 'Member'}
                                </p>
                              </div>
                            </div>
                            <ArrowUpRight size={14} className="text-text-faint group-hover:text-accent-primary shrink-0" />
                          </div>

                          {summary?.loading ? (
                            <p className="text-[11px] text-text-faint">Loading summary…</p>
                          ) : summary?.error ? (
                            <p className="text-[11px] text-text-faint">Summary unavailable</p>
                          ) : (
                            <>
                              <div className="flex items-center gap-4 text-xs text-text-secondary">
                                <span>
                                  <strong className="text-text-primary">{summary?.projectCount ?? 0}</strong> projects
                                </span>
                                <span>
                                  <strong className="text-text-primary">{summary?.memberCount ?? 0}</strong> members
                                </span>
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {summary?.projects?.slice(0, 3).map((proj) => (
                                  <button
                                    key={proj.id}
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      setActiveWorkspaceId(ws.id)
                                      setActiveProjectId(proj.id)
                                      setExpandedWorkspaces((exp) => ({ ...exp, [ws.id]: true }))
                                      setActiveTab('doc')
                                    }}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-bg-primary border border-border-muted text-[11px] text-text-muted hover:text-text-primary hover:border-accent-primary truncate max-w-[140px]"
                                  >
                                    <Hash size={10} /> {proj.name}
                                  </button>
                                ))}
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            ) : activeTab === 'projects' ? (
              /* ── PROJECTS GRID ── */
              <div className="max-w-4xl mx-auto flex flex-col gap-6 animate-[fadeInUp_0.2s_ease_both]">
                <div className="flex items-end justify-between gap-4 pb-4 border-b border-border-muted">
                  <div>
                    <h1 className="text-3xl font-bold tracking-[-0.025em] text-text-primary">
                      {activeWorkspace.workspaceName}
                    </h1>
                    <p className="text-sm text-text-muted mt-1">
                      {projects.length} {projects.length === 1 ? 'project' : 'projects'} · {members.length} members
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openCreateProject}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-accent-primary text-accent-fg hover:bg-accent-hover"
                  >
                    <Plus size={14} /> New project
                  </button>
                </div>

                {projects.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border-default p-12 text-center text-sm text-text-muted">
                    No projects yet in this workspace.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {projects.map((proj) => {
                      const pSum = projSummaries[proj.id]
                      const pct = pSum?.total ? Math.round((pSum.done / pSum.total) * 100) : 0
                      return (
                        <div
                          key={proj.id}
                          onClick={() => {
                            setActiveProjectId(proj.id)
                            setActiveTab('doc')
                          }}
                          className="rounded-lg border border-border-default bg-bg-secondary hover:bg-bg-tertiary p-4 cursor-pointer flex flex-col gap-3 transition-colors"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-sm font-semibold text-text-primary truncate">{proj.name}</h3>
                            <ArrowUpRight size={14} className="text-text-faint shrink-0" />
                          </div>
                          <p className="text-xs text-text-muted line-clamp-2 min-h-[2rem]">
                            {proj.description || 'No description provided.'}
                          </p>
                          {pSum && !pSum.error && (
                            <div className="flex flex-col gap-1.5">
                              <div className="h-1 w-full rounded-full bg-bg-primary overflow-hidden">
                                <div className="h-full bg-status-green" style={{ width: `${pct}%` }} />
                              </div>
                              <div className="flex justify-between text-[11px] text-text-faint">
                                <span>{pSum.todo} to do · {pSum.inProgress} active · {pSum.done} done</span>
                                <span>{pct}%</span>
                              </div>
                            </div>
                          )}
                          <div className="flex gap-1.5 pt-2 border-t border-border-muted">
                            {[
                              { key: 'doc', label: 'Doc', icon: FileText },
                              { key: 'tasks', label: 'Tasks', icon: CheckSquare },
                              { key: 'sheet', label: 'Sheet', icon: Table2 },
                            ].map(({ key, label, icon: Icon }) => (
                              <button
                                key={key}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setActiveProjectId(proj.id)
                                  setActiveTab(key)
                                }}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] text-text-muted hover:text-text-primary hover:bg-bg-elevated"
                              >
                                <Icon size={12} /> {label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )
                    })}
                    {/* Quick inline task creation */}
                    <form onSubmit={handleQuickAddTask} className="pt-3">
                      <input
                        type="text"
                        value={quickTaskTitle}
                        onChange={(e) => setQuickTaskTitle(e.target.value)}
                        placeholder="+ Quick add task (press Enter)…"
                        className="w-full rounded-md border border-dashed border-border-default bg-transparent px-3 py-2 text-xs text-text-primary placeholder:text-text-faint focus:border-accent-primary focus:outline-none"
                      />
                    </form>
                  </div>
                )}
              </div>
            ) : activeTab === 'my-tasks' ? (
              /* ── MY TASKS VIEW (across all workspaces) ── */
              <div className="max-w-3xl mx-auto flex flex-col gap-6 animate-[fadeInUp_0.2s_ease_both]">
                <div className="flex items-end justify-between gap-4 pb-4 border-b border-border-muted">
                  <div>
                    <h1 className="text-3xl font-bold tracking-[-0.025em] text-text-primary">
                      My Tasks
                    </h1>
                    <p className="text-sm text-text-muted mt-1">
                      Every task assigned to you across all workspaces and projects.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={loadMyTasks}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs border border-border-default bg-bg-secondary text-text-secondary hover:text-text-primary"
                  >
                    <RefreshCw size={12} /> Refresh
                  </button>
                </div>

                {myTasksLoading ? (
                  <LoadingState label="Loading your tasks…" />
                ) : myTasks.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border-default p-12 text-center text-sm text-text-muted">
                    You have no tasks assigned to you right now.
                  </div>
                ) : (
                  <div className="flex flex-col divide-y divide-border-muted rounded-lg border border-border-default bg-bg-secondary overflow-hidden">
                    {myTasks.map((task) => {
                      const isDone = task.status === 'DONE'
                      const pMeta = PRIORITY_META[task.priority] || PRIORITY_META.MEDIUM
                      const dueMeta = getDueMeta(task.dueDate, task.status)
                      return (
                        <div key={task.id} className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-bg-tertiary/50">
                          <div className="flex items-start gap-3 min-w-0">
                            <button
                              type="button"
                              onClick={async () => {
                                const next = isDone ? 'TODO' : 'DONE'
                                try {
                                  await taskAPI.updateStatus(task.workspaceId, task.projectId, task.id, next)
                                  setMyTasks((prev) =>
                                    prev.map((t) => (t.id === task.id ? { ...t, status: next } : t))
                                  )
                                  addToast('Task status updated.', 'success')
                                } catch (err) {
                                  addToast(getErrorMessage(err, 'Failed to update task.'), 'error')
                                }
                              }}
                              className={`mt-0.5 w-4 h-4 rounded-[4px] flex items-center justify-center shrink-0 border ${
                                isDone
                                  ? 'bg-accent-primary border-accent-primary text-accent-fg'
                                  : 'border-border-default bg-bg-tertiary'
                              }`}
                            >
                              {isDone && <Check size={11} strokeWidth={3} />}
                            </button>
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveWorkspaceId(task.workspaceId)
                                  setActiveProjectId(task.projectId)
                                  setActiveTab('tasks')
                                }}
                                className={`text-sm text-left truncate block ${
                                  isDone ? 'line-through text-text-faint' : 'text-text-primary font-medium hover:text-accent-hover'
                                }`}
                              >
                                {task.title}
                              </button>
                              <p className="text-[11px] text-text-faint mt-0.5">
                                {task.workspaceName} › {task.projectName}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 text-[11px]">
                            <span className={`px-1.5 py-0.5 rounded border font-medium ${pMeta.className}`}>
                              {pMeta.label}
                            </span>
                            {dueMeta && (
                              <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border ${dueMeta.className}`}>
                                <Calendar size={10} /> {dueMeta.label}
                              </span>
                            )}
                          </div>
                        </div>
                      )
                    })}
                    {/* Quick inline task creation */}
                    <form onSubmit={handleQuickAddTask} className="pt-3">
                      <input
                        type="text"
                        value={quickTaskTitle}
                        onChange={(e) => setQuickTaskTitle(e.target.value)}
                        placeholder="+ Quick add task (press Enter)…"
                        className="w-full rounded-md border border-dashed border-border-default bg-transparent px-3 py-2 text-xs text-text-primary placeholder:text-text-faint focus:border-accent-primary focus:outline-none"
                      />
                    </form>
                  </div>
                )}
              </div>
            ) : activeTab === 'profile' ? (
              /* ── PROFILE & SETTINGS VIEW ── */
              <div className="max-w-3xl mx-auto flex flex-col gap-6 animate-[fadeInUp_0.2s_ease_both]">
                <div className="pb-4 border-b border-border-muted">
                  <h1 className="text-3xl font-bold tracking-[-0.025em] text-text-primary">
                    Profile & Settings
                  </h1>
                  <p className="text-sm text-text-muted mt-1">
                    Manage your account details, app preferences, and session.
                  </p>
                </div>

                {/* Profile Details Card */}
                <div className="rounded-lg border border-border-default bg-bg-secondary overflow-hidden">
                  <div className="px-5 py-4 border-b border-border-muted flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className="w-12 h-12 rounded-full text-base font-bold text-accent-fg flex items-center justify-center shrink-0"
                        style={{ backgroundColor: getColorForId(user?.id || user?.username, AVATAR_COLORS) }}
                      >
                        {userInitials}
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-sm font-semibold text-text-primary truncate">
                          {user?.username || 'User'}
                        </h2>
                        <p className="text-xs text-text-muted truncate">{user?.email || ''}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleCopyUserId}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-medium border border-border-default bg-bg-tertiary text-text-secondary hover:text-text-primary hover:bg-bg-elevated shrink-0"
                    >
                      {idCopied ? <Check size={12} className="text-status-green" /> : <Copy size={12} />}
                      <span>{idCopied ? 'Copied' : 'Copy ID'}</span>
                    </button>
                  </div>

                  <form onSubmit={handleSaveProfile} className="p-5 flex flex-col gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-medium text-text-secondary">User ID</label>
                      <input
                        type="text"
                        readOnly
                        value={user?.id || ''}
                        className="w-full bg-bg-primary border border-border-muted rounded-md px-3 py-2 text-xs font-mono text-text-faint focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-medium text-text-secondary">Username</label>
                        <input
                          type="text"
                          value={profileForm.username}
                          onChange={(e) => setProfileForm((p) => ({ ...p, username: e.target.value }))}
                          placeholder="username"
                          className="w-full bg-bg-tertiary border border-border-default rounded-md px-3 py-2 text-sm text-text-primary focus:border-accent-primary focus:outline-none"
                        />
                        <span className="text-[11px] text-text-faint">3–30 chars: letters, numbers, ., _, -</span>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-medium text-text-secondary">Email</label>
                        <input
                          type="email"
                          value={profileForm.email}
                          onChange={(e) => setProfileForm((p) => ({ ...p, email: e.target.value }))}
                          placeholder="you@company.com"
                          className="w-full bg-bg-tertiary border border-border-default rounded-md px-3 py-2 text-sm text-text-primary focus:border-accent-primary focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end pt-1">
                      <button
                        type="submit"
                        disabled={profileSaving}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-accent-primary text-accent-fg hover:bg-accent-hover disabled:opacity-60"
                      >
                        {profileSaving && <Loader2 size={13} className="animate-spin" />}
                        Save changes
                      </button>
                    </div>
                  </form>
                </div>

                {/* App Preferences Card */}
                <div className="rounded-lg border border-border-default bg-bg-secondary overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-border-muted">
                    <h2 className="text-sm font-semibold text-text-primary">App preferences</h2>
                    <p className="text-xs text-text-faint mt-0.5">Saved locally in your browser.</p>
                  </div>
                  <div className="divide-y divide-border-muted">
                    <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-medium text-text-primary">Theme</p>
                        <p className="text-[11px] text-text-faint">Switch between dark and light appearance.</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-border-default bg-bg-tertiary text-text-secondary hover:text-text-primary"
                      >
                        {theme === 'dark' ? <Moon size={12} /> : <Sun size={12} />}
                        {theme === 'dark' ? 'Dark' : 'Light'}
                      </button>
                    </div>

                    <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-medium text-text-primary">Default task view</p>
                        <p className="text-[11px] text-text-faint">Choose how tasks open inside a project.</p>
                      </div>
                      <select
                        value={prefs.defaultTaskView}
                        onChange={(e) => {
                          updatePref('defaultTaskView', e.target.value)
                          setTaskViewMode(e.target.value)
                          addToast('Default task view updated.', 'success')
                        }}
                        className="bg-bg-tertiary border border-border-default rounded-md px-2.5 py-1.5 text-xs text-text-primary focus:border-accent-primary focus:outline-none"
                      >
                        <option value="list">List</option>
                        <option value="board">Board</option>
                      </select>
                    </div>

                    <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-medium text-text-primary">Default project tab</p>
                        <p className="text-[11px] text-text-faint">Which tab opens when you click a project.</p>
                      </div>
                      <select
                        value={prefs.defaultProjectTab}
                        onChange={(e) => {
                          updatePref('defaultProjectTab', e.target.value)
                          addToast('Default project tab updated.', 'success')
                        }}
                        className="bg-bg-tertiary border border-border-default rounded-md px-2.5 py-1.5 text-xs text-text-primary focus:border-accent-primary focus:outline-none"
                      >
                        <option value="doc">Doc</option>
                        <option value="tasks">Tasks</option>
                        <option value="sheet">Sheet</option>
                      </select>
                    </div>

                    <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-medium text-text-primary">Sidebar visibility</p>
                        <p className="text-[11px] text-text-faint">Show or collapse the navigation sidebar.</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !sidebarOpen
                          setSidebarOpen(next)
                          updatePref('sidebarDefaultOpen', next)
                        }}
                        className="px-3 py-1.5 rounded-md text-xs font-medium border border-border-default bg-bg-tertiary text-text-secondary hover:text-text-primary"
                      >
                        {sidebarOpen ? 'Visible' : 'Collapsed'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Keyboard Shortcuts Card */}
                <div className="rounded-lg border border-border-default bg-bg-secondary overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-border-muted flex items-center gap-2">
                    <Keyboard size={14} className="text-accent-primary" />
                    <h2 className="text-sm font-semibold text-text-primary">Keyboard shortcuts</h2>
                  </div>
                  <div className="divide-y divide-border-muted">
                    {[
                      { label: 'Open Command Palette', keys: 'Ctrl+K' },
                      { label: 'Toggle Sidebar / Focus Mode', keys: 'Ctrl+\\' },
                      { label: 'Close Modals & Palette', keys: 'Esc' },
                    ].map((s) => (
                      <div key={s.label} className="px-5 py-3 flex items-center justify-between text-xs">
                        <span className="text-text-secondary">{s.label}</span>
                        <span className="kbd">{s.keys}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Session Card */}
                <div className="rounded-lg border border-[rgba(220,59,59,0.28)] bg-[rgba(220,59,59,0.05)] px-5 py-4 flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-sm font-semibold text-text-primary">Session</h2>
                    <p className="text-xs text-text-muted mt-0.5">
                      Sign out of your account on this browser tab.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold border border-[rgba(220,59,59,0.4)] text-[#f87171] hover:bg-[rgba(220,59,59,0.14)]"
                  >
                    <LogOut size={13} /> Sign out
                  </button>
                </div>
              </div>
            ) : activeTab === 'members' ? (
              /* ── MEMBERS VIEW ── */
              <div className="max-w-3xl mx-auto flex flex-col gap-6 animate-[fadeInUp_0.2s_ease_both]">
                <div className="flex items-end justify-between gap-4 pb-4 border-b border-border-muted">
                  <div>
                    <h1 className="text-3xl font-bold tracking-[-0.025em] text-text-primary">Members</h1>
                    <p className="text-sm text-text-muted mt-1">{activeWorkspace.workspaceName}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMemberModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-accent-primary text-accent-fg hover:bg-accent-hover"
                  >
                    <UserPlus size={14} /> Add member
                  </button>
                </div>

                {membersLoading ? (
                  <LoadingState label="Loading members…" />
                ) : membersError ? (
                  <ErrorState message={membersError} onRetry={() => loadMembers(activeWorkspaceId)} />
                ) : (
                  <div className="rounded-lg border border-border-default bg-bg-secondary overflow-hidden divide-y divide-border-muted">
                    {members.map((member) => {
                      const info = userCache[member.userId]
                      const display = info ? info.username || info.email : member.userId
                      return (
                        <div key={member.userId} className="flex items-center justify-between gap-4 px-4 py-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className="w-8 h-8 rounded-full text-[11px] font-bold text-accent-fg flex items-center justify-center shrink-0"
                              style={{ backgroundColor: getColorForId(member.userId, AVATAR_COLORS) }}
                            >
                              {getUserInitials(member.userId)}
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-text-primary truncate">
                                {display}
                                {member.userId === user?.id && (
                                  <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-accent-soft text-accent-hover font-semibold">
                                    You
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-text-faint truncate">{info?.email || member.userId}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {canManageWorkspace ? (
                              <>
                                <select
                                  value={member.role}
                                  onChange={(e) => handleUpdateMemberRole(member, e.target.value)}
                                  className="bg-bg-tertiary border border-border-default rounded-md px-2 py-1 text-xs text-text-primary focus:border-accent-primary focus:outline-none"
                                >
                                  {ROLE_OPTIONS.map((role) => (
                                    <option key={role} value={role}>{role}</option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveMember(member)}
                                  className="p-1.5 rounded text-text-muted hover:text-status-red hover:bg-[rgba(220,59,59,0.12)]"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-bg-tertiary border border-border-default text-[11px] font-medium text-text-secondary">
                                {member.role}
                              </span>
                            )}
                          </div>
                        </div>
                      )
                    })}
                    {/* Quick inline task creation */}
                    <form onSubmit={handleQuickAddTask} className="pt-3">
                      <input
                        type="text"
                        value={quickTaskTitle}
                        onChange={(e) => setQuickTaskTitle(e.target.value)}
                        placeholder="+ Quick add task (press Enter)…"
                        className="w-full rounded-md border border-dashed border-border-default bg-transparent px-3 py-2 text-xs text-text-primary placeholder:text-text-faint focus:border-accent-primary focus:outline-none"
                      />
                    </form>
                  </div>
                )}
              </div>
            ) : !activeProject ? (
              <div className="flex flex-col items-center justify-center h-full text-center gap-3">
                <FolderKanban size={24} className="text-text-faint" />
                <p className="text-sm text-text-muted">Select or create a project to get started.</p>
                <button
                  type="button"
                  onClick={openCreateProject}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-accent-primary text-accent-fg hover:bg-accent-hover"
                >
                  <Plus size={14} /> New project
                </button>
              </div>
            ) : activeTab === 'sheet' ? (
              <div className="max-w-full flex flex-col gap-3 animate-[fadeInUp_0.2s_ease_both]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h1 className="text-2xl font-bold tracking-[-0.02em] text-text-primary">
                      {activeProject.name}
                    </h1>
                    <p className="text-xs text-text-faint mt-0.5">
                      Real-time collaborative spreadsheets · Live cursors · SUM, AVG, MIN, MAX, COUNT
                    </p>
                  </div>
                </div>
                {/* Multi-sheet tabs */}
                <div className="flex items-center gap-1 overflow-x-auto pb-1">
                  {sheetPages.map((pg) => {
                    const isDefault = pg.id === `${activeProjectId}-sheet`
                    const isActive = (activeSheetRoomId || `${activeProjectId}-sheet`) === pg.id
                    return (
                      <div
                        key={pg.id}
                        onClick={() => setActiveSheetRoomId(pg.id)}
                        onDoubleClick={() => handleRenameDocOrSheet('sheet', pg)}
                        title={isDefault ? pg.title : 'Double-click to rename'}
                        className={`group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                          isActive
                            ? 'bg-accent-soft text-accent-hover border border-[rgba(37,99,235,0.3)]'
                            : 'text-text-muted hover:text-text-primary bg-bg-secondary border border-border-muted'
                        }`}
                      >
                        <Table2 size={11} />
                        <span>{pg.title}</span>
                        {!isDefault && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleDeleteDocOrSheet('sheet', pg)
                            }}
                            title="Delete sheet"
                            className="opacity-0 group-hover:opacity-100 hover:text-status-red ml-0.5"
                          >
                            <X size={10} />
                          </button>
                        )}
                      </div>
                    )
                  })}
                  <button
                    type="button"
                    onClick={handleAddSheetPage}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] text-text-faint hover:text-text-primary hover:bg-bg-tertiary border border-dashed border-border-default whitespace-nowrap"
                  >
                    <Plus size={11} /> New sheet
                  </button>
                </div>
                <Suspense fallback={<LoadingState label="Loading spreadsheet…" />}>
                  <CollaborativeSheet
                    key={`${activeWorkspaceId}:${activeSheetRoomId || `${activeProjectId}-sheet`}`}
                    workspaceId={activeWorkspaceId}
                    projectId={activeProjectId}
                    roomId={activeSheetRoomId || `${activeProjectId}-sheet`}
                    token={token}
                    user={user}
                  />
                </Suspense>
              </div>
            ) : (
              /* ── TASKS VIEW (matches reference crisp checklist + Kanban toggle) ── */
              <div className="max-w-3xl mx-auto flex flex-col gap-6 animate-[fadeInUp_0.2s_ease_both]">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <h1 className="text-[2rem] font-bold tracking-[-0.03em] text-text-primary leading-tight">
                      {activeProject.name}
                    </h1>
                    <p className="text-sm text-text-muted mt-1">
                      {activeProject.description || 'Track project deliverables and assignees.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openCreateTask}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-accent-primary text-accent-fg hover:bg-accent-hover"
                  >
                    <Plus size={14} /> New task
                  </button>
                </div>

                {/* Controls */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border-muted">
                  <div className="flex items-center gap-1.5">
                    <div className="flex items-center rounded-md border border-border-default bg-bg-tertiary p-0.5">
                      <button
                        type="button"
                        onClick={() => setTaskViewMode('list')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium ${
                          taskViewMode === 'list' ? 'bg-bg-elevated text-text-primary' : 'text-text-muted hover:text-text-primary'
                        }`}
                      >
                        <LayoutList size={12} /> List
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTaskViewMode('board')
                          setTaskStatusFilter('ALL')
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium ${
                          taskViewMode === 'board' ? 'bg-bg-elevated text-text-primary' : 'text-text-muted hover:text-text-primary'
                        }`}
                      >
                        <Columns3 size={12} /> Board
                      </button>
                    </div>

                    {taskViewMode === 'list' && (
                      <div className="flex items-center gap-1">
                        {['ALL', ...STATUS_OPTIONS].map((status) => (
                          <button
                            key={status}
                            type="button"
                            onClick={() => setTaskStatusFilter(status)}
                            className={`px-2 py-1 rounded text-[11px] font-medium ${
                              taskStatusFilter === status
                                ? 'bg-accent-soft text-accent-hover'
                                : 'text-text-muted hover:text-text-primary'
                            }`}
                          >
                            {status === 'ALL' ? 'All' : STATUS_META[status].label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative flex items-center">
                      <ArrowUpDown size={11} className="absolute left-2 text-text-faint pointer-events-none" />
                      <select
                        value={taskSort}
                        onChange={(e) => setTaskSort(e.target.value)}
                        className="bg-bg-tertiary border border-border-default rounded-md pl-6 pr-2 py-1 text-[11px] text-text-secondary focus:border-accent-primary focus:outline-none"
                      >
                        <option value="default">Sort: Default</option>
                        <option value="dueDate">Sort: Due date</option>
                        <option value="priority">Sort: Priority</option>
                      </select>
                    </div>
                    <div className="relative flex items-center w-44">
                      <Search size={12} className="absolute left-2.5 text-text-faint pointer-events-none" />
                      <input
                        type="text"
                        value={taskSearch}
                        onChange={(e) => setTaskSearch(e.target.value)}
                        placeholder="Filter tasks…"
                        className="w-full bg-bg-tertiary border border-border-default rounded-md pl-7 pr-2 py-1 text-xs text-text-primary placeholder:text-text-faint focus:border-accent-primary focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {tasksLoading ? (
                  <LoadingState label="Loading tasks…" />
                ) : tasksError ? (
                  <ErrorState
                    message={tasksError}
                    onRetry={() => loadTasks(activeWorkspaceId, activeProjectId, taskStatusFilter)}
                  />
                ) : taskViewMode === 'board' ? (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-start -mx-2 lg:-mx-12 px-2 lg:px-12">
                    {STATUS_OPTIONS.map((statusKey) => {
                      const colMeta = STATUS_META[statusKey]
                      const colTasks = filteredTasks.filter((t) => t.status === statusKey)
                      const isOver = dragOverCol === statusKey
                      return (
                        <div
                          key={statusKey}
                          onDragOver={(e) => {
                            e.preventDefault()
                            if (dragOverCol !== statusKey) setDragOverCol(statusKey)
                          }}
                          onDragLeave={() => setDragOverCol(null)}
                          onDrop={(e) => {
                            e.preventDefault()
                            setDragOverCol(null)
                            const task = tasks.find((t) => t.id === dragTaskId)
                            setDragTaskId(null)
                            if (!task || task.status === statusKey) return
                            if (task.assignedTo !== user?.id) {
                              addToast('Only the assigned member can move this task.', 'warning')
                              return
                            }
                            handleTaskStatusChange(task, statusKey)
                          }}
                          className={`rounded-lg border p-2.5 flex flex-col gap-2 transition-colors min-h-[200px] ${
                            isOver
                              ? 'border-accent-primary bg-accent-soft/50'
                              : 'border-border-muted bg-bg-secondary'
                          }`}
                        >
                          <div className="flex items-center justify-between px-1.5 py-1">
                            <span className="inline-flex items-center gap-2 text-xs font-semibold text-text-primary">
                              <span className={`w-2 h-2 rounded-full ${colMeta.dot}`} />
                              {colMeta.label}
                              <span className="text-[11px] font-normal text-text-faint">{colTasks.length}</span>
                            </span>
                          </div>
                          {colTasks.length === 0 ? (
                            <p className="text-[11px] text-text-faint text-center py-6">
                              {isOver ? 'Drop task here' : 'No tasks'}
                            </p>
                          ) : (
                            colTasks.map((task) => {
                              const pMeta = PRIORITY_META[task.priority] || PRIORITY_META.MEDIUM
                              const dueMeta = getDueMeta(task.dueDate, task.status)
                              const isAssignee = Boolean(task.assignedTo && task.assignedTo === user?.id)
                              return (
                                <div
                                  key={task.id}
                                  draggable={isAssignee}
                                  onDragStart={() => setDragTaskId(task.id)}
                                  onDragEnd={() => {
                                    setDragTaskId(null)
                                    setDragOverCol(null)
                                  }}
                                  className={`rounded-md border border-border-default bg-bg-tertiary p-3 flex flex-col gap-2 transition-opacity ${
                                    isAssignee ? 'cursor-grab active:cursor-grabbing' : ''
                                  } ${dragTaskId === task.id ? 'opacity-40' : ''}`}
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <p className="text-xs font-semibold text-text-primary leading-snug">{task.title}</p>
                                    <button
                                      type="button"
                                      onClick={() => openEditTask(task)}
                                      className="p-0.5 text-text-faint hover:text-text-primary"
                                    >
                                      <Edit2 size={11} />
                                    </button>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                                    <span className={`px-1.5 py-0.5 rounded border font-medium ${pMeta.className}`}>{pMeta.label}</span>
                                    {dueMeta && (
                                      <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border ${dueMeta.className}`}>
                                        <Calendar size={9} /> {dueMeta.label}
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center justify-between gap-2 text-[10px] pt-1 border-t border-border-muted/60">
                                    <span className="text-text-faint truncate">{getUserLabel(task.assignedTo)}</span>
                                    {isAssignee ? (
                                      <select
                                        value={task.status}
                                        onChange={(e) => handleTaskStatusChange(task, e.target.value)}
                                        className="rounded border border-border-default bg-bg-primary px-1.5 py-0.5 text-[10px] text-text-primary"
                                      >
                                        {STATUS_OPTIONS.map((st) => (
                                          <option key={st} value={st}>{STATUS_META[st].label}</option>
                                        ))}
                                      </select>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 text-text-faint">
                                        <Lock size={9} /> Locked
                                      </span>
                                    )}
                                  </div>
                                </div>
                              )
                            })
                          )}
                          {statusKey === 'TODO' && (
                            <form onSubmit={handleQuickAddTask} className="mt-1">
                              <input
                                type="text"
                                value={quickTaskTitle}
                                onChange={(e) => setQuickTaskTitle(e.target.value)}
                                placeholder="+ Quick add task…"
                                className="w-full rounded-md border border-dashed border-border-default bg-transparent px-2.5 py-1.5 text-xs text-text-primary placeholder:text-text-faint focus:border-accent-primary focus:outline-none"
                              />
                            </form>
                          )}
                        </div>
                      )
                    })}
                  </div>
                ) : filteredTasks.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border-default p-10 text-center text-xs text-text-muted">
                    No tasks found.
                  </div>
                ) : (
                  /* Reference-style clean checklist rows */
                  <div className="flex flex-col divide-y divide-border-muted">
                    {filteredTasks.map((task) => {
                      const isDone = task.status === 'DONE'
                      const isAssignee = Boolean(task.assignedTo && task.assignedTo === user?.id)
                      const pMeta = PRIORITY_META[task.priority] || PRIORITY_META.MEDIUM
                      const sMeta = STATUS_META[task.status] || STATUS_META.TODO
                      return (
                        <div key={task.id} className="group py-3 flex items-center justify-between gap-4">
                          <div className="flex items-start gap-3 min-w-0">
                            <button
                              type="button"
                              disabled={!isAssignee}
                              title={
                                isAssignee
                                  ? isDone ? 'Mark To Do' : 'Mark Done'
                                  : 'Only the assigned member can update status'
                              }
                              onClick={() => handleTaskStatusChange(task, isDone ? 'TODO' : 'DONE')}
                              className={`mt-0.5 w-4 h-4 rounded-[4px] flex items-center justify-center shrink-0 border transition-colors ${
                                isDone
                                  ? 'bg-accent-primary border-accent-primary text-accent-fg'
                                  : 'border-border-default bg-bg-tertiary'
                              } ${isAssignee ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'}`}
                            >
                              {isDone && <Check size={11} strokeWidth={3} />}
                            </button>
                            <div className="min-w-0">
                              <p
                                className={`text-[0.9rem] leading-snug ${
                                  isDone ? 'line-through text-text-faint' : 'text-text-primary font-medium'
                                }`}
                              >
                                {task.title}
                              </p>
                              {task.description && (
                                <p className="text-xs text-text-muted mt-0.5 truncate">{task.description}</p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 text-[11px]">
                            <select
                              value={task.status}
                              disabled={!isAssignee}
                              onChange={(e) => handleTaskStatusChange(task, e.target.value)}
                              className={`rounded border px-2 py-0.5 text-[11px] font-medium ${sMeta.className} ${
                                isAssignee ? 'cursor-pointer' : 'opacity-60 cursor-not-allowed'
                              }`}
                            >
                              {STATUS_OPTIONS.map((st) => (
                                <option key={st} value={st} className="bg-bg-secondary text-text-primary">
                                  {STATUS_META[st].label}
                                </option>
                              ))}
                            </select>
                            <span className={`hidden sm:inline-flex items-center rounded border px-1.5 py-0.5 font-medium ${pMeta.className}`}>
                              {pMeta.label}
                            </span>
                            {task.dueDate && (() => {
                              const dueMeta = getDueMeta(task.dueDate, task.status)
                              return (
                                <span
                                  className={`hidden md:inline-flex items-center gap-1 rounded border px-1.5 py-0.5 ${
                                    dueMeta ? dueMeta.className : 'text-text-faint border-transparent'
                                  }`}
                                >
                                  <Calendar size={11} /> {dueMeta ? dueMeta.label : task.dueDate}
                                </span>
                              )
                            })()}
                            <span
                              title={getUserLabel(task.assignedTo)}
                              className="w-6 h-6 rounded-full text-[9px] font-bold text-accent-fg flex items-center justify-center"
                              style={{ backgroundColor: task.assignedTo ? getColorForId(task.assignedTo, AVATAR_COLORS) : '#282c36' }}
                            >
                              {getUserInitials(task.assignedTo)}
                            </span>
                            <button
                              type="button"
                              onClick={() => openEditTask(task)}
                              className="p-1 text-text-faint hover:text-text-primary opacity-0 group-hover:opacity-100"
                            >
                              <Edit2 size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTask(task)}
                              className="p-1 text-text-faint hover:text-status-red opacity-0 group-hover:opacity-100"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                      )
                    })}
                    {/* Quick inline task creation */}
                    <form onSubmit={handleQuickAddTask} className="pt-3">
                      <input
                        type="text"
                        value={quickTaskTitle}
                        onChange={(e) => setQuickTaskTitle(e.target.value)}
                        placeholder="+ Quick add task (press Enter)…"
                        className="w-full rounded-md border border-dashed border-border-default bg-transparent px-3 py-2 text-xs text-text-primary placeholder:text-text-faint focus:border-accent-primary focus:outline-none"
                      />
                    </form>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* ── Command Palette (Ctrl+K) with arrow/Enter navigation & task search ── */}
      {cmdOpen && (() => {
        const q = cmdQuery.trim().toLowerCase()
        const cmdItems = [
          { group: 'Actions', label: 'Go to Home', sub: 'All workspaces', icon: Home, action: () => setActiveTab('home') },
          { group: 'Actions', label: 'My Tasks', sub: 'Assigned to you across workspaces', icon: Inbox, action: () => setActiveTab('my-tasks') },
          { group: 'Actions', label: 'Profile & Settings', sub: 'Account details and preferences', icon: Settings, action: () => setActiveTab('profile') },
          { group: 'Actions', label: theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme', sub: 'Toggle appearance', icon: theme === 'dark' ? Sun : Moon, action: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')) },
          { group: 'Actions', label: 'Create new workspace', sub: 'Start a team space', icon: Layers, action: openCreateWorkspace },
          ...(activeWorkspace ? [{ group: 'Actions', label: 'Create new project', sub: `In ${activeWorkspace.workspaceName}`, icon: FolderKanban, action: openCreateProject }] : []),
          ...(activeProject ? [
            { group: 'Actions', label: 'Open project doc', sub: activeProject.name, icon: FileText, action: () => setActiveTab('doc') },
            { group: 'Actions', label: 'Open project tasks', sub: activeProject.name, icon: CheckSquare, action: () => setActiveTab('tasks') },
            { group: 'Actions', label: 'Open project sheet', sub: activeProject.name, icon: Table2, action: () => setActiveTab('sheet') },
          ] : []),
          ...workspaces.map((ws) => ({
            group: 'Workspaces',
            label: ws.workspaceName,
            sub: 'Workspace',
            icon: Layers,
            action: () => {
              setActiveWorkspaceId(ws.id)
              setExpandedWorkspaces((exp) => ({ ...exp, [ws.id]: true }))
              setActiveTab('projects')
            },
          })),
          ...projects.map((p) => ({
            group: 'Projects',
            label: p.name,
            sub: p.description || 'Project',
            icon: Hash,
            action: () => {
              setActiveProjectId(p.id)
              setActiveTab(prefs.defaultProjectTab || 'doc')
            },
          })),
          ...tasks.map((t) => ({
            group: 'Tasks',
            label: t.title,
            sub: `${STATUS_META[t.status]?.label || t.status} · ${activeProject?.name || 'Task'}`,
            icon: CheckSquare,
            action: () => {
              setActiveTab('tasks')
              openEditTask(t)
            },
          })),
        ].filter((item) => !q || item.label.toLowerCase().includes(q) || item.sub.toLowerCase().includes(q))

        const safeIdx = Math.min(cmdActiveIdx, Math.max(0, cmdItems.length - 1))

        return (
          <div
            className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] bg-black/65 backdrop-blur-sm p-4 animate-[fadeIn_0.15s_ease]"
            onClick={() => setCmdOpen(false)}
          >
            <div
              className="w-full max-w-xl rounded-xl border border-border-default bg-bg-popover shadow-[0_16px_40px_-12px_rgba(0,0,0,0.75)] overflow-hidden animate-[fadeInUp_0.18s_ease_both]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-2.5 px-4 py-3 border-b border-border-default">
                <Search size={15} className="text-text-muted shrink-0" />
                <input
                  type="text"
                  autoFocus
                  value={cmdQuery}
                  onChange={(e) => {
                    setCmdQuery(e.target.value)
                    setCmdActiveIdx(0)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown') {
                      e.preventDefault()
                      setCmdActiveIdx((i) => (cmdItems.length ? (i + 1) % cmdItems.length : 0))
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault()
                      setCmdActiveIdx((i) => (cmdItems.length ? (i - 1 + cmdItems.length) % cmdItems.length : 0))
                    } else if (e.key === 'Enter' && cmdItems[safeIdx]) {
                      e.preventDefault()
                      setCmdOpen(false)
                      cmdItems[safeIdx].action()
                    }
                  }}
                  placeholder="Search actions, workspaces, projects, tasks…"
                  className="flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-faint focus:outline-none"
                />
                <button type="button" onClick={() => setCmdOpen(false)} className="kbd hover:text-text-primary">
                  esc
                </button>
              </div>
              <div className="max-h-[360px] overflow-y-auto p-2 flex flex-col gap-0.5">
                {cmdItems.length === 0 ? (
                  <p className="text-xs text-text-faint text-center py-8">No results found.</p>
                ) : (
                  cmdItems.map((item, idx) => {
                    const Icon = item.icon
                    const isActive = idx === safeIdx
                    return (
                      <button
                        key={`${item.group}-${item.label}-${idx}`}
                        type="button"
                        onMouseEnter={() => setCmdActiveIdx(idx)}
                        onClick={() => {
                          setCmdOpen(false)
                          item.action()
                        }}
                        className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-left transition-colors ${
                          isActive ? 'bg-bg-elevated' : 'hover:bg-bg-elevated/60'
                        }`}
                      >
                        <div className="w-8 h-8 rounded-md bg-accent-soft text-accent-primary flex items-center justify-center shrink-0">
                          <Icon size={14} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[0.8125rem] font-medium text-text-primary truncate">{item.label}</p>
                          <p className="text-[11px] text-text-faint truncate">{item.sub}</p>
                        </div>
                        <span className="text-[10px] text-text-faint uppercase tracking-wider shrink-0">
                          {item.group}
                        </span>
                      </button>
                    )
                  })
                )}
              </div>
              <div className="px-4 py-2 border-t border-border-default bg-bg-primary/60 flex items-center justify-between text-[11px] text-text-faint">
                <span className="flex items-center gap-2">
                  <span className="kbd">↑↓</span> navigate
                  <span className="kbd">↵</span> open
                </span>
                <span className="flex items-center gap-1.5">
                  Tip: press <span className="kbd">Ctrl+K</span> from anywhere
                </span>
              </div>
            </div>
          </div>
        )
      })()}

      {/* ── Workspace Modal ── */}
      {wsModal && (
        <Modal title={wsModal.mode === 'create' ? 'New workspace' : 'Rename workspace'} onClose={() => setWsModal(null)}>
          <form onSubmit={handleSaveWorkspace} className="flex flex-col gap-4">
            <input
              type="text"
              autoFocus
              value={wsNameInput}
              onChange={(e) => setWsNameInput(e.target.value)}
              placeholder="Engineering"
              className="w-full bg-bg-tertiary border border-border-default rounded-md px-3 py-2 text-sm text-text-primary placeholder:text-text-faint focus:border-accent-primary focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setWsModal(null)} className="px-3.5 py-1.5 rounded-md text-xs border border-border-default text-text-secondary">
                Cancel
              </button>
              <button type="submit" disabled={wsSaving} className="px-4 py-1.5 rounded-md text-xs font-semibold bg-accent-primary text-accent-fg hover:bg-accent-hover disabled:opacity-60">
                {wsModal.mode === 'create' ? 'Create' : 'Save'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ── Project Modal ── */}
      {projModal && (
        <Modal title={projModal.mode === 'create' ? 'New project' : 'Edit project'} onClose={() => setProjModal(null)}>
          <form onSubmit={handleSaveProject} className="flex flex-col gap-4">
            <input
              type="text"
              autoFocus
              maxLength={100}
              value={projForm.name}
              onChange={(e) => setProjForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="Project name"
              className="w-full bg-bg-tertiary border border-border-default rounded-md px-3 py-2 text-sm text-text-primary placeholder:text-text-faint focus:border-accent-primary focus:outline-none"
            />
            <textarea
              rows={3}
              maxLength={500}
              value={projForm.description}
              onChange={(e) => setProjForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Optional description"
              className="w-full bg-bg-tertiary border border-border-default rounded-md px-3 py-2 text-sm text-text-primary placeholder:text-text-faint focus:border-accent-primary focus:outline-none resize-none"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setProjModal(null)} className="px-3.5 py-1.5 rounded-md text-xs border border-border-default text-text-secondary">
                Cancel
              </button>
              <button type="submit" disabled={projSaving} className="px-4 py-1.5 rounded-md text-xs font-semibold bg-accent-primary text-accent-fg hover:bg-accent-hover disabled:opacity-60">
                {projModal.mode === 'create' ? 'Create' : 'Save'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ── Right-side Task Detail Drawer ── */}
      {taskModal && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs animate-[fadeIn_0.15s_ease]"
          onClick={() => setTaskModal(null)}
        >
          <div
            className="w-full max-w-md h-full bg-bg-popover border-l border-border-default shadow-2xl flex flex-col animate-[slideInRight_0.2s_ease_both]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-border-default">
              <h3 className="text-sm font-semibold text-text-primary">
                {taskModal.mode === 'create' ? 'New task' : 'Task details'}
              </h3>
              <button
                type="button"
                onClick={() => setTaskModal(null)}
                className="p-1 rounded-md text-text-muted hover:text-text-primary hover:bg-bg-elevated"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveTask} className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-text-secondary">Title</label>
                <input
                  type="text"
                  autoFocus
                  maxLength={200}
                  value={taskForm.title}
                  onChange={(e) => setTaskForm((t) => ({ ...t, title: e.target.value }))}
                  placeholder="Task title"
                  className="w-full bg-bg-tertiary border border-border-default rounded-md px-3 py-2 text-sm text-text-primary focus:border-accent-primary focus:outline-none"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-text-secondary">Description</label>
                <textarea
                  rows={5}
                  maxLength={2000}
                  value={taskForm.description}
                  onChange={(e) => setTaskForm((t) => ({ ...t, description: e.target.value }))}
                  placeholder="Add context, acceptance criteria, or notes…"
                  className="w-full bg-bg-tertiary border border-border-default rounded-md px-3 py-2 text-sm text-text-primary focus:border-accent-primary focus:outline-none resize-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-text-secondary">Priority</label>
                  <select
                    value={taskForm.priority}
                    onChange={(e) => setTaskForm((t) => ({ ...t, priority: e.target.value }))}
                    className="bg-bg-tertiary border border-border-default rounded-md px-2.5 py-2 text-sm text-text-primary"
                  >
                    {PRIORITY_OPTIONS.map((p) => (
                      <option key={p} value={p}>{PRIORITY_META[p].label}</option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-text-secondary">Due date</label>
                  <input
                    type="date"
                    value={taskForm.dueDate}
                    onChange={(e) => setTaskForm((t) => ({ ...t, dueDate: e.target.value }))}
                    className="bg-bg-tertiary border border-border-default rounded-md px-2.5 py-2 text-sm text-text-primary"
                  />
                </div>
              </div>
              {taskModal.mode === 'edit' && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-text-secondary">
                    Status
                    {taskModal.task?.assignedTo !== user?.id && (
                      <span className="ml-2 text-[11px] font-normal text-text-faint">(assignee only)</span>
                    )}
                  </label>
                  <select
                    value={taskForm.status}
                    disabled={taskModal.task?.assignedTo !== user?.id}
                    onChange={(e) => setTaskForm((t) => ({ ...t, status: e.target.value }))}
                    className="bg-bg-tertiary border border-border-default rounded-md px-2.5 py-2 text-sm text-text-primary disabled:opacity-50"
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>{STATUS_META[st].label}</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-text-secondary">Assignee</label>
                <select
                  value={taskForm.assignedTo}
                  onChange={(e) => setTaskForm((t) => ({ ...t, assignedTo: e.target.value }))}
                  className="bg-bg-tertiary border border-border-default rounded-md px-2.5 py-2 text-sm text-text-primary"
                >
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.userId} value={m.userId}>{getUserLabel(m.userId)} ({m.role})</option>
                  ))}
                </select>
              </div>
              <div className="mt-auto pt-4 border-t border-border-muted flex items-center justify-between gap-2">
                {taskModal.mode === 'edit' ? (
                  <button
                    type="button"
                    onClick={() => {
                      const t = taskModal.task
                      setTaskModal(null)
                      handleDeleteTask(t)
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs text-[#f87171] hover:bg-[rgba(220,59,59,0.12)]"
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex gap-2">
                  <button type="button" onClick={() => setTaskModal(null)} className="px-3.5 py-1.5 rounded-md text-xs border border-border-default text-text-secondary">
                    Cancel
                  </button>
                  <button type="submit" disabled={taskSaving} className="px-4 py-1.5 rounded-md text-xs font-semibold bg-accent-primary text-accent-fg hover:bg-accent-hover disabled:opacity-60">
                    {taskModal.mode === 'create' ? 'Create task' : 'Save changes'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── New / Rename Doc / Sheet Modal ── */}
      {pageModal && (
        <Modal
          title={
            pageModal.renameId
              ? pageModal.type === 'doc' ? 'Rename document' : 'Rename spreadsheet'
              : pageModal.type === 'doc' ? 'New document' : 'New spreadsheet'
          }
          onClose={() => setPageModal(null)}
        >
          <form onSubmit={handleSaveNewPage} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-text-secondary">
                {pageModal.type === 'doc' ? 'Document title' : 'Sheet name'}
              </label>
              <input
                type="text"
                autoFocus
                maxLength={80}
                value={pageTitleInput}
                onChange={(e) => setPageTitleInput(e.target.value)}
                placeholder={
                  pageModal.type === 'doc'
                    ? 'e.g. Architecture Spec, Meeting Notes'
                    : 'e.g. Sprint Budget, Metrics Tracker'
                }
                className="w-full bg-bg-tertiary border border-border-default rounded-md px-3 py-2 text-sm text-text-primary placeholder:text-text-faint focus:border-accent-primary focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPageModal(null)}
                className="px-3.5 py-1.5 rounded-md text-xs border border-border-default text-text-secondary hover:bg-bg-elevated"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-semibold bg-accent-primary text-accent-fg hover:bg-accent-hover"
              >
                <Plus size={13} />
                {pageModal.renameId ? 'Save name' : `Create ${pageModal.type === 'doc' ? 'doc' : 'sheet'}`}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ── Styled Confirmation Modal ── */}
      {confirmModal && (
        <Modal title={confirmModal.title} onClose={() => !confirmBusy && setConfirmModal(null)}>
          <div className="flex flex-col gap-5">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-[rgba(220,59,59,0.12)] border border-[rgba(220,59,59,0.28)] text-[#f87171] flex items-center justify-center shrink-0">
                <Trash2 size={16} />
              </div>
              <p className="text-sm text-text-secondary leading-relaxed">
                {confirmModal.message}
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setConfirmModal(null)}
                className="px-3.5 py-1.5 rounded-md text-xs border border-border-default text-text-secondary hover:bg-bg-elevated disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={async () => {
                  setConfirmBusy(true)
                  try {
                    await confirmModal.onConfirm()
                    setConfirmModal(null)
                  } finally {
                    setConfirmBusy(false)
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-semibold bg-[#dc3b3b] text-white hover:bg-[#ef4444] disabled:opacity-60"
              >
                {confirmBusy && <Loader2 size={12} className="animate-spin" />}
                {confirmModal.confirmLabel || 'Delete'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* ── Add Member Modal ── */}
      {memberModalOpen && (
        <Modal title="Add member" onClose={() => setMemberModalOpen(false)}>
          <form onSubmit={handleAddMember} className="flex flex-col gap-4">
            <input
              type="text"
              autoFocus
              value={memberForm.username}
              onChange={(e) => setMemberForm((m) => ({ ...m, username: e.target.value }))}
              placeholder="Username"
              className="w-full bg-bg-tertiary border border-border-default rounded-md px-3 py-2 text-sm text-text-primary focus:border-accent-primary focus:outline-none"
            />
            <select
              value={memberForm.role}
              onChange={(e) => setMemberForm((m) => ({ ...m, role: e.target.value }))}
              className="bg-bg-tertiary border border-border-default rounded-md px-2.5 py-2 text-sm text-text-primary"
            >
              {ROLE_OPTIONS.map((role) => (
                <option key={role} value={role}>{role}</option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setMemberModalOpen(false)} className="px-3.5 py-1.5 rounded-md text-xs border border-border-default text-text-secondary">
                Cancel
              </button>
              <button type="submit" disabled={memberSaving} className="px-4 py-1.5 rounded-md text-xs font-semibold bg-accent-primary text-accent-fg hover:bg-accent-hover disabled:opacity-60">
                Add member
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
