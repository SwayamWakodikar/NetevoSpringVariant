import { useEffect, useState } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Collaboration from '@tiptap/extension-collaboration'
import * as Y from 'yjs'
import { WebsocketProvider } from 'y-websocket'
import {
  Bold, Italic, Strikethrough, Code, Heading1, Heading2,
  List, ListOrdered, Quote, FileCode, Wifi, WifiOff, Loader2
} from 'lucide-react'

function ToolbarButton({ active, onClick, title, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`p-1.5 rounded-md transition-colors ${
        active
          ? 'bg-[rgba(124,92,191,0.22)] text-text-primary'
          : 'text-text-muted hover:text-text-primary hover:bg-bg-elevated'
      }`}
    >
      {children}
    </button>
  )
}

function TiptapSurface({ ydoc, status }) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        undoRedo: false,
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
  }, [ydoc])

  const statusMeta = {
    connected: {
      label: 'Connected',
      icon: Wifi,
      className: 'text-status-green bg-[rgba(63,185,80,0.12)] border-[rgba(63,185,80,0.3)]',
    },
    connecting: {
      label: 'Connecting…',
      icon: Loader2,
      spin: true,
      className: 'text-status-orange bg-[rgba(210,153,34,0.12)] border-[rgba(210,153,34,0.3)]',
    },
    disconnected: {
      label: 'Disconnected',
      icon: WifiOff,
      className: 'text-status-red bg-[rgba(218,54,51,0.12)] border-[rgba(218,54,51,0.3)]',
    },
  }[status] || {
    label: 'Connecting…',
    icon: Loader2,
    spin: true,
    className: 'text-text-muted bg-bg-elevated border-border-default',
  }

  const StatusIcon = statusMeta.icon

  return (
    <div className="rounded-xl border border-border-default bg-bg-secondary overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-border-muted bg-bg-tertiary">
        <div className="flex flex-wrap items-center gap-0.5">
          <ToolbarButton
            active={editor?.isActive('bold')}
            onClick={() => editor?.chain().focus().toggleBold().run()}
            title="Bold"
          >
            <Bold size={15} />
          </ToolbarButton>
          <ToolbarButton
            active={editor?.isActive('italic')}
            onClick={() => editor?.chain().focus().toggleItalic().run()}
            title="Italic"
          >
            <Italic size={15} />
          </ToolbarButton>
          <ToolbarButton
            active={editor?.isActive('strike')}
            onClick={() => editor?.chain().focus().toggleStrike().run()}
            title="Strikethrough"
          >
            <Strikethrough size={15} />
          </ToolbarButton>
          <ToolbarButton
            active={editor?.isActive('code')}
            onClick={() => editor?.chain().focus().toggleCode().run()}
            title="Inline code"
          >
            <Code size={15} />
          </ToolbarButton>

          <span className="w-px h-4 bg-border-default mx-1.5" />

          <ToolbarButton
            active={editor?.isActive('heading', { level: 1 })}
            onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
            title="Heading 1"
          >
            <Heading1 size={15} />
          </ToolbarButton>
          <ToolbarButton
            active={editor?.isActive('heading', { level: 2 })}
            onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
            title="Heading 2"
          >
            <Heading2 size={15} />
          </ToolbarButton>

          <span className="w-px h-4 bg-border-default mx-1.5" />

          <ToolbarButton
            active={editor?.isActive('bulletList')}
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
            title="Bullet list"
          >
            <List size={15} />
          </ToolbarButton>
          <ToolbarButton
            active={editor?.isActive('orderedList')}
            onClick={() => editor?.chain().focus().toggleOrderedList().run()}
            title="Ordered list"
          >
            <ListOrdered size={15} />
          </ToolbarButton>
          <ToolbarButton
            active={editor?.isActive('blockquote')}
            onClick={() => editor?.chain().focus().toggleBlockquote().run()}
            title="Quote"
          >
            <Quote size={15} />
          </ToolbarButton>
          <ToolbarButton
            active={editor?.isActive('codeBlock')}
            onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
            title="Code block"
          >
            <FileCode size={15} />
          </ToolbarButton>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-medium ${statusMeta.className}`}
        >
          <StatusIcon size={12} className={statusMeta.spin ? 'animate-spin' : ''} />
          {statusMeta.label}
        </span>
      </div>

      {/* Editor body */}
      <div className="p-6 min-h-[420px]">
        <EditorContent editor={editor} />
      </div>
    </div>
  )
}

export default function CollaborativeEditor({ workspaceId, projectId, token }) {
  const [ydoc, setYdoc] = useState(null)
  const [status, setStatus] = useState('connecting')

  useEffect(() => {
    if (!workspaceId || !projectId || !token) return

    const doc = new Y.Doc()
    const provider = new WebsocketProvider(
      `ws://localhost:8084/ws/documents/${workspaceId}`,
      projectId,
      doc,
      { params: { token }, disableBc: true }
    )

    const onStatus = (event) => {
      setStatus(event.status)
    }

    provider.on('status', onStatus)
    setYdoc(doc)

    return () => {
      provider.off('status', onStatus)
      provider.destroy()
      doc.destroy()
      setYdoc(null)
      setStatus('connecting')
    }
  }, [workspaceId, projectId, token])

  if (!ydoc) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 rounded-xl border border-border-default bg-bg-secondary text-sm text-text-muted">
        <Loader2 size={16} className="animate-spin text-accent-primary" />
        <span>Initializing collaborative document…</span>
      </div>
    )
  }

  return <TiptapSurface ydoc={ydoc} status={status} />
}
