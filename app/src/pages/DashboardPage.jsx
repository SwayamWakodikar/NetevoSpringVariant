import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Plus, Users, FolderKanban, CheckSquare, FileText, Table2, LogOut,
  Trash2, Edit2, X, Loader2, AlertCircle, Calendar, Flag,
  RefreshCw, UserPlus, ChevronRight, Circle, Clock, CheckCircle2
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
import CollaborativeEditor from '../components/CollaborativeEditor'
import CollaborativeSheet from '../components/CollaborativeSheet'

const STATUS_OPTIONS = ['TODO', 'IN_PROGRESS', 'DONE']
const PRIORITY_OPTIONS = ['LOW', 'MEDIUM', 'HIGH']
const ROLE_OPTIONS = ['OWNER', 'ADMIN', 'MEMBER']

const STATUS_META = {
  TODO: { label: 'To Do', icon: Circle, className: 'text-text-muted bg-bg-elevated border-border-default' },
  IN_PROGRESS: { label: 'In Progress', icon: Clock, className: 'text-status-orange bg-[rgba(210,153,34,0.12)] border-[rgba(210,153,34,0.3)]' },
  DONE: { label: 'Done', icon: CheckCircle2, className: 'text-status-green bg-[rgba(63,185,80,0.12)] border-[rgba(63,185,80,0.3)]' },
}

const PRIORITY_META = {
  LOW: { label: 'Low', className: 'text-status-blue bg-[rgba(88,166,255,0.1)] border-[rgba(88,166,255,0.25)]' },
  MEDIUM: { label: 'Medium', className: 'text-status-orange bg-[rgba(210,153,34,0.1)] border-[rgba(210,153,34,0.25)]' },
  HIGH: { label: 'High', className: 'text-status-red bg-[rgba(218,54,51,0.1)] border-[rgba(218,54,51,0.25)]' },
}

function Modal({ title, onClose, children }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-border-default bg-bg-secondary shadow-2xl animate-[fadeInUp_0.2s_ease_both]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border-muted">
          <h3 className="text-base font-semibold text-text-primary">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-text-muted hover:text-text-primary hover:bg-bg-elevated transition-colors"
          >
            <X size={16} />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}

function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-[rgba(218,54,51,0.3)] bg-[rgba(218,54,51,0.06)] p-8 text-center">
      <AlertCircle size={24} className="text-status-red" />
      <p className="text-sm text-text-secondary max-w-md">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-border-default bg-bg-elevated text-text-primary hover:bg-border-default transition-colors"
        >
          <RefreshCw size={13} /> Retry
        </button>
      )}
    </div>
  )
}

function LoadingState({ label = 'Loading…' }) {
  return (
    <div className="flex items-center justify-center gap-2 py-12 text-sm text-text-muted">
      <Loader2 size={16} className="animate-spin text-accent-primary" />
      <span>{label}</span>
    </div>
  )
}

export default function DashboardPage() {
  const navigate = useNavigate()
  const { addToast } = useToast()
  const { user, token, logout } = useAuth()

  // Workspaces
  const [workspaces, setWorkspaces] = useState([])
  const [wsLoading, setWsLoading] = useState(true)
  const [wsError, setWsError] = useState('')
  const [activeWorkspaceId, setActiveWorkspaceId] = useState(null)

  // Projects
  const [projects, setProjects] = useState([])
  const [projLoading, setProjLoading] = useState(false)
  const [projError, setProjError] = useState('')
  const [activeProjectId, setActiveProjectId] = useState(null)

  // Members
  const [members, setMembers] = useState([])
  const [membersLoading, setMembersLoading] = useState(false)
  const [membersError, setMembersError] = useState('')
  const [userCache, setUserCache] = useState({})

  // Tasks
  const [tasks, setTasks] = useState([])
  const [tasksLoading, setTasksLoading] = useState(false)
  const [tasksError, setTasksError] = useState('')
  const [taskStatusFilter, setTaskStatusFilter] = useState('ALL')

  // Active view tab inside workspace: 'tasks' | 'doc' | 'members'
  const [activeTab, setActiveTab] = useState('tasks')

  // Modals
  const [wsModal, setWsModal] = useState(null) // { mode: 'create' | 'rename', workspace? }
  const [wsNameInput, setWsNameInput] = useState('')
  const [wsSaving, setWsSaving] = useState(false)

  const [projModal, setProjModal] = useState(null) // { mode: 'create' | 'edit', project? }
  const [projForm, setProjForm] = useState({ name: '', description: '' })
  const [projSaving, setProjSaving] = useState(false)

  const [taskModal, setTaskModal] = useState(null) // { mode: 'create' | 'edit', task? }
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

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) || null
  const activeProject = projects.find((p) => p.id === activeProjectId) || null

  const userInitials = (user?.username || user?.email || 'U').slice(0, 2).toUpperCase()

  // Seed current user into cache
  useEffect(() => {
    if (user?.id) {
      setUserCache((prev) => ({ ...prev, [user.id]: user }))
    }
  }, [user])

  const resolveUsers = useCallback(async (userIds) => {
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
  }, [userCache])

  const getUserLabel = (userId) => {
    if (!userId) return 'Unassigned'
    const u = userCache[userId]
    if (u) return u.username || u.email
    return `${userId.slice(0, 8)}…`
  }

  // ── Load Workspaces ──
  const loadWorkspaces = useCallback(async () => {
    setWsLoading(true)
    setWsError('')
    try {
      const res = await workspaceAPI.list()
      const list = Array.isArray(res.data) ? res.data : []
      setWorkspaces(list)
      setActiveWorkspaceId((prev) => {
        if (prev && list.some((w) => w.id === prev)) return prev
        return list[0]?.id || null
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

  // ── Load Projects & Members when active workspace changes ──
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
      setActiveProjectId((prev) => {
        if (prev && list.some((p) => p.id === prev)) return prev
        return list[0]?.id || null
      })
    } catch (err) {
      setProjError(getErrorMessage(err, 'Failed to load projects.'))
      setProjects([])
      setActiveProjectId(null)
    } finally {
      setProjLoading(false)
    }
  }, [])

  const loadMembers = useCallback(async (workspaceId) => {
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
  }, [resolveUsers])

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

  // ── Load Tasks when active project or filter changes ──
  const loadTasks = useCallback(async (workspaceId, projectId, statusFilter) => {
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
  }, [resolveUsers])

  useEffect(() => {
    if (activeWorkspaceId && activeProjectId) {
      loadTasks(activeWorkspaceId, activeProjectId, taskStatusFilter)
    } else {
      setTasks([])
    }
  }, [activeWorkspaceId, activeProjectId, taskStatusFilter, loadTasks])

  // ── Handlers: Auth ──
  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  // ── Handlers: Workspaces ──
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
    if (!name) {
      addToast('Workspace name is required.', 'warning')
      return
    }
    setWsSaving(true)
    try {
      if (wsModal.mode === 'create') {
        const res = await workspaceAPI.create({ workspaceName: name })
        const created = res.data
        setWorkspaces((prev) => [...prev, created])
        setActiveWorkspaceId(created.id)
        setActiveTab('tasks')
        addToast('Workspace created.', 'success')
      } else {
        const res = await workspaceAPI.rename(wsModal.workspace.id, { workspaceName: name })
        setWorkspaces((prev) =>
          prev.map((w) => (w.id === wsModal.workspace.id ? res.data : w))
        )
        addToast('Workspace renamed.', 'success')
      }
      setWsModal(null)
    } catch (err) {
      addToast(getErrorMessage(err, 'Failed to save workspace.'), 'error')
    } finally {
      setWsSaving(false)
    }
  }

  const handleDeleteWorkspace = async (ws) => {
    if (!window.confirm(`Delete workspace "${ws.workspaceName}"? This cannot be undone.`)) return
    try {
      await workspaceAPI.remove(ws.id)
      const remaining = workspaces.filter((w) => w.id !== ws.id)
      setWorkspaces(remaining)
      if (activeWorkspaceId === ws.id) {
        setActiveWorkspaceId(remaining[0]?.id || null)
      }
      addToast('Workspace deleted.', 'success')
    } catch (err) {
      addToast(getErrorMessage(err, 'Failed to delete workspace.'), 'error')
    }
  }

  // ── Handlers: Projects ──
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
    if (!name) {
      addToast('Project name is required.', 'warning')
      return
    }
    setProjSaving(true)
    try {
      if (projModal.mode === 'create') {
        const res = await projectAPI.create(activeWorkspaceId, {
          name,
          description: projForm.description.trim(),
        })
        setProjects((prev) => [...prev, res.data])
        setActiveProjectId(res.data.id)
        setActiveTab('tasks')
        addToast('Project created.', 'success')
      } else {
        const res = await projectAPI.update(activeWorkspaceId, projModal.project.id, {
          name,
          description: projForm.description.trim(),
        })
        setProjects((prev) =>
          prev.map((p) => (p.id === projModal.project.id ? res.data : p))
        )
        addToast('Project updated.', 'success')
      }
      setProjModal(null)
    } catch (err) {
      addToast(getErrorMessage(err, 'Failed to save project.'), 'error')
    } finally {
      setProjSaving(false)
    }
  }

  const handleDeleteProject = async (proj) => {
    if (!activeWorkspaceId) return
    if (!window.confirm(`Delete project "${proj.name}"?`)) return
    try {
      await projectAPI.remove(activeWorkspaceId, proj.id)
      const remaining = projects.filter((p) => p.id !== proj.id)
      setProjects(remaining)
      if (activeProjectId === proj.id) {
        setActiveProjectId(remaining[0]?.id || null)
      }
      addToast('Project deleted.', 'success')
    } catch (err) {
      addToast(getErrorMessage(err, 'Failed to delete project.'), 'error')
    }
  }

  // ── Handlers: Tasks ──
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
    if (!title) {
      addToast('Task title is required.', 'warning')
      return
    }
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
        await taskAPI.update(activeWorkspaceId, activeProjectId, taskModal.task.id, {
          title,
          description: taskForm.description.trim() || null,
          priority: taskForm.priority,
          status: taskForm.status,
          dueDate: taskForm.dueDate || null,
          assignedTo: taskForm.assignedTo || null,
        })
        addToast('Task updated.', 'success')
      }
      setTaskModal(null)
      loadTasks(activeWorkspaceId, activeProjectId, taskStatusFilter)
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
    } catch (err) {
      addToast(getErrorMessage(err, 'Failed to update task status.'), 'error')
    }
  }

  const handleDeleteTask = async (task) => {
    if (!activeWorkspaceId || !activeProjectId) return
    if (!window.confirm(`Delete task "${task.title}"?`)) return
    try {
      await taskAPI.remove(activeWorkspaceId, activeProjectId, task.id)
      setTasks((prev) => prev.filter((t) => t.id !== task.id))
      addToast('Task deleted.', 'success')
    } catch (err) {
      addToast(getErrorMessage(err, 'Failed to delete task.'), 'error')
    }
  }

  // ── Handlers: Members ──
  const handleAddMember = async (e) => {
    e.preventDefault()
    if (!activeWorkspaceId) return
    const username = memberForm.username.trim()
    if (!username) {
      addToast('Username is required.', 'warning')
      return
    }
    setMemberSaving(true)
    try {
      const userRes = await userAPI.getByUsername(username)
      const targetUser = userRes.data
      await memberAPI.add(activeWorkspaceId, { userId: targetUser.id, role: memberForm.role })
      setUserCache((prev) => ({ ...prev, [targetUser.id]: targetUser }))
      setMemberModalOpen(false)
      setMemberForm({ username: '', role: 'MEMBER' })
      addToast(`Added ${targetUser.username} to workspace.`, 'success')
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

  const handleRemoveMember = async (member) => {
    if (!activeWorkspaceId) return
    if (!window.confirm(`Remove ${getUserLabel(member.userId)} from this workspace?`)) return
    try {
      await memberAPI.remove(activeWorkspaceId, member.userId)
      setMembers((prev) => prev.filter((m) => m.userId !== member.userId))
      addToast('Member removed.', 'success')
    } catch (err) {
      addToast(getErrorMessage(err, 'Failed to remove member.'), 'error')
    }
  }

  return (
    <div className="flex h-screen bg-bg-primary text-text-primary overflow-hidden">
      {/* ── Sidebar ── */}
      <aside className="w-64 shrink-0 border-r border-border-muted bg-bg-secondary flex flex-col">
        {/* Brand */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-border-muted">
          <div className="flex items-center gap-2 font-semibold text-sm text-text-primary">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="text-accent-primary">
              <path d="M4 4L12 8L20 4V16L12 20L4 16V4Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              <path d="M12 8V20" stroke="currentColor" strokeWidth="2" />
              <path d="M4 4L12 8" stroke="currentColor" strokeWidth="2" />
              <path d="M20 4L12 8" stroke="currentColor" strokeWidth="2" />
            </svg>
            <span>Netevo</span>
          </div>
          <button
            type="button"
            onClick={openCreateWorkspace}
            title="New workspace"
            className="p-1 rounded-md text-text-muted hover:text-text-primary hover:bg-bg-elevated transition-colors"
          >
            <Plus size={16} />
          </button>
        </div>

        {/* Scrollable Nav */}
        <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-5">
          {/* Workspaces */}
          <div>
            <div className="flex items-center justify-between px-2 mb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-faint">
                Workspaces
              </span>
              <button
                type="button"
                onClick={openCreateWorkspace}
                className="text-[11px] text-text-muted hover:text-text-primary transition-colors"
              >
                + New
              </button>
            </div>

            {wsLoading ? (
              <div className="flex items-center gap-2 px-2 py-2 text-xs text-text-muted">
                <Loader2 size={13} className="animate-spin" /> Loading…
              </div>
            ) : wsError ? (
              <div className="px-2 py-2 text-xs text-status-red">
                <p className="mb-1">{wsError}</p>
                <button
                  type="button"
                  onClick={loadWorkspaces}
                  className="underline text-text-secondary hover:text-text-primary"
                >
                  Retry
                </button>
              </div>
            ) : workspaces.length === 0 ? (
              <p className="px-2 py-2 text-xs text-text-faint">No workspaces yet.</p>
            ) : (
              <div className="flex flex-col gap-0.5">
                {workspaces.map((ws) => {
                  const isActive = ws.id === activeWorkspaceId
                  return (
                    <div
                      key={ws.id}
                      className={`group flex items-center justify-between gap-1 px-2.5 py-2 rounded-md text-sm cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-bg-elevated text-text-primary font-medium'
                          : 'text-text-muted hover:bg-bg-tertiary hover:text-text-primary'
                      }`}
                      onClick={() => {
                        setActiveWorkspaceId(ws.id)
                        setActiveTab('tasks')
                      }}
                    >
                      <span className="truncate">{ws.workspaceName}</span>
                      <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            openRenameWorkspace(ws)
                          }}
                          title="Rename workspace"
                          className="p-1 rounded hover:bg-border-default text-text-muted hover:text-text-primary"
                        >
                          <Edit2 size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleDeleteWorkspace(ws)
                          }}
                          title="Delete workspace"
                          className="p-1 rounded hover:bg-[rgba(218,54,51,0.2)] text-text-muted hover:text-status-red"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Active Workspace Projects & Members */}
          {activeWorkspace && (
            <>
              <div>
                <div className="flex items-center justify-between px-2 mb-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-text-faint">
                    Projects
                  </span>
                  <button
                    type="button"
                    onClick={openCreateProject}
                    className="text-[11px] text-text-muted hover:text-text-primary transition-colors"
                  >
                    + New
                  </button>
                </div>

                {projLoading ? (
                  <div className="flex items-center gap-2 px-2 py-2 text-xs text-text-muted">
                    <Loader2 size={13} className="animate-spin" /> Loading…
                  </div>
                ) : projError ? (
                  <div className="px-2 py-2 text-xs text-status-red">
                    <p className="mb-1">{projError}</p>
                    <button
                      type="button"
                      onClick={() => loadProjects(activeWorkspaceId)}
                      className="underline text-text-secondary hover:text-text-primary"
                    >
                      Retry
                    </button>
                  </div>
                ) : projects.length === 0 ? (
                  <p className="px-2 py-2 text-xs text-text-faint">No projects yet.</p>
                ) : (
                  <div className="flex flex-col gap-0.5">
                    {projects.map((proj) => {
                      const isActive = proj.id === activeProjectId && activeTab !== 'members'
                      return (
                        <button
                          key={proj.id}
                          type="button"
                          onClick={() => {
                            setActiveProjectId(proj.id)
                            if (activeTab === 'members') setActiveTab('tasks')
                          }}
                          className={`flex items-center gap-2 w-full text-left px-2.5 py-2 rounded-md text-sm transition-colors ${
                            isActive
                              ? 'bg-[rgba(124,92,191,0.16)] text-text-primary font-medium'
                              : 'text-text-muted hover:bg-bg-tertiary hover:text-text-primary'
                          }`}
                        >
                          <FolderKanban size={14} className="shrink-0" />
                          <span className="truncate">{proj.name}</span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              <div>
                <div className="px-2 mb-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-text-faint">
                    Workspace
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('members')}
                  className={`flex items-center justify-between w-full px-2.5 py-2 rounded-md text-sm transition-colors ${
                    activeTab === 'members'
                      ? 'bg-[rgba(124,92,191,0.16)] text-text-primary font-medium'
                      : 'text-text-muted hover:bg-bg-tertiary hover:text-text-primary'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Users size={14} /> Members
                  </span>
                  <span className="text-xs text-text-faint">{members.length}</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* User footer */}
        <div className="p-3 border-t border-border-muted flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-accent-primary text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {userInitials}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-text-primary truncate">{user?.username || 'User'}</p>
              <p className="text-[11px] text-text-faint truncate">{user?.email || ''}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="p-1.5 rounded-md text-text-muted hover:text-status-red hover:bg-[rgba(218,54,51,0.12)] transition-colors shrink-0"
          >
            <LogOut size={15} />
          </button>
        </div>
      </aside>

      {/* ── Main Content ── */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <header className="h-14 shrink-0 px-6 border-b border-border-muted bg-bg-secondary/60 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-0 text-sm">
            {activeWorkspace ? (
              <>
                <span className="font-semibold text-text-primary truncate">
                  {activeWorkspace.workspaceName}
                </span>
                {activeTab === 'members' ? (
                  <>
                    <ChevronRight size={14} className="text-text-faint shrink-0" />
                    <span className="text-text-secondary">Members</span>
                  </>
                ) : activeProject ? (
                  <>
                    <ChevronRight size={14} className="text-text-faint shrink-0" />
                    <span className="text-text-secondary truncate">{activeProject.name}</span>
                  </>
                ) : null}
              </>
            ) : (
              <span className="text-text-muted">Dashboard</span>
            )}
          </div>

          {activeWorkspace && (
            <div className="flex items-center gap-2 shrink-0">
              {activeProject && activeTab !== 'members' && (
                <>
                  <div className="flex items-center rounded-lg border border-border-muted bg-bg-primary p-0.5">
                    <button
                      type="button"
                      onClick={() => setActiveTab('tasks')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                        activeTab === 'tasks'
                          ? 'bg-bg-elevated text-text-primary'
                          : 'text-text-muted hover:text-text-primary'
                      }`}
                    >
                      <CheckSquare size={13} /> Tasks
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('doc')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                        activeTab === 'doc'
                          ? 'bg-bg-elevated text-text-primary'
                          : 'text-text-muted hover:text-text-primary'
                      }`}
                    >
                      <FileText size={13} /> Doc
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('sheet')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                        activeTab === 'sheet'
                          ? 'bg-bg-elevated text-text-primary'
                          : 'text-text-muted hover:text-text-primary'
                      }`}
                    >
                      <Table2 size={13} /> Sheet
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEditProject(activeProject)}
                    title="Edit project"
                    className="p-1.5 rounded-md border border-border-default text-text-muted hover:text-text-primary hover:bg-bg-elevated transition-colors"
                  >
                    <Edit2 size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteProject(activeProject)}
                    title="Delete project"
                    className="p-1.5 rounded-md border border-border-default text-text-muted hover:text-status-red hover:bg-[rgba(218,54,51,0.12)] transition-colors"
                  >
                    <Trash2 size={14} />
                  </button>
                </>
              )}
            </div>
          )}
        </header>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {wsLoading ? (
            <LoadingState label="Loading workspaces…" />
          ) : wsError ? (
            <ErrorState message={wsError} onRetry={loadWorkspaces} />
          ) : !activeWorkspace ? (
            <div className="flex flex-col items-center justify-center h-full text-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-bg-secondary border border-border-default flex items-center justify-center text-accent-primary">
                <FolderKanban size={24} />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-text-primary mb-1">No workspaces yet</h2>
                <p className="text-sm text-text-muted max-w-sm">
                  Create your first workspace to start organizing projects, tasks, and collaborative docs.
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateWorkspace}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium bg-accent-primary text-white hover:bg-accent-hover transition-colors"
              >
                <Plus size={16} /> Create workspace
              </button>
            </div>
          ) : activeTab === 'members' ? (
            /* ── MEMBERS VIEW ── */
            <div className="max-w-4xl mx-auto flex flex-col gap-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl font-bold text-text-primary">Members</h1>
                  <p className="text-sm text-text-muted">Manage access to {activeWorkspace.workspaceName}.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setMemberModalOpen(true)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-sm font-medium bg-accent-primary text-white hover:bg-accent-hover transition-colors"
                >
                  <UserPlus size={15} /> Add member
                </button>
              </div>

              {membersLoading ? (
                <LoadingState label="Loading members…" />
              ) : membersError ? (
                <ErrorState message={membersError} onRetry={() => loadMembers(activeWorkspaceId)} />
              ) : members.length === 0 ? (
                <div className="rounded-xl border border-border-muted bg-bg-secondary p-10 text-center text-sm text-text-muted">
                  No members in this workspace.
                </div>
              ) : (
                <div className="rounded-xl border border-border-default bg-bg-secondary overflow-hidden">
                  <div className="divide-y divide-border-muted">
                    {members.map((member) => {
                      const info = userCache[member.userId]
                      const display = info ? info.username || info.email : member.userId
                      const initials = (info?.username || info?.email || member.userId || 'U')
                        .slice(0, 2)
                        .toUpperCase()
                      return (
                        <div
                          key={member.userId}
                          className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-8 h-8 rounded-full bg-bg-elevated border border-border-default flex items-center justify-center text-xs font-semibold text-text-primary shrink-0">
                              {initials}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-text-primary truncate">
                                {display}
                                {member.userId === user?.id && (
                                  <span className="ml-2 text-[11px] text-text-faint">(you)</span>
                                )}
                              </p>
                              <p className="text-xs text-text-faint truncate">
                                {info?.email || member.userId}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <select
                              value={member.role}
                              onChange={(e) => handleUpdateMemberRole(member, e.target.value)}
                              className="bg-bg-elevated border border-border-default rounded-md px-2.5 py-1.5 text-xs text-text-primary focus:border-accent-primary focus:outline-none"
                            >
                              {ROLE_OPTIONS.map((role) => (
                                <option key={role} value={role}>
                                  {role}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => handleRemoveMember(member)}
                              title="Remove member"
                              className="p-1.5 rounded-md text-text-muted hover:text-status-red hover:bg-[rgba(218,54,51,0.12)] transition-colors"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : projLoading ? (
            <LoadingState label="Loading projects…" />
          ) : projError ? (
            <ErrorState message={projError} onRetry={() => loadProjects(activeWorkspaceId)} />
          ) : !activeProject ? (
            <div className="flex flex-col items-center justify-center h-full text-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-bg-secondary border border-border-default flex items-center justify-center text-accent-primary">
                <FolderKanban size={24} />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-text-primary mb-1">No projects in this workspace</h2>
                <p className="text-sm text-text-muted max-w-sm">
                  Create a project to track tasks and edit its real-time collaborative document.
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateProject}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium bg-accent-primary text-white hover:bg-accent-hover transition-colors"
              >
                <Plus size={16} /> Create project
              </button>
            </div>
          ) : activeTab === 'doc' ? (
            /* ── COLLABORATIVE DOC VIEW ── */
            <div className="max-w-5xl mx-auto flex flex-col gap-4">
              <div>
                <h1 className="text-xl font-bold text-text-primary">{activeProject.name}</h1>
                {activeProject.description && (
                  <p className="text-sm text-text-muted mt-0.5">{activeProject.description}</p>
                )}
              </div>
              <CollaborativeEditor
                key={`${activeWorkspaceId}:${activeProjectId}`}
                workspaceId={activeWorkspaceId}
                projectId={activeProjectId}
                token={token}
              />
            </div>
          ) : activeTab === 'sheet' ? (
            /* ── COLLABORATIVE SHEET VIEW ── */
            <div className="max-w-6xl mx-auto flex flex-col gap-4">
              <div>
                <h1 className="text-xl font-bold text-text-primary">{activeProject.name}</h1>
                {activeProject.description && (
                  <p className="text-sm text-text-muted mt-0.5">{activeProject.description}</p>
                )}
              </div>
              <CollaborativeSheet
                key={`${activeWorkspaceId}:${activeProjectId}:sheet`}
                workspaceId={activeWorkspaceId}
                projectId={activeProjectId}
                token={token}
              />
            </div>
          ) : (
            /* ── TASKS VIEW ── */
            <div className="max-w-5xl mx-auto flex flex-col gap-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-xl font-bold text-text-primary">{activeProject.name}</h1>
                  {activeProject.description && (
                    <p className="text-sm text-text-muted mt-0.5">{activeProject.description}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={openCreateTask}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-sm font-medium bg-accent-primary text-white hover:bg-accent-hover transition-colors"
                >
                  <Plus size={15} /> New task
                </button>
              </div>

              {/* Status filters */}
              <div className="flex flex-wrap items-center gap-1.5">
                {['ALL', ...STATUS_OPTIONS].map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setTaskStatusFilter(status)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                      taskStatusFilter === status
                        ? 'bg-[rgba(124,92,191,0.16)] border-accent-primary text-text-primary'
                        : 'bg-bg-secondary border-border-muted text-text-muted hover:text-text-primary hover:border-border-default'
                    }`}
                  >
                    {status === 'ALL' ? 'All' : STATUS_META[status].label}
                  </button>
                ))}
              </div>

              {tasksLoading ? (
                <LoadingState label="Loading tasks…" />
              ) : tasksError ? (
                <ErrorState
                  message={tasksError}
                  onRetry={() => loadTasks(activeWorkspaceId, activeProjectId, taskStatusFilter)}
                />
              ) : tasks.length === 0 ? (
                <div className="rounded-xl border border-border-muted bg-bg-secondary p-10 text-center flex flex-col items-center gap-3">
                  <CheckSquare size={24} className="text-text-faint" />
                  <p className="text-sm text-text-muted">
                    {taskStatusFilter === 'ALL'
                      ? 'No tasks yet in this project.'
                      : `No tasks with status "${STATUS_META[taskStatusFilter].label}".`}
                  </p>
                  {taskStatusFilter === 'ALL' && (
                    <button
                      type="button"
                      onClick={openCreateTask}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-border-default bg-bg-elevated text-text-primary hover:bg-border-default transition-colors"
                    >
                      <Plus size={13} /> Add first task
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {tasks.map((task) => {
                    const pMeta = PRIORITY_META[task.priority] || PRIORITY_META.MEDIUM
                    const sMeta = STATUS_META[task.status] || STATUS_META.TODO
                    return (
                      <div
                        key={task.id}
                        className="rounded-xl border border-border-default bg-bg-secondary p-4 flex flex-col gap-3 hover:border-[#484f58] transition-colors"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <h3 className="text-sm font-semibold text-text-primary">{task.title}</h3>
                            {task.description && (
                              <p className="text-xs text-text-muted mt-1 leading-relaxed">
                                {task.description}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditTask(task)}
                              title="Edit task"
                              className="p-1.5 rounded-md text-text-muted hover:text-text-primary hover:bg-bg-elevated transition-colors"
                            >
                              <Edit2 size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTask(task)}
                              title="Delete task"
                              className="p-1.5 rounded-md text-text-muted hover:text-status-red hover:bg-[rgba(218,54,51,0.12)] transition-colors"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 text-xs">
                          <select
                            value={task.status}
                            onChange={(e) => handleTaskStatusChange(task, e.target.value)}
                            className={`rounded-md border px-2 py-1 text-xs font-medium focus:outline-none ${sMeta.className}`}
                          >
                            {STATUS_OPTIONS.map((st) => (
                              <option key={st} value={st} className="bg-bg-secondary text-text-primary">
                                {STATUS_META[st].label}
                              </option>
                            ))}
                          </select>

                          <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-medium ${pMeta.className}`}>
                            <Flag size={11} /> {pMeta.label}
                          </span>

                          {task.dueDate && (
                            <span className="inline-flex items-center gap-1 text-text-muted">
                              <Calendar size={12} /> {task.dueDate}
                            </span>
                          )}

                          <span className="inline-flex items-center gap-1 text-text-muted ml-auto">
                            <Users size={12} /> {getUserLabel(task.assignedTo)}
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* ── Workspace Modal ── */}
      {wsModal && (
        <Modal
          title={wsModal.mode === 'create' ? 'New workspace' : 'Rename workspace'}
          onClose={() => setWsModal(null)}
        >
          <form onSubmit={handleSaveWorkspace} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-text-secondary">Workspace name</label>
              <input
                type="text"
                autoFocus
                value={wsNameInput}
                onChange={(e) => setWsNameInput(e.target.value)}
                placeholder="Engineering"
                className="w-full bg-bg-elevated border border-border-default rounded-md px-3 py-2 text-sm text-text-primary placeholder:text-text-faint focus:border-accent-primary focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setWsModal(null)}
                className="px-3.5 py-2 rounded-md text-xs font-medium border border-border-default text-text-secondary hover:bg-bg-elevated"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={wsSaving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-medium bg-accent-primary text-white hover:bg-accent-hover disabled:opacity-60"
              >
                {wsSaving && <Loader2 size={13} className="animate-spin" />}
                {wsModal.mode === 'create' ? 'Create' : 'Save'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ── Project Modal ── */}
      {projModal && (
        <Modal
          title={projModal.mode === 'create' ? 'New project' : 'Edit project'}
          onClose={() => setProjModal(null)}
        >
          <form onSubmit={handleSaveProject} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-text-secondary">Name</label>
              <input
                type="text"
                autoFocus
                maxLength={100}
                value={projForm.name}
                onChange={(e) => setProjForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="Backend API"
                className="w-full bg-bg-elevated border border-border-default rounded-md px-3 py-2 text-sm text-text-primary placeholder:text-text-faint focus:border-accent-primary focus:outline-none"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-text-secondary">Description</label>
              <textarea
                rows={3}
                maxLength={500}
                value={projForm.description}
                onChange={(e) => setProjForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Optional description"
                className="w-full bg-bg-elevated border border-border-default rounded-md px-3 py-2 text-sm text-text-primary placeholder:text-text-faint focus:border-accent-primary focus:outline-none resize-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setProjModal(null)}
                className="px-3.5 py-2 rounded-md text-xs font-medium border border-border-default text-text-secondary hover:bg-bg-elevated"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={projSaving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-medium bg-accent-primary text-white hover:bg-accent-hover disabled:opacity-60"
              >
                {projSaving && <Loader2 size={13} className="animate-spin" />}
                {projModal.mode === 'create' ? 'Create' : 'Save'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ── Task Modal ── */}
      {taskModal && (
        <Modal
          title={taskModal.mode === 'create' ? 'New task' : 'Edit task'}
          onClose={() => setTaskModal(null)}
        >
          <form onSubmit={handleSaveTask} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-text-secondary">Title</label>
              <input
                type="text"
                autoFocus
                maxLength={200}
                value={taskForm.title}
                onChange={(e) => setTaskForm((t) => ({ ...t, title: e.target.value }))}
                placeholder="Implement auth middleware"
                className="w-full bg-bg-elevated border border-border-default rounded-md px-3 py-2 text-sm text-text-primary placeholder:text-text-faint focus:border-accent-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-text-secondary">Description</label>
              <textarea
                rows={3}
                maxLength={2000}
                value={taskForm.description}
                onChange={(e) => setTaskForm((t) => ({ ...t, description: e.target.value }))}
                placeholder="Optional details"
                className="w-full bg-bg-elevated border border-border-default rounded-md px-3 py-2 text-sm text-text-primary placeholder:text-text-faint focus:border-accent-primary focus:outline-none resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-text-secondary">Priority</label>
                <select
                  value={taskForm.priority}
                  onChange={(e) => setTaskForm((t) => ({ ...t, priority: e.target.value }))}
                  className="bg-bg-elevated border border-border-default rounded-md px-2.5 py-2 text-sm text-text-primary focus:border-accent-primary focus:outline-none"
                >
                  {PRIORITY_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {PRIORITY_META[p].label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-text-secondary">Due date</label>
                <input
                  type="date"
                  value={taskForm.dueDate}
                  onChange={(e) => setTaskForm((t) => ({ ...t, dueDate: e.target.value }))}
                  className="bg-bg-elevated border border-border-default rounded-md px-2.5 py-2 text-sm text-text-primary focus:border-accent-primary focus:outline-none"
                />
              </div>
            </div>

            {taskModal.mode === 'edit' && (
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-text-secondary">Status</label>
                <select
                  value={taskForm.status}
                  onChange={(e) => setTaskForm((t) => ({ ...t, status: e.target.value }))}
                  className="bg-bg-elevated border border-border-default rounded-md px-2.5 py-2 text-sm text-text-primary focus:border-accent-primary focus:outline-none"
                >
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {STATUS_META[st].label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-text-secondary">Assignee</label>
              <select
                value={taskForm.assignedTo}
                onChange={(e) => setTaskForm((t) => ({ ...t, assignedTo: e.target.value }))}
                className="bg-bg-elevated border border-border-default rounded-md px-2.5 py-2 text-sm text-text-primary focus:border-accent-primary focus:outline-none"
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {getUserLabel(m.userId)} ({m.role})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTaskModal(null)}
                className="px-3.5 py-2 rounded-md text-xs font-medium border border-border-default text-text-secondary hover:bg-bg-elevated"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={taskSaving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-medium bg-accent-primary text-white hover:bg-accent-hover disabled:opacity-60"
              >
                {taskSaving && <Loader2 size={13} className="animate-spin" />}
                {taskModal.mode === 'create' ? 'Create' : 'Save'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ── Add Member Modal ── */}
      {memberModalOpen && (
        <Modal title="Add member" onClose={() => setMemberModalOpen(false)}>
          <form onSubmit={handleAddMember} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-text-secondary">Username</label>
              <input
                type="text"
                autoFocus
                value={memberForm.username}
                onChange={(e) => setMemberForm((m) => ({ ...m, username: e.target.value }))}
                placeholder="janedoe"
                className="w-full bg-bg-elevated border border-border-default rounded-md px-3 py-2 text-sm text-text-primary placeholder:text-text-faint focus:border-accent-primary focus:outline-none"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-text-secondary">Role</label>
              <select
                value={memberForm.role}
                onChange={(e) => setMemberForm((m) => ({ ...m, role: e.target.value }))}
                className="bg-bg-elevated border border-border-default rounded-md px-2.5 py-2 text-sm text-text-primary focus:border-accent-primary focus:outline-none"
              >
                {ROLE_OPTIONS.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMemberModalOpen(false)}
                className="px-3.5 py-2 rounded-md text-xs font-medium border border-border-default text-text-secondary hover:bg-bg-elevated"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={memberSaving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-medium bg-accent-primary text-white hover:bg-accent-hover disabled:opacity-60"
              >
                {memberSaving && <Loader2 size={13} className="animate-spin" />}
                Add member
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
