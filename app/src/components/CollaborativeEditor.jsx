import { useEffect, useState, useCallback, useRef } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Collaboration from '@tiptap/extension-collaboration'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import * as Y from 'yjs'
import { WebsocketProvider } from 'y-websocket'
import {
  Bold, Italic, Strikethrough, Code, Heading1, Heading2,
  List, ListOrdered, ListTodo, Quote, FileCode, Loader2, WifiOff,
  Download, Copy, Check, Printer
} from 'lucide-react'

const PRESENCE_COLORS = ['#22c55e', '#f59e0b', '#2563eb', '#3b82f6', '#ef4444', '#71717a']

function pickPresenceColor(seed) {
  const str = String(seed || 'user')
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0
  }
  return PRESENCE_COLORS[Math.abs(hash) % PRESENCE_COLORS.length]
}

function htmlToMarkdown(html) {
  const tmp = document.createElement('div')
  tmp.innerHTML = html
  const walk = (node) => {
    if (node.nodeType === 3) return node.textContent
    if (node.nodeType !== 1) return ''
    const tag = node.tagName.toLowerCase()
    const inner = Array.from(node.childNodes).map(walk).join('')
    switch (tag) {
      case 'h1': return `# ${inner}\n\n`
      case 'h2': return `## ${inner}\n\n`
      case 'h3': return `### ${inner}\n\n`
      case 'p': return `${inner}\n\n`
      case 'strong':
      case 'b': return `**${inner}**`
      case 'em':
      case 'i': return `*${inner}*`
      case 's': return `~~${inner}~~`
      case 'code':
        return node.parentElement?.tagName.toLowerCase() === 'pre' ? inner : `\`${inner}\``
      case 'pre': return `\`\`\`\n${inner.trim()}\n\`\`\`\n\n`
      case 'blockquote': return inner.trim().split('\n').map((l) => `> ${l}`).join('\n') + '\n\n'
      case 'li': {
        if (node.hasAttribute('data-checked')) {
          const checked = node.getAttribute('data-checked') === 'true'
          return `- [${checked ? 'x' : ' '}] ${inner.trim()}\n`
        }
        return `- ${inner.trim()}\n`
      }
      case 'ul':
      case 'ol': return `${inner}\n`
      default: return inner
    }
  }
  return Array.from(tmp.childNodes).map(walk).join('').trim()
}

const SLASH_ITEMS = [
  { id: 'h1', label: 'Heading 1', desc: 'Large section heading', icon: Heading1, run: (ed) => ed.chain().focus().toggleHeading({ level: 1 }).run() },
  { id: 'h2', label: 'Heading 2', desc: 'Medium subheading', icon: Heading2, run: (ed) => ed.chain().focus().toggleHeading({ level: 2 }).run() },
  { id: 'todo', label: 'Checklist', desc: 'Track tasks with checkboxes', icon: ListTodo, run: (ed) => ed.chain().focus().toggleTaskList().run() },
  { id: 'bullet', label: 'Bullet list', desc: 'Simple unordered list', icon: List, run: (ed) => ed.chain().focus().toggleBulletList().run() },
  { id: 'ordered', label: 'Numbered list', desc: 'Sequential list', icon: ListOrdered, run: (ed) => ed.chain().focus().toggleOrderedList().run() },
  { id: 'quote', label: 'Callout / Quote', desc: 'Highlight key takeaway', icon: Quote, run: (ed) => ed.chain().focus().toggleBlockquote().run() },
  { id: 'code', label: 'Code block', desc: 'Monospace code snippet', icon: FileCode, run: (ed) => ed.chain().focus().toggleCodeBlock().run() },
]

function ToolbarButton({ active, onClick, title, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`p-1.5 rounded-md transition-colors ${
        active
          ? 'bg-accent-soft text-accent-hover'
          : 'text-text-muted hover:text-text-primary hover:bg-bg-tertiary'
      }`}
    >
      {children}
    </button>
  )
}

function TiptapSurface({ ydoc, status, project, title, activeUsers }) {
  const [wordCount, setWordCount] = useState(0)
  const [copiedHtml, setCopiedHtml] = useState(false)
  const [slashOpen, setSlashOpen] = useState(false)
  const [slashQuery, setSlashQuery] = useState('')
  const [slashIdx, setSlashIdx] = useState(0)
  const [slashRange, setSlashRange] = useState(null)
  const slashOpenRef = useRef(false)
  slashOpenRef.current = slashOpen

  const computeWordCount = useCallback((ed) => {
    const text = ed?.getText() || ''
    const trimmed = text.trim()
    setWordCount(trimmed ? trimmed.split(/\s+/).length : 0)
  }, [])

  const editor = useEditor({
    shouldRerenderOnTransaction: true,
    extensions: [
      StarterKit.configure({
        undoRedo: false,
      }),
      TaskList,
      TaskItem.configure({
        nested: true,
      }),
      Collaboration.configure({
        document: ydoc,
      }),
    ],
    editorProps: {
      attributes: {
        class: 'tiptap-editor',
      },
    },
    onCreate: ({ editor: ed }) => computeWordCount(ed),
    onUpdate: ({ editor: ed }) => {
      computeWordCount(ed)
      const { from } = ed.state.selection
      const textBefore = ed.state.doc.textBetween(Math.max(0, from - 24), from, '\n')
      const match = /(?:^|\s)\/([a-zA-Z0-9]*)$/.exec(textBefore)
      if (match) {
        setSlashQuery(match[1].toLowerCase())
        setSlashRange({ from: from - match[1].length - 1, to: from })
        setSlashOpen(true)
        setSlashIdx(0)
      } else {
        setSlashOpen(false)
      }
    },
  }, [ydoc])

  const filteredSlash = SLASH_ITEMS.filter(
    (item) =>
      !slashQuery ||
      item.label.toLowerCase().includes(slashQuery) ||
      item.id.includes(slashQuery)
  )

  const applySlashItem = useCallback(
    (item) => {
      if (!editor || !item) return
      if (slashRange) {
        editor.chain().focus().deleteRange(slashRange).run()
      }
      item.run(editor)
      setSlashOpen(false)
      setSlashQuery('')
      setSlashRange(null)
    },
    [editor, slashRange]
  )

  const handleExportMd = () => {
    if (!editor) return
    const md = `# ${title || project?.name || 'Document'}\n\n${htmlToMarkdown(editor.getHTML())}\n`
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${(title || project?.name || 'document').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleCopyHtml = async () => {
    if (!editor) return
    try {
      await navigator.clipboard.writeText(editor.getHTML())
      setCopiedHtml(true)
      setTimeout(() => setCopiedHtml(false), 1600)
    } catch {
      // ignore
    }
  }

  const displayTitle = title || project?.name || 'Document'
  const readingMins = Math.max(1, Math.ceil(wordCount / 200))

  return (
    <div
      className="flex flex-col h-full"
      onKeyDown={(e) => {
        if (!slashOpen || filteredSlash.length === 0) return
        if (e.key === 'ArrowDown') {
          e.preventDefault()
          setSlashIdx((i) => (i + 1) % filteredSlash.length)
        } else if (e.key === 'ArrowUp') {
          e.preventDefault()
          setSlashIdx((i) => (i - 1 + filteredSlash.length) % filteredSlash.length)
        } else if (e.key === 'Enter') {
          e.preventDefault()
          applySlashItem(filteredSlash[slashIdx] || filteredSlash[0])
        } else if (e.key === 'Escape') {
          e.preventDefault()
          setSlashOpen(false)
        }
      }}
    >
      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 px-6 lg:px-16 py-2 border-b border-border-muted bg-bg-primary">
        <div className="flex flex-wrap items-center gap-0.5">
          <ToolbarButton active={editor?.isActive('bold')} onClick={() => editor?.chain().focus().toggleBold().run()} title="Bold">
            <Bold size={14} />
          </ToolbarButton>
          <ToolbarButton active={editor?.isActive('italic')} onClick={() => editor?.chain().focus().toggleItalic().run()} title="Italic">
            <Italic size={14} />
          </ToolbarButton>
          <ToolbarButton active={editor?.isActive('strike')} onClick={() => editor?.chain().focus().toggleStrike().run()} title="Strikethrough">
            <Strikethrough size={14} />
          </ToolbarButton>
          <ToolbarButton active={editor?.isActive('code')} onClick={() => editor?.chain().focus().toggleCode().run()} title="Inline code">
            <Code size={14} />
          </ToolbarButton>

          <span className="w-px h-3.5 bg-border-default mx-1.5" />

          <ToolbarButton active={editor?.isActive('heading', { level: 1 })} onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()} title="Heading 1">
            <Heading1 size={14} />
          </ToolbarButton>
          <ToolbarButton active={editor?.isActive('heading', { level: 2 })} onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()} title="Heading 2">
            <Heading2 size={14} />
          </ToolbarButton>

          <span className="w-px h-3.5 bg-border-default mx-1.5" />

          <ToolbarButton active={editor?.isActive('bulletList')} onClick={() => editor?.chain().focus().toggleBulletList().run()} title="Bullet list">
            <List size={14} />
          </ToolbarButton>
          <ToolbarButton active={editor?.isActive('orderedList')} onClick={() => editor?.chain().focus().toggleOrderedList().run()} title="Ordered list">
            <ListOrdered size={14} />
          </ToolbarButton>
          <ToolbarButton active={editor?.isActive('taskList')} onClick={() => editor?.chain().focus().toggleTaskList().run()} title="Checklist">
            <ListTodo size={14} />
          </ToolbarButton>
          <ToolbarButton active={editor?.isActive('blockquote')} onClick={() => editor?.chain().focus().toggleBlockquote().run()} title="Callout / Quote">
            <Quote size={14} />
          </ToolbarButton>
          <ToolbarButton active={editor?.isActive('codeBlock')} onClick={() => editor?.chain().focus().toggleCodeBlock().run()} title="Code block">
            <FileCode size={14} />
          </ToolbarButton>

          <span className="w-px h-3.5 bg-border-default mx-1.5" />

          <ToolbarButton active={false} onClick={handleCopyHtml} title="Copy HTML">
            {copiedHtml ? <Check size={14} className="text-status-green" /> : <Copy size={14} />}
          </ToolbarButton>
          <ToolbarButton active={false} onClick={handleExportMd} title="Export Markdown (.md)">
            <Download size={14} />
          </ToolbarButton>
          <ToolbarButton active={false} onClick={() => window.print()} title="Print / Save as PDF">
            <Printer size={14} />
          </ToolbarButton>
        </div>

        <div className="flex items-center gap-3 text-[11px]">
          {activeUsers.length > 0 && (
            <div className="hidden sm:flex -space-x-1.5" title={activeUsers.map((u) => u.name).join(', ')}>
              {activeUsers.slice(0, 5).map((u) => (
                <span
                  key={u.clientId}
                  className="w-5 h-5 rounded-full ring-2 ring-bg-primary text-[9px] font-bold text-accent-fg flex items-center justify-center"
                  style={{ backgroundColor: u.color }}
                >
                  {(u.name || 'U').slice(0, 2).toUpperCase()}
                </span>
              ))}
            </div>
          )}
          <span className="text-text-faint font-mono hidden md:inline">
            {wordCount} {wordCount === 1 ? 'word' : 'words'}
            {wordCount > 0 ? ` · ${readingMins} min read` : ''}
          </span>
          {status === 'connected' ? (
            <span className="inline-flex items-center gap-1.5 text-status-green font-medium whitespace-nowrap">
              <span className="live-dot" />
              {activeUsers.length} editing
            </span>
          ) : status === 'disconnected' ? (
            <span className="inline-flex items-center gap-1 text-status-red font-medium">
              <WifiOff size={12} /> Offline
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-status-orange font-medium">
              <Loader2 size={11} className="animate-spin" /> Syncing…
            </span>
          )}
        </div>
      </div>

      {/* Seamless writing canvas */}
      <div className="flex-1 overflow-y-auto px-8 lg:px-16 py-10 relative">
        <div className="max-w-3xl mx-auto relative">
          <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted mb-5">
            <span className="w-5 h-5 rounded-full bg-status-green text-accent-fg text-[9px] font-bold flex items-center justify-center">
              {displayTitle.slice(0, 2).toUpperCase()}
            </span>
            <span>{project?.name || 'Project'}</span>
            {project?.description && (
              <>
                <span className="text-text-faint">·</span>
                <span>{project.description}</span>
              </>
            )}
            <span className="text-text-faint">·</span>
            <span className="text-text-faint">Type <span className="kbd">/</span> for blocks</span>
          </div>
          <h1 className="text-[2.125rem] font-bold tracking-[-0.03em] text-text-primary leading-tight mb-4">
            {displayTitle}
          </h1>

          <EditorContent editor={editor} />

          {/* Floating Slash Command Menu */}
          {slashOpen && filteredSlash.length > 0 && (
            <div className="fixed bottom-6 right-6 z-40 w-64 rounded-xl border border-border-default bg-bg-popover shadow-[0_16px_40px_-12px_rgba(0,0,0,0.75)] p-1.5 flex flex-col gap-0.5 animate-[fadeInUp_0.15s_ease_both]">
              <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-text-faint">
                Insert block
              </p>
              {filteredSlash.map((item, idx) => {
                const Icon = item.icon
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault()
                      applySlashItem(item)
                    }}
                    className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left transition-colors ${
                      idx === slashIdx ? 'bg-accent-soft text-text-primary' : 'text-text-secondary hover:bg-bg-elevated'
                    }`}
                  >
                    <div className="w-7 h-7 rounded-md bg-bg-tertiary border border-border-default flex items-center justify-center text-accent-primary shrink-0">
                      <Icon size={13} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium leading-tight">{item.label}</p>
                      <p className="text-[10px] text-text-faint truncate">{item.desc}</p>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default function CollaborativeEditor({ workspaceId, projectId, roomId, title, token, project, user }) {
  const [ydoc, setYdoc] = useState(null)
  const [status, setStatus] = useState('connecting')
  const [activeUsers, setActiveUsers] = useState([])

  const effectiveRoom = roomId || projectId

  useEffect(() => {
    if (!workspaceId || !effectiveRoom || !token) return

    const doc = new Y.Doc()
    const provider = new WebsocketProvider(
      `ws://localhost:8084/ws/documents/${workspaceId}`,
      effectiveRoom,
      doc,
      { params: { token }, disableBc: true }
    )

    const awareness = provider.awareness
    const localName = user?.username || user?.email || 'Guest'
    const localColor = pickPresenceColor(user?.id || localName)
    awareness.setLocalStateField('user', { name: localName, color: localColor })

    const updatePresence = () => {
      const seen = []
      awareness.getStates().forEach((state, clientId) => {
        if (state?.user) seen.push({ clientId, ...state.user })
      })
      setActiveUsers(seen)
    }

    const onStatus = (event) => setStatus(event.status)

    awareness.on('change', updatePresence)
    provider.on('status', onStatus)
    updatePresence()
    setYdoc(doc)

    return () => {
      awareness.off('change', updatePresence)
      provider.off('status', onStatus)
      provider.destroy()
      doc.destroy()
      setYdoc(null)
      setActiveUsers([])
      setStatus('connecting')
    }
  }, [workspaceId, effectiveRoom, token, user?.id, user?.username, user?.email])

  if (!ydoc) {
    return (
      <div className="px-10 lg:px-16 py-12 max-w-3xl mx-auto flex flex-col gap-4">
        <div className="skeleton h-4 w-40" />
        <div className="skeleton h-10 w-72" />
        <div className="skeleton h-4 w-full mt-4" />
        <div className="skeleton h-4 w-5/6" />
        <div className="skeleton h-4 w-2/3" />
      </div>
    )
  }

  return (
    <TiptapSurface
      ydoc={ydoc}
      status={status}
      project={project}
      title={title}
      activeUsers={activeUsers}
    />
  )
}
