import { useEffect, useState, useCallback, useMemo, useRef } from 'react'
import * as Y from 'yjs'
import { WebsocketProvider } from 'y-websocket'
import {
  Wifi, WifiOff, Loader2, Plus, Trash2, Table2,
  Bold, Italic, AlignLeft, AlignCenter, AlignRight, Download, Eraser,
  Undo2, Redo2
} from 'lucide-react'

const FORMULA_HINTS = [
  { fn: 'SUM', syntax: '=SUM(A1:A5)', desc: 'Sum of numeric cells' },
  { fn: 'AVG', syntax: '=AVG(A1:A5)', desc: 'Average of numeric cells' },
  { fn: 'AVERAGE', syntax: '=AVERAGE(A1:A5)', desc: 'Average of numeric cells' },
  { fn: 'MIN', syntax: '=MIN(A1:A5)', desc: 'Smallest number in range' },
  { fn: 'MAX', syntax: '=MAX(A1:A5)', desc: 'Largest number in range' },
  { fn: 'COUNT', syntax: '=COUNT(A1:A5)', desc: 'Count numeric cells' },
]

const DEFAULT_COLS = 12 // A..L
const DEFAULT_ROWS = 25
const DEFAULT_COL_WIDTH = 120
const PRESENCE_COLORS = ['#22c55e', '#f59e0b', '#2563eb', '#3b82f6', '#ef4444', '#71717a']

const FILL_SWATCHES = ['', '#1e3a8a', '#14532d', '#78350f', '#7f1d1d', '#222226']
const TEXT_SWATCHES = ['', '#fafafa', '#3b82f6', '#22c55e', '#f59e0b', '#ef4444']

function pickPresenceColor(seed) {
  const str = String(seed || 'user')
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0
  }
  return PRESENCE_COLORS[Math.abs(hash) % PRESENCE_COLORS.length]
}

function colIndexToLetter(index) {
  let result = ''
  let n = index
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result
    n = Math.floor(n / 26) - 1
  }
  return result
}

function colLetterToIndex(letters) {
  let result = 0
  for (let i = 0; i < letters.length; i++) {
    result = result * 26 + (letters.charCodeAt(i) - 64)
  }
  return result - 1
}

function parseCellRef(ref) {
  const match = /^([A-Z]+)(\d+)$/.exec(ref.trim().toUpperCase())
  if (!match) return null
  return {
    col: colLetterToIndex(match[1]),
    row: parseInt(match[2], 10) - 1,
  }
}

function expandRange(rangeStr) {
  const [startStr, endStr] = rangeStr.split(':')
  const start = parseCellRef(startStr)
  const end = parseCellRef(endStr || startStr)
  if (!start || !end) return []
  const refs = []
  const rMin = Math.min(start.row, end.row)
  const rMax = Math.max(start.row, end.row)
  const cMin = Math.min(start.col, end.col)
  const cMax = Math.max(start.col, end.col)
  for (let r = rMin; r <= rMax; r++) {
    for (let c = cMin; c <= cMax; c++) {
      refs.push(`${colIndexToLetter(c)}${r + 1}`)
    }
  }
  return refs
}

function safeEvalArithmetic(expr) {
  if (!/^[0-9+\-*/().\s]+$/.test(expr)) return NaN
  try {
    // eslint-disable-next-line no-new-func
    const val = new Function(`"use strict"; return (${expr});`)()
    return typeof val === 'number' && Number.isFinite(val) ? val : NaN
  } catch {
    return NaN
  }
}

function evaluateCell(raw, cells, visited = new Set()) {
  if (raw == null || raw === '') return ''
  const str = String(raw)
  if (!str.startsWith('=')) return str

  const expr = str.slice(1).trim().toUpperCase()

  const fnMatch = /^(SUM|AVG|AVERAGE|MIN|MAX|COUNT)\(([^)]+)\)$/.exec(expr)
  if (fnMatch) {
    const fn = fnMatch[1]
    const args = fnMatch[2].split(',').flatMap((part) => {
      const p = part.trim()
      return p.includes(':') ? expandRange(p) : [p]
    })
    const nums = []
    for (const ref of args) {
      if (visited.has(ref)) return '#CYCLE!'
      const nextVisited = new Set(visited)
      nextVisited.add(ref)
      const val = parseCellRef(ref) ? evaluateCell(cells[ref] ?? '', cells, nextVisited) : ref
      const num = parseFloat(val)
      if (!Number.isNaN(num)) nums.push(num)
    }
    if (fn === 'COUNT') return String(nums.length)
    if (nums.length === 0) return '0'
    if (fn === 'SUM') return String(nums.reduce((a, b) => a + b, 0))
    if (fn === 'AVG' || fn === 'AVERAGE') {
      const avg = nums.reduce((a, b) => a + b, 0) / nums.length
      return String(Math.round(avg * 10000) / 10000)
    }
    if (fn === 'MIN') return String(Math.min(...nums))
    if (fn === 'MAX') return String(Math.max(...nums))
  }

  const replaced = expr.replace(/\b([A-Z]+\d+)\b/g, (ref) => {
    if (visited.has(ref)) return 'NaN'
    const nextVisited = new Set(visited)
    nextVisited.add(ref)
    const val = evaluateCell(cells[ref] ?? '', cells, nextVisited)
    const num = parseFloat(val)
    return Number.isNaN(num) ? '0' : String(num)
  })

  const result = safeEvalArithmetic(replaced)
  return Number.isNaN(result) ? '#ERR' : String(Math.round(result * 10000) / 10000)
}

export default function CollaborativeSheet({ workspaceId, projectId, roomId, token, user }) {
  const [status, setStatus] = useState('connecting')
  const [cells, setCells] = useState({})
  const [styles, setStyles] = useState({})
  const [colWidths, setColWidths] = useState({})
  const [rowCount, setRowCount] = useState(DEFAULT_ROWS)
  const [colCount, setColCount] = useState(DEFAULT_COLS)
  const [selectedCell, setSelectedCell] = useState('A1')
  const [editingCell, setEditingCell] = useState(null)
  const [draft, setDraft] = useState('')
  const [activeUsers, setActiveUsers] = useState([])
  const [remoteSelections, setRemoteSelections] = useState({})
  const [confirmClearAll, setConfirmClearAll] = useState(false)

  const ymapRef = useRef(null)
  const ystylesRef = useRef(null)
  const ymetaRef = useRef(null)
  const undoManagerRef = useRef(null)
  const awarenessRef = useRef(null)
  const cellRefs = useRef({})
  const resizingRef = useRef(null)

  const effectiveRoom = roomId || `${projectId}-sheet`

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
    awarenessRef.current = awareness
    const localName = user?.username || user?.email || 'Guest'
    const localColor = pickPresenceColor(user?.id || localName)
    awareness.setLocalStateField('user', { name: localName, color: localColor })
    awareness.setLocalStateField('selectedCell', 'A1')

    const updatePresence = () => {
      const users = []
      const remoteMap = {}
      awareness.getStates().forEach((state, clientId) => {
        if (state?.user) {
          users.push({ clientId, ...state.user })
          if (clientId !== doc.clientID && state.selectedCell) {
            remoteMap[state.selectedCell] = state.user
          }
        }
      })
      setActiveUsers(users)
      setRemoteSelections(remoteMap)
    }

    const ymap = doc.getMap('cells')
    const ystyles = doc.getMap('styles')
    const ymeta = doc.getMap('meta')
    const undoManager = new Y.UndoManager([ymap, ystyles])
    ymapRef.current = ymap
    ystylesRef.current = ystyles
    ymetaRef.current = ymeta
    undoManagerRef.current = undoManager

    const syncState = () => {
      const nextCells = {}
      ymap.forEach((value, key) => {
        nextCells[key] = value
      })
      setCells(nextCells)

      const nextStyles = {}
      ystyles.forEach((value, key) => {
        nextStyles[key] = value
      })
      setStyles(nextStyles)

      const r = ymeta.get('rows')
      const c = ymeta.get('cols')
      const cw = ymeta.get('colWidths')
      if (typeof r === 'number' && r >= DEFAULT_ROWS) setRowCount(r)
      if (typeof c === 'number' && c >= DEFAULT_COLS) setColCount(c)
      if (cw && typeof cw === 'object') setColWidths(cw)
    }

    const onStatus = (event) => setStatus(event.status)

    awareness.on('change', updatePresence)
    ymap.observe(syncState)
    ystyles.observe(syncState)
    ymeta.observe(syncState)
    provider.on('status', onStatus)
    syncState()
    updatePresence()

    return () => {
      awareness.off('change', updatePresence)
      ymap.unobserve(syncState)
      ystyles.unobserve(syncState)
      ymeta.unobserve(syncState)
      provider.off('status', onStatus)
      provider.destroy()
      doc.destroy()
      undoManager.destroy()
      ymapRef.current = null
      ystylesRef.current = null
      ymetaRef.current = null
      undoManagerRef.current = null
      awarenessRef.current = null
      setActiveUsers([])
      setRemoteSelections({})
      setStatus('connecting')
    }
  }, [workspaceId, effectiveRoom, token, user?.id, user?.username, user?.email])

  useEffect(() => {
    awarenessRef.current?.setLocalStateField('selectedCell', selectedCell)
  }, [selectedCell])

  // Column drag-resize listeners
  useEffect(() => {
    const onMouseMove = (e) => {
      if (!resizingRef.current) return
      const { col, startX, startWidth } = resizingRef.current
      const nextWidth = Math.max(64, Math.min(400, Math.round(startWidth + (e.clientX - startX))))
      setColWidths((prev) => ({ ...prev, [col]: nextWidth }))
    }
    const onMouseUp = () => {
      if (!resizingRef.current) return
      const { col } = resizingRef.current
      resizingRef.current = null
      setColWidths((latest) => {
        const ymeta = ymetaRef.current
        if (ymeta) {
          const existing = ymeta.get('colWidths') || {}
          ymeta.set('colWidths', { ...existing, [col]: latest[col] || DEFAULT_COL_WIDTH })
        }
        return latest
      })
    }
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }
  }, [])

  const setCellValue = useCallback((ref, value) => {
    const ymap = ymapRef.current
    if (!ymap) return
    if (value === '' || value == null) {
      ymap.delete(ref)
    } else {
      ymap.set(ref, value)
    }
  }, [])

  const updateCellStyle = useCallback((ref, patch) => {
    const ystyles = ystylesRef.current
    if (!ystyles) return
    const current = ystyles.get(ref) || {}
    ystyles.set(ref, { ...current, ...patch })
  }, [])

  const toggleStyle = useCallback(
    (prop) => {
      if (!selectedCell) return
      const current = styles[selectedCell] || {}
      updateCellStyle(selectedCell, { [prop]: !current[prop] })
    },
    [selectedCell, styles, updateCellStyle]
  )

  const addRow = useCallback(() => {
    const next = rowCount + 1
    setRowCount(next)
    ymetaRef.current?.set('rows', next)
  }, [rowCount])

  const addCol = useCallback(() => {
    const next = colCount + 1
    setColCount(next)
    ymetaRef.current?.set('cols', next)
  }, [colCount])

  const clearSelectedCell = useCallback(() => {
    if (!selectedCell) return
    setCellValue(selectedCell, '')
    setEditingCell(null)
    setDraft('')
  }, [selectedCell, setCellValue])

  const clearEntireSheet = useCallback(() => {
    const ymap = ymapRef.current
    const ystyles = ystylesRef.current
    if (ymap) {
      Array.from(ymap.keys()).forEach((k) => ymap.delete(k))
    }
    if (ystyles) {
      Array.from(ystyles.keys()).forEach((k) => ystyles.delete(k))
    }
    setConfirmClearAll(false)
    setEditingCell(null)
    setDraft('')
  }, [])

  const handlePaste = useCallback(
    (e) => {
      if (editingCell) return
      const text = e.clipboardData?.getData('text/plain')
      if (!text) return
      const start = parseCellRef(selectedCell)
      if (!start) return
      e.preventDefault()

      const rows = text.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n')
      let maxRow = rowCount
      let maxCol = colCount
      rows.forEach((line, rOff) => {
        const cols = line.split('\t')
        cols.forEach((val, cOff) => {
          const rIdx = start.row + rOff
          const cIdx = start.col + cOff
          if (rIdx + 1 > maxRow) maxRow = rIdx + 1
          if (cIdx + 1 > maxCol) maxCol = cIdx + 1
          setCellValue(`${colIndexToLetter(cIdx)}${rIdx + 1}`, val)
        })
      })
      if (maxRow > rowCount) {
        setRowCount(maxRow)
        ymetaRef.current?.set('rows', maxRow)
      }
      if (maxCol > colCount) {
        setColCount(maxCol)
        ymetaRef.current?.set('cols', maxCol)
      }
    },
    [editingCell, selectedCell, rowCount, colCount, setCellValue]
  )

  const handleCopy = useCallback(
    (e) => {
      if (editingCell) return
      const raw = cells[selectedCell] ?? ''
      e.clipboardData?.setData('text/plain', String(raw))
      e.preventDefault()
    },
    [editingCell, cells, selectedCell]
  )

  const startEditing = useCallback(
    (ref, initialValue) => {
      setSelectedCell(ref)
      setEditingCell(ref)
      setDraft(initialValue !== undefined ? initialValue : cells[ref] ?? '')
    },
    [cells]
  )

  const commitEditing = useCallback(() => {
    if (editingCell) {
      setCellValue(editingCell, draft)
      setEditingCell(null)
    }
  }, [editingCell, draft, setCellValue])

  const moveSelection = useCallback(
    (dRow, dCol) => {
      const parsed = parseCellRef(selectedCell)
      if (!parsed) return
      const nextRow = Math.max(0, Math.min(rowCount - 1, parsed.row + dRow))
      const nextCol = Math.max(0, Math.min(colCount - 1, parsed.col + dCol))
      const nextRef = `${colIndexToLetter(nextCol)}${nextRow + 1}`
      setSelectedCell(nextRef)
      setEditingCell(null)
      cellRefs.current[nextRef]?.focus()
    },
    [selectedCell, rowCount, colCount]
  )

  const colHeaders = useMemo(
    () => Array.from({ length: colCount }, (_, i) => colIndexToLetter(i)),
    [colCount]
  )

  const rowIndices = useMemo(
    () => Array.from({ length: rowCount }, (_, i) => i + 1),
    [rowCount]
  )

  const totalTableWidth = useMemo(
    () => 48 + colHeaders.reduce((sum, col) => sum + (colWidths[col] || DEFAULT_COL_WIDTH), 0),
    [colHeaders, colWidths]
  )

  const exportCsv = useCallback(() => {
    const lines = rowIndices.map((row) =>
      colHeaders
        .map((col) => {
          const val = evaluateCell(cells[`${col}${row}`] ?? '', cells)
          const escaped = String(val).replace(/"/g, '""')
          return /[",\n]/.test(escaped) ? `"${escaped}"` : escaped
        })
        .join(',')
    )
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `sheet-${projectId}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }, [rowIndices, colHeaders, cells, projectId])

  const handleUndo = useCallback(() => undoManagerRef.current?.undo(), [])
  const handleRedo = useCallback(() => undoManagerRef.current?.redo(), [])

  const parsedSelected = parseCellRef(selectedCell)
  const selectedStyle = styles[selectedCell] || {}
  const formulaBarValue = editingCell === selectedCell ? draft : cells[selectedCell] ?? ''
  const showFormulaHints =
    String(formulaBarValue).startsWith('=') && !String(formulaBarValue).includes('(')
  const formulaFilter = showFormulaHints ? String(formulaBarValue).slice(1).trim().toUpperCase() : ''
  const matchingHints = showFormulaHints
    ? FORMULA_HINTS.filter((h) => !formulaFilter || h.fn.startsWith(formulaFilter))
    : []

  const statusMeta = {
    connected: {
      label: 'Connected',
      icon: Wifi,
      className: 'text-status-green bg-[rgba(51,204,133,0.12)] border-[rgba(51,204,133,0.3)]',
    },
    connecting: {
      label: 'Connecting…',
      icon: Loader2,
      spin: true,
      className: 'text-status-orange bg-[rgba(246,176,60,0.12)] border-[rgba(246,176,60,0.3)]',
    },
    disconnected: {
      label: 'Disconnected',
      icon: WifiOff,
      className: 'text-status-red bg-[rgba(220,59,59,0.12)] border-[rgba(220,59,59,0.3)]',
    },
  }[status] || {
    label: 'Connecting…',
    icon: Loader2,
    spin: true,
    className: 'text-text-muted bg-bg-elevated border-border-default',
  }

  const StatusIcon = statusMeta.icon

  return (
    <div
      className="rounded-xl overflow-hidden flex flex-col border border-border-default bg-bg-primary relative"
      onPaste={handlePaste}
      onCopy={handleCopy}
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !editingCell) {
          e.preventDefault()
          if (e.shiftKey) handleRedo()
          else handleUndo()
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !editingCell) {
          e.preventDefault()
          handleRedo()
        }
      }}
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-border-default bg-bg-secondary">
        <div className="flex flex-wrap items-center gap-1">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-primary px-2">
            <Table2 size={14} className="text-accent-primary" /> Sheet
          </span>

          <span className="w-px h-4 bg-border-default mx-1" />

          <button type="button" onClick={handleUndo} title="Undo (Ctrl+Z)" className="p-1.5 rounded text-text-muted hover:text-text-primary hover:bg-bg-elevated">
            <Undo2 size={14} />
          </button>
          <button type="button" onClick={handleRedo} title="Redo (Ctrl+Y)" className="p-1.5 rounded text-text-muted hover:text-text-primary hover:bg-bg-elevated">
            <Redo2 size={14} />
          </button>

          <span className="w-px h-4 bg-border-default mx-1" />

          <button
            type="button"
            onClick={() => toggleStyle('bold')}
            title="Bold"
            className={`p-1.5 rounded transition-colors ${
              selectedStyle.bold ? 'bg-accent-soft text-accent-hover' : 'text-text-muted hover:text-text-primary hover:bg-bg-elevated'
            }`}
          >
            <Bold size={14} />
          </button>
          <button
            type="button"
            onClick={() => toggleStyle('italic')}
            title="Italic"
            className={`p-1.5 rounded transition-colors ${
              selectedStyle.italic ? 'bg-accent-soft text-accent-hover' : 'text-text-muted hover:text-text-primary hover:bg-bg-elevated'
            }`}
          >
            <Italic size={14} />
          </button>

          <span className="w-px h-4 bg-border-default mx-1" />

          <button type="button" onClick={() => updateCellStyle(selectedCell, { align: 'left' })} title="Align left" className={`p-1.5 rounded ${(selectedStyle.align || 'left') === 'left' ? 'bg-accent-soft text-accent-hover' : 'text-text-muted hover:text-text-primary hover:bg-bg-elevated'}`}>
            <AlignLeft size={14} />
          </button>
          <button type="button" onClick={() => updateCellStyle(selectedCell, { align: 'center' })} title="Align center" className={`p-1.5 rounded ${selectedStyle.align === 'center' ? 'bg-accent-soft text-accent-hover' : 'text-text-muted hover:text-text-primary hover:bg-bg-elevated'}`}>
            <AlignCenter size={14} />
          </button>
          <button type="button" onClick={() => updateCellStyle(selectedCell, { align: 'right' })} title="Align right" className={`p-1.5 rounded ${selectedStyle.align === 'right' ? 'bg-accent-soft text-accent-hover' : 'text-text-muted hover:text-text-primary hover:bg-bg-elevated'}`}>
            <AlignRight size={14} />
          </button>

          <span className="w-px h-4 bg-border-default mx-1" />

          {/* Fill color swatches */}
          <div className="flex items-center gap-1 px-1" title="Cell background">
            <span className="text-[10px] text-text-faint">Fill</span>
            {FILL_SWATCHES.map((c) => (
              <button
                key={c || 'none'}
                type="button"
                onClick={() => updateCellStyle(selectedCell, { bg: c || null })}
                title={c ? `Fill ${c}` : 'No fill'}
                className="w-3.5 h-3.5 rounded-sm border border-border-default hover:scale-110 transition-transform"
                style={{ backgroundColor: c || 'transparent' }}
              />
            ))}
          </div>

          {/* Text color swatches */}
          <div className="flex items-center gap-1 px-1" title="Text color">
            <span className="text-[10px] text-text-faint">Text</span>
            {TEXT_SWATCHES.map((c) => (
              <button
                key={c || 'default'}
                type="button"
                onClick={() => updateCellStyle(selectedCell, { color: c || null })}
                title={c ? `Text ${c}` : 'Default text'}
                className="w-3.5 h-3.5 rounded-full border border-border-default hover:scale-110 transition-transform"
                style={{ backgroundColor: c || 'var(--color-text-secondary)' }}
              />
            ))}
          </div>

          <span className="w-px h-4 bg-border-default mx-1" />

          <button type="button" onClick={addRow} className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs text-text-secondary hover:text-text-primary hover:bg-bg-elevated">
            <Plus size={12} /> Row
          </button>
          <button type="button" onClick={addCol} className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs text-text-secondary hover:text-text-primary hover:bg-bg-elevated">
            <Plus size={12} /> Col
          </button>
          <button type="button" onClick={clearSelectedCell} title="Clear selected cell" className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs text-text-muted hover:text-status-red hover:bg-[rgba(220,59,59,0.12)]">
            <Trash2 size={12} /> Cell
          </button>
          <button type="button" onClick={() => setConfirmClearAll(true)} title="Clear entire sheet" className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs text-text-muted hover:text-status-red hover:bg-[rgba(220,59,59,0.12)]">
            <Eraser size={12} /> Clear all
          </button>
          <button type="button" onClick={exportCsv} title="Export CSV" className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs text-text-muted hover:text-text-primary hover:bg-bg-elevated">
            <Download size={12} /> CSV
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          {activeUsers.length > 0 && (
            <div className="hidden sm:flex -space-x-1.5" title={activeUsers.map((u) => u.name).join(', ')}>
              {activeUsers.slice(0, 5).map((u) => (
                <span
                  key={u.clientId}
                  className="w-5 h-5 rounded-full ring-2 ring-bg-secondary text-[9px] font-bold text-accent-fg flex items-center justify-center"
                  style={{ backgroundColor: u.color }}
                >
                  {(u.name || 'U').slice(0, 2).toUpperCase()}
                </span>
              ))}
            </div>
          )}
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-medium ${statusMeta.className}`}>
            {status === 'connected' ? (
              <span className="live-dot" />
            ) : (
              <StatusIcon size={12} className={statusMeta.spin ? 'animate-spin' : ''} />
            )}
            {status === 'connected' ? `${activeUsers.length} editing` : statusMeta.label}
          </span>
        </div>
      </div>

      {/* Formula Bar */}
      <div className="relative flex items-center border-b border-border-default bg-bg-primary">
        <div className="shrink-0 w-14 px-3 py-1.5 text-xs font-semibold text-center font-mono select-none text-accent-primary bg-bg-secondary border-r border-border-default">
          {selectedCell}
        </div>
        <div className="px-2.5 py-1.5 text-xs font-mono italic select-none text-text-muted border-r border-border-muted">
          fx
        </div>
        <input
          type="text"
          value={formulaBarValue}
          onChange={(e) => {
            const val = e.target.value
            setEditingCell(selectedCell)
            setDraft(val)
            setCellValue(selectedCell, val)
          }}
          onBlur={() => setEditingCell(null)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              setEditingCell(null)
              moveSelection(1, 0)
            }
          }}
          placeholder="Value, formula (=SUM(A1:A5)), or Ctrl+V to paste from Excel/Sheets"
          className="flex-1 bg-transparent px-3 py-1.5 text-xs text-text-primary placeholder:text-text-faint font-mono focus:outline-none"
        />

        {/* Formula Autocomplete Popup */}
        {matchingHints.length > 0 && (
          <div className="absolute left-14 top-full z-40 mt-1 w-72 rounded-lg border border-border-default bg-bg-popover shadow-2xl p-1 flex flex-col gap-0.5">
            {matchingHints.map((h) => (
              <button
                key={h.fn}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault()
                  const inserted = `=${h.fn}(`
                  setEditingCell(selectedCell)
                  setDraft(inserted)
                  setCellValue(selectedCell, inserted)
                }}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-left hover:bg-bg-elevated"
              >
                <div>
                  <p className="text-xs font-mono font-semibold text-accent-primary">{h.syntax}</p>
                  <p className="text-[10px] text-text-faint">{h.desc}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Excel Grid */}
      <div className="overflow-auto bg-bg-primary" style={{ maxHeight: '560px' }}>
        <table className="border-separate" style={{ borderSpacing: 0, tableLayout: 'fixed', width: `${totalTableWidth}px` }}>
          <thead>
            <tr>
              <th
                style={{
                  position: 'sticky',
                  top: 0,
                  left: 0,
                  zIndex: 30,
                  width: '48px',
                  minWidth: '48px',
                  height: '30px',
                  backgroundColor: 'var(--color-bg-tertiary)',
                  borderRight: '1px solid var(--color-border-default)',
                  borderBottom: '1px solid var(--color-border-default)',
                }}
              />
              {colHeaders.map((col, colIdx) => {
                const isActiveCol = parsedSelected?.col === colIdx
                const w = colWidths[col] || DEFAULT_COL_WIDTH
                return (
                  <th
                    key={col}
                    onClick={() => setSelectedCell(`${col}${parsedSelected ? parsedSelected.row + 1 : 1}`)}
                    className="cursor-pointer select-none text-[11px] font-semibold text-center relative"
                    style={{
                      position: 'sticky',
                      top: 0,
                      zIndex: 20,
                      width: `${w}px`,
                      minWidth: `${w}px`,
                      height: '30px',
                      backgroundColor: isActiveCol ? 'var(--color-accent-soft)' : 'var(--color-bg-tertiary)',
                      color: isActiveCol ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                      borderRight: '1px solid var(--color-border-default)',
                      borderBottom: isActiveCol ? '2px solid var(--color-accent-primary)' : '1px solid var(--color-border-default)',
                    }}
                  >
                    {col}
                    {/* Drag resize handle */}
                    <span
                      onMouseDown={(e) => {
                        e.stopPropagation()
                        e.preventDefault()
                        resizingRef.current = { col, startX: e.clientX, startWidth: w }
                      }}
                      title="Drag to resize column"
                      style={{
                        position: 'absolute',
                        top: 0,
                        right: -3,
                        width: 6,
                        height: '100%',
                        cursor: 'col-resize',
                        zIndex: 25,
                      }}
                    />
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {rowIndices.map((row) => {
              const isActiveRow = parsedSelected?.row === row - 1
              return (
                <tr key={row}>
                  <td
                    onClick={() => setSelectedCell(`${parsedSelected ? colIndexToLetter(parsedSelected.col) : 'A'}${row}`)}
                    className="cursor-pointer select-none text-[11px] font-medium text-center"
                    style={{
                      position: 'sticky',
                      left: 0,
                      zIndex: 10,
                      width: '48px',
                      minWidth: '48px',
                      height: '30px',
                      backgroundColor: isActiveRow ? 'var(--color-accent-soft)' : 'var(--color-bg-tertiary)',
                      color: isActiveRow ? 'var(--color-text-primary)' : 'var(--color-text-muted)',
                      borderRight: isActiveRow ? '2px solid var(--color-accent-primary)' : '1px solid var(--color-border-default)',
                      borderBottom: '1px solid var(--color-border-default)',
                    }}
                  >
                    {row}
                  </td>

                  {colHeaders.map((col) => {
                    const ref = `${col}${row}`
                    const w = colWidths[col] || DEFAULT_COL_WIDTH
                    const isSelected = selectedCell === ref
                    const isEditing = editingCell === ref
                    const raw = cells[ref] ?? ''
                    const cellStyle = styles[ref] || {}
                    const remoteUser = remoteSelections[ref]
                    const display = isEditing ? draft : evaluateCell(raw, cells)
                    const isNumeric = !Number.isNaN(Number(display)) && String(display).trim() !== ''
                    const align = cellStyle.align || (isNumeric ? 'right' : 'left')

                    return (
                      <td
                        key={ref}
                        tabIndex={0}
                        ref={(el) => {
                          cellRefs.current[ref] = el
                        }}
                        onClick={() => {
                          if (editingCell && editingCell !== ref) commitEditing()
                          setSelectedCell(ref)
                        }}
                        onDoubleClick={() => startEditing(ref)}
                        onKeyDown={(e) => {
                          if (isEditing) return
                          if (e.key === 'Enter' || e.key === 'F2') {
                            e.preventDefault()
                            startEditing(ref)
                          } else if (e.key === 'ArrowDown') {
                            e.preventDefault()
                            moveSelection(1, 0)
                          } else if (e.key === 'ArrowUp') {
                            e.preventDefault()
                            moveSelection(-1, 0)
                          } else if (e.key === 'ArrowRight' || e.key === 'Tab') {
                            e.preventDefault()
                            moveSelection(0, 1)
                          } else if (e.key === 'ArrowLeft') {
                            e.preventDefault()
                            moveSelection(0, -1)
                          } else if (e.key === 'Backspace' || e.key === 'Delete') {
                            e.preventDefault()
                            setCellValue(ref, '')
                          } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
                            e.preventDefault()
                            startEditing(ref, e.key)
                          }
                        }}
                        className="relative p-0 outline-none cursor-cell"
                        style={{
                          width: `${w}px`,
                          minWidth: `${w}px`,
                          height: '30px',
                          backgroundColor: cellStyle.bg
                            ? cellStyle.bg
                            : isSelected
                              ? 'rgba(37,99,235,0.14)'
                              : remoteUser
                                ? `${remoteUser.color}18`
                                : 'var(--color-bg-primary)',
                          borderRight: '1px solid var(--color-border-default)',
                          borderBottom: '1px solid var(--color-border-default)',
                          boxShadow: isSelected
                            ? 'inset 0 0 0 2px var(--color-accent-primary)'
                            : remoteUser
                              ? `inset 0 0 0 2px ${remoteUser.color}`
                              : undefined,
                        }}
                      >
                        {isEditing ? (
                          <input
                            type="text"
                            autoFocus
                            value={draft}
                            onChange={(e) => {
                              const val = e.target.value
                              setDraft(val)
                              setCellValue(ref, val)
                            }}
                            onBlur={() => setEditingCell(null)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                commitEditing()
                                moveSelection(1, 0)
                              } else if (e.key === 'Tab') {
                                e.preventDefault()
                                commitEditing()
                                moveSelection(0, e.shiftKey ? -1 : 1)
                              } else if (e.key === 'Escape') {
                                e.preventDefault()
                                setEditingCell(null)
                              }
                            }}
                            className="w-full h-full px-2 text-xs text-text-primary focus:outline-none font-mono"
                            style={{
                              backgroundColor: 'var(--color-bg-secondary)',
                              textAlign: align,
                              fontWeight: cellStyle.bold ? 700 : 400,
                              fontStyle: cellStyle.italic ? 'italic' : 'normal',
                              color: cellStyle.color || 'var(--color-text-primary)',
                            }}
                          />
                        ) : (
                          <div
                            className="w-full h-full px-2 flex items-center text-xs truncate"
                            style={{
                              justifyContent:
                                align === 'right' ? 'flex-end' : align === 'center' ? 'center' : 'flex-start',
                              fontWeight: cellStyle.bold ? 700 : 400,
                              fontStyle: cellStyle.italic ? 'italic' : 'normal',
                              color: String(display).startsWith('#')
                                ? '#f87171'
                                : cellStyle.color || 'var(--color-text-primary)',
                            }}
                          >
                            {display}
                          </div>
                        )}
                        {remoteUser && !isSelected && (
                          <span
                            style={{
                              position: 'absolute',
                              top: '-16px',
                              left: '-1px',
                              zIndex: 15,
                              backgroundColor: remoteUser.color,
                              color: '#0e121b',
                              fontSize: '9px',
                              fontWeight: 700,
                              padding: '1px 4px',
                              borderRadius: '3px 3px 0 0',
                              whiteSpace: 'nowrap',
                              pointerEvents: 'none',
                            }}
                          >
                            {remoteUser.name}
                          </span>
                        )}
                        {isSelected && !isEditing && (
                          <span
                            style={{
                              position: 'absolute',
                              right: '-1px',
                              bottom: '-1px',
                              width: '7px',
                              height: '7px',
                              backgroundColor: 'var(--color-accent-primary)',
                              border: '1px solid var(--color-bg-primary)',
                              pointerEvents: 'none',
                            }}
                          />
                        )}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Clear entire sheet modal */}
      {confirmClearAll && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
          onClick={() => setConfirmClearAll(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-border-default bg-bg-popover p-5 shadow-2xl flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-semibold text-text-primary">Clear entire sheet?</h3>
            <p className="text-xs text-text-secondary leading-relaxed">
              This will remove all cell values and formatting for everyone collaborating on this sheet.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="px-3 py-1.5 rounded-md text-xs border border-border-default text-text-secondary hover:bg-bg-elevated"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={clearEntireSheet}
                className="px-3.5 py-1.5 rounded-md text-xs font-semibold bg-[#dc3b3b] text-white hover:bg-[#ef4444]"
              >
                Clear sheet
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
