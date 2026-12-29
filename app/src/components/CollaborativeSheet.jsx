import { useEffect, useState, useCallback, useMemo, useRef } from 'react'
import * as Y from 'yjs'
import { WebsocketProvider } from 'y-websocket'
import { Wifi, WifiOff, Loader2, Plus, Trash2, Table2 } from 'lucide-react'

const DEFAULT_COLS = 10 // A..J
const DEFAULT_ROWS = 20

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
  // Only allow digits, decimal points, whitespace, parentheses, and + - * /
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

  // Replace cell references with their evaluated numeric values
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

export default function CollaborativeSheet({ workspaceId, projectId, token }) {
  const [status, setStatus] = useState('connecting')
  const [cells, setCells] = useState({})
  const [rowCount, setRowCount] = useState(DEFAULT_ROWS)
  const [colCount, setColCount] = useState(DEFAULT_COLS)
  const [selectedCell, setSelectedCell] = useState('A1')
  const [editingCell, setEditingCell] = useState(null)
  const [draft, setDraft] = useState('')

  const ymapRef = useRef(null)
  const ymetaRef = useRef(null)
  const inputRefs = useRef({})

  useEffect(() => {
    if (!workspaceId || !projectId || !token) return

    const doc = new Y.Doc()
    const provider = new WebsocketProvider(
      `ws://localhost:8084/ws/documents/${workspaceId}`,
      `${projectId}-sheet`,
      doc,
      { params: { token }, disableBc: true }
    )

    const ymap = doc.getMap('cells')
    const ymeta = doc.getMap('meta')
    ymapRef.current = ymap
    ymetaRef.current = ymeta

    const syncState = () => {
      const next = {}
      ymap.forEach((value, key) => {
        next[key] = value
      })
      setCells(next)
      const r = ymeta.get('rows')
      const c = ymeta.get('cols')
      if (typeof r === 'number' && r >= DEFAULT_ROWS) setRowCount(r)
      if (typeof c === 'number' && c >= DEFAULT_COLS) setColCount(c)
    }

    const onStatus = (event) => setStatus(event.status)

    ymap.observe(syncState)
    ymeta.observe(syncState)
    provider.on('status', onStatus)
    syncState()

    return () => {
      ymap.unobserve(syncState)
      ymeta.unobserve(syncState)
      provider.off('status', onStatus)
      provider.destroy()
      doc.destroy()
      ymapRef.current = null
      ymetaRef.current = null
      setStatus('connecting')
    }
  }, [workspaceId, projectId, token])

  const setCellValue = useCallback((ref, value) => {
    const ymap = ymapRef.current
    if (!ymap) return
    if (value === '' || value == null) {
      ymap.delete(ref)
    } else {
      ymap.set(ref, value)
    }
  }, [])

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
      inputRefs.current[nextRef]?.focus()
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
  const formulaBarValue = editingCell === selectedCell ? draft : cells[selectedCell] ?? ''

  return (
    <div className="rounded-xl border border-border-default bg-bg-secondary overflow-hidden flex flex-col">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-border-muted bg-bg-tertiary">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-text-secondary">
            <Table2 size={14} className="text-accent-primary" /> Sheet
          </span>
          <span className="w-px h-4 bg-border-default" />
          <button
            type="button"
            onClick={addRow}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs text-text-muted hover:text-text-primary hover:bg-bg-elevated border border-border-default transition-colors"
          >
            <Plus size={12} /> Row
          </button>
          <button
            type="button"
            onClick={addCol}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs text-text-muted hover:text-text-primary hover:bg-bg-elevated border border-border-default transition-colors"
          >
            <Plus size={12} /> Column
          </button>
          <button
            type="button"
            onClick={clearSelectedCell}
            title="Clear selected cell"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs text-text-muted hover:text-status-red hover:bg-[rgba(218,54,51,0.12)] border border-border-default transition-colors"
          >
            <Trash2 size={12} /> Clear
          </button>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-medium ${statusMeta.className}`}
        >
          <StatusIcon size={12} className={statusMeta.spin ? 'animate-spin' : ''} />
          {statusMeta.label}
        </span>
      </div>

      {/* Formula bar */}
      <div className="flex items-center border-b border-border-muted bg-bg-primary/60">
        <div className="w-16 shrink-0 px-3 py-2 text-xs font-semibold text-accent-primary text-center border-r border-border-muted font-mono">
          {selectedCell}
        </div>
        <span className="px-2.5 text-xs text-text-faint font-mono select-none">fx</span>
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
          placeholder="Type a value or formula (e.g. =SUM(A1:A5), =A1+B1)"
          className="flex-1 bg-transparent px-2 py-2 text-xs text-text-primary placeholder:text-text-faint font-mono focus:outline-none"
        />
      </div>

      {/* Grid */}
      <div className="overflow-auto max-h-[540px]">
        <table className="border-collapse table-fixed w-full min-w-max">
          <thead className="sticky top-0 z-10 bg-bg-tertiary">
            <tr>
              <th className="w-12 h-8 border-b border-r border-border-muted text-[11px] font-medium text-text-faint sticky left-0 z-20 bg-bg-tertiary" />
              {colHeaders.map((col) => (
                <th
                  key={col}
                  className="w-32 h-8 border-b border-r border-border-muted text-[11px] font-semibold text-text-muted text-center select-none"
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rowIndices.map((row) => (
              <tr key={row}>
                <td className="w-12 h-8 border-b border-r border-border-muted text-[11px] font-medium text-text-faint text-center select-none sticky left-0 z-10 bg-bg-tertiary">
                  {row}
                </td>
                {colHeaders.map((col) => {
                  const ref = `${col}${row}`
                  const isSelected = selectedCell === ref
                  const isEditing = editingCell === ref
                  const raw = cells[ref] ?? ''
                  const display = isEditing ? draft : evaluateCell(raw, cells)

                  return (
                    <td
                      key={ref}
                      tabIndex={0}
                      ref={(el) => {
                        inputRefs.current[ref] = el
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
                      className={`h-8 border-b border-r border-border-muted p-0 text-xs outline-none cursor-cell transition-colors ${
                        isSelected
                          ? 'ring-2 ring-inset ring-accent-primary bg-[rgba(124,92,191,0.08)]'
                          : 'hover:bg-bg-tertiary/60'
                      }`}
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
                          className="w-full h-full px-2 bg-bg-primary text-text-primary text-xs focus:outline-none font-mono"
                        />
                      ) : (
                        <div
                          className={`w-full h-full px-2 flex items-center truncate ${
                            String(display).startsWith('#')
                              ? 'text-status-red'
                              : 'text-text-secondary'
                          }`}
                        >
                          {display}
                        </div>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
