import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AGE_GROUPS, ageGroupFor, type AgeGroup, type Match, type Player } from '../data/types'
import { newId, useMatchStore } from '../data/store'
import { formatShortDate } from '../lib/format'
import { usePersistentState } from '../lib/persist'
import { Icon } from '../components/Icon'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Popover } from '../components/Popover'
import { findTyped, OptionList, Select } from '../components/Select'
import { positionOption } from './positionOption'
import { TeamLabel } from '../components/TeamLabel'
import { columnById, columnsFor, type Column } from './columns'
import { ColumnsMenu } from './ColumnsMenu'
import { DEFAULT_LAYOUT, GROUP_OPTIONS, downloadText, groupRows, toCSV, visibleColumns, type GroupBy, type Layout, type SavedView } from './layout'
import { MatchPanel } from './MatchPanel'
import { SelectionBar, bulkChoices, BULK_FIELDS, type BulkField } from './SelectionBar'
import { ViewsMenu } from './ViewsMenu'
import { averageCell, renderCell, totalCell } from './cells'
import { FilterPopover, type FilterOption } from './FilterPopover'
import { ageLabel, describeFilter, optionLabel } from './labels'
import { computeTotals, isFilterActive, type Filters, type FilterValue, type SortKey } from './model'
import { EDITABLE, editText, parseCell, parseTSV } from './parse'
import { PasteDialog } from './PasteDialog'

interface Props {
  player: Player
  /** All matches for the player, before filters. Used for the filter lists. */
  allRows: Match[]
  /** Matches after filters and sorting. */
  rows: Match[]
  filters: Filters
  onFiltersChange: (f: Filters) => void
  sort: SortKey[]
  onSortChange: (s: SortKey[]) => void
  /** Set by the page's "Paste rows" button. */
  pasteOpen: boolean
  onPasteOpenChange: (open: boolean) => void
  /** Filters for the "Default view": the latest season. */
  defaultFilters: Filters
}

const NEW = 'new'
type Active = { row: string; col: string }
type Editing = { mode: 'replace' | 'edit'; text: string; error?: string; /** The cell a dropdown list opens under. */ anchor?: HTMLElement; /** Letters typed to open a dropdown. */ typed?: string }
type Notice = { text: string; undo?: boolean }

const REQUIRED = ['date', 'opponent']
/** Width of the checkbox column on the left. */
const SEL_W = 58
const DEFAULT_SORT: SortKey[] = [{ columnId: 'date', dir: 'desc' }]

/** Opens the browser's date picker or dropdown list as soon as the editor appears. */
const openPicker = (el: HTMLInputElement | HTMLSelectElement | null) => {
  if (!el) return
  requestAnimationFrame(() => {
    try {
      el.showPicker?.()
    } catch {
      // Some browsers only allow this right after a click or key press. Then the field just has focus.
    }
  })
}

export function MatchTable({ player, allRows, rows, filters, onFiltersChange, sort, onSortChange, pasteOpen, onPasteOpenChange, defaultFilters }: Props) {
  const { t } = useTranslation()
  const store = useMatchStore()

  // Layout (column order, hidden columns, row height, grouping) and saved views are remembered per position.
  const statGroup = player.position === 'goalie' ? 'goalie' : 'skater'
  const [layout, setLayout] = usePersistentState<Layout>(`playtrace.table.layout.${statGroup}`, DEFAULT_LAYOUT)
  const [views, setViews] = usePersistentState<SavedView[]>(`playtrace.table.views.${statGroup}`, [])
  const baseColumns = useMemo(() => columnsFor(player), [player])
  const columns = useMemo(() => visibleColumns(baseColumns, layout), [baseColumns, layout])
  const totals = useMemo(() => computeTotals(rows, columns, player), [rows, columns, player])
  const [openFilter, setOpenFilter] = useState<{ id: string; anchor: HTMLElement } | null>(null)
  const closeFilter = useCallback(() => setOpenFilter(null), [])
  const [menu, setMenu] = useState<{ kind: 'columns' | 'views'; anchor: HTMLElement } | null>(null)
  const closeMenu = useCallback(() => setMenu(null), [])

  // Groups with subtotals. Collapsed groups hide their rows.
  const groups = useMemo(() => groupRows(rows, layout.groupBy, player), [rows, layout.groupBy, player])
  const grouped = layout.groupBy !== 'none'
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const shownRows = useMemo(
    () => (grouped ? groups.flatMap((g) => (collapsed.has(g.key) ? [] : g.rows)) : rows),
    [grouped, groups, collapsed, rows],
  )

  // Selected matches. Only rows that are currently shown count.
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [anchorRow, setAnchorRow] = useState<string | null>(null)
  const selectedRows = useMemo(() => rows.filter((m) => selected.has(m.id)), [rows, selected])
  const [confirmDelete, setConfirmDelete] = useState<Match[] | null>(null)

  // Side panel with one match's details.
  const [panelId, setPanelId] = useState<string | null>(null)
  const panelMatch = panelId ? rows.find((m) => m.id === panelId) : undefined

  // Spreadsheet state
  const scrollRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState<Active | null>(null)
  const [editing, setEditing] = useState<Editing | null>(null)
  const draftDefaults = useMemo<Partial<Match>>(
    () => ({
      teamId: player.teams.find((tm) => tm.kind === 'main')?.id,
      ageGroup: ageGroupFor(player.birthYear, new Date().toISOString().slice(0, 10)),
      position: player.position,
      jerseyNumber: player.jerseyNumber,
    }),
    [player],
  )
  const [draft, setDraft] = useState<Partial<Match>>({})
  const [draftMissing, setDraftMissing] = useState<string[]>([])
  const [pasteText, setPasteText] = useState('')
  const [notice, setNotice] = useState<Notice | null>(null)

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), 6000)
    return () => clearTimeout(timer)
  }, [notice])

  const rowKeys = useMemo(() => [NEW, ...shownRows.map((m) => m.id)], [shownRows])
  const draftMatch: Match = { id: NEW, playerId: player.id, date: '', opponent: '', ...draftDefaults, ...draft }
  const matchFor = (key: string): Match | undefined => (key === NEW ? draftMatch : rows.find((m) => m.id === key))

  // If the active row disappears (filtered out or undone), drop the selection.
  const activeValid = active && rowKeys.includes(active.row) && columns.some((c) => c.id === active.col)
  const cur = activeValid ? active : null

  const focusGrid = () => scrollRef.current?.focus({ preventScroll: true })

  // Keep the active cell in view.
  useEffect(() => {
    if (!cur) return
    const el = scrollRef.current?.querySelector<HTMLElement>(`[data-cell="${cur.row}|${cur.col}"]`)
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [cur?.row, cur?.col]) // eslint-disable-line react-hooks/exhaustive-deps

  /** Saves the new-match row if it has a date and an opponent. Returns false if something is missing. */
  const saveDraft = (): boolean => {
    if (Object.keys(draft).length === 0) return true
    const missing = REQUIRED.filter((k) => !draft[k as keyof Match])
    if (missing.length) {
      setDraftMissing(missing)
      return false
    }
    const m: Match = { ...draftMatch, id: newId(), playerId: player.id }
    store.apply({ type: 'add', matches: [m] })
    setDraft({})
    setDraftMissing([])
    setNotice({ text: t('edit.added', { date: formatShortDate(m.date), opponent: m.opponent }), undo: true })
    return true
  }

  const moveTo = (row: string, col: string) => {
    if (cur?.row === NEW && row !== NEW && !saveDraft()) return
    setActive({ row, col })
    // The open panel follows the row you are on.
    if (panelId && row !== NEW) setPanelId(row)
  }

  const toggleSelect = (id: string, range: boolean) => {
    const next = new Set(selected)
    if (range && anchorRow) {
      const ids = shownRows.map((m) => m.id)
      const a = ids.indexOf(anchorRow)
      const b = ids.indexOf(id)
      if (a !== -1 && b !== -1) {
        const on = !selected.has(id)
        for (const x of ids.slice(Math.min(a, b), Math.max(a, b) + 1)) {
          if (on) next.add(x)
          else next.delete(x)
        }
        setSelected(next)
        setAnchorRow(id)
        return
      }
    }
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelected(next)
    setAnchorRow(id)
  }

  const allShownSelected = shownRows.length > 0 && shownRows.every((m) => selected.has(m.id))
  const someSelected = selectedRows.length > 0
  const toggleAll = () => setSelected(allShownSelected ? new Set() : new Set(shownRows.map((m) => m.id)))

  const bulkSet = (field: BulkField, value: string) => {
    const key = ({ competition: 'competition', homeAway: 'homeAway', team: 'teamId', age: 'ageGroup', position: 'position' } as const)[field]
    const before = selectedRows.filter((m) => m[key] !== value)
    if (before.length === 0) return
    const after = before.map((m) => ({ ...m, [key]: value }))
    store.apply({ type: 'updateMany', before, after })
    setNotice({ text: t('select.changed', { count: before.length }), undo: true })
  }

  const exportRows = (list: Match[]) => {
    const day = new Date().toISOString().slice(0, 10)
    const name = player.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    downloadText(`playtrace-${name}-${day}.csv`, toCSV(list, columns, player, t))
    setNotice({ text: t('select.exported', { count: list.length }) })
  }

  const deleteRows = (list: Match[]) => {
    store.apply({ type: 'delete', matches: list })
    setSelected(new Set())
    if (panelId && list.some((m) => m.id === panelId)) setPanelId(null)
    setNotice({ text: t('select.deleted', { count: list.length }), undo: true })
  }

  const openPanel = (id: string) => {
    setPanelId(id)
    setActive((a) => ({ row: id, col: a?.col ?? columns[0].id }))
  }
  const panelIndex = panelMatch ? shownRows.findIndex((m) => m.id === panelMatch.id) : -1
  const panelStep = (d: number) => {
    const m = shownRows[panelIndex + d]
    if (m) openPanel(m.id)
  }

  const applyView = (v: { filters: Filters; sort: SortKey[]; layout: Layout }) => {
    onFiltersChange(v.filters)
    onSortChange(v.sort)
    setLayout(v.layout)
    setCollapsed(new Set())
    setMenu(null)
  }

  const move = (dRow: number, dCol: number) => {
    if (!cur) {
      setActive({ row: rowKeys[Math.min(1, rowKeys.length - 1)], col: columns[0].id })
      return
    }
    const r = rowKeys.indexOf(cur.row)
    const c = columns.findIndex((x) => x.id === cur.col)
    const nr = Math.max(0, Math.min(rowKeys.length - 1, r + dRow))
    const nc = Math.max(0, Math.min(columns.length - 1, c + dCol))
    moveTo(rowKeys[nr], columns[nc].id)
  }

  /** Writes a typed value into a cell. Returns false (and shows why) if it can't be read. */
  const writeCell = (rowKey: string, colId: string, text: string): boolean => {
    const res = parseCell(colId, text, player)
    if (!res.ok) {
      if (rowKey === NEW && res.error === 'required') {
        const next = { ...draft }
        delete next[colId as keyof Match]
        setDraft(next)
        return true
      }
      setEditing((e) => (e ? { ...e, error: t(`edit.errors.${res.error}`) } : e))
      return false
    }
    if (rowKey === NEW) {
      setDraft((d) => ({ ...d, ...res.patch }))
      setDraftMissing((ms) => ms.filter((k) => !(k in res.patch)))
      return true
    }
    const before = rows.find((m) => m.id === rowKey)
    if (!before) return true
    const after = { ...before, ...res.patch }
    const changed = Object.keys(res.patch).some((k) => before[k as keyof Match] !== after[k as keyof Match])
    if (changed) store.apply({ type: 'update', before, after })
    return true
  }

  const startEdit = (mode: Editing['mode'], initial?: string) => {
    if (!cur || !EDITABLE.has(cur.col)) {
      if (cur) setNotice({ text: t('edit.calculated') })
      return
    }
    const m = matchFor(cur.row)
    const current = m ? editText(cur.col, m) : ''
    const choices = listChoices(cur.col)
    let text = initial ?? current
    // Dates use the date picker and lists use a dropdown, so a typed letter can't go in as text.
    if (cur.col === 'date') text = current
    else if (choices && initial !== undefined) {
      const col = columnById(cur.col)!
      const opts = choices.map((v) => (cur.col === 'position' ? positionOption(v, t) : { value: v, label: optionLabel(col, v, player, t) }))
      const found = findTyped(opts, initial)
      text = found !== undefined ? opts[found].value : current
    }
    const anchor = choices ? scrollRef.current?.querySelector<HTMLElement>(`[data-cell="${cur.row}|${cur.col}"]`) ?? undefined : undefined
    setEditing({ mode, text, anchor, typed: choices ? initial : undefined })
  }

  const commitEdit = (): boolean => {
    if (!cur || !editing) return true
    const ok = writeCell(cur.row, cur.col, editing.text)
    if (ok) {
      setEditing(null)
      focusGrid()
    }
    return ok
  }

  const cancelEdit = () => {
    setEditing(null)
    focusGrid()
  }

  const undo = () => {
    setEditing(null)
    setNotice(null)
    store.undo()
  }

  const onGridKeyDown = (e: React.KeyboardEvent) => {
    if (editing || e.target !== scrollRef.current) return
    const mod = e.ctrlKey || e.metaKey
    if (mod && e.key.toLowerCase() === 'z') {
      e.preventDefault()
      if (e.shiftKey) store.redo()
      else undo()
      return
    }
    if (mod && e.key.toLowerCase() === 'y') {
      e.preventDefault()
      store.redo()
      return
    }
    if (mod && e.key === 'Enter' && cur?.row === NEW) {
      e.preventDefault()
      saveDraft()
      return
    }
    if (mod || e.altKey) return
    switch (e.key) {
      case 'ArrowUp': e.preventDefault(); move(-1, 0); return
      case 'ArrowDown': e.preventDefault(); move(1, 0); return
      case 'ArrowLeft': e.preventDefault(); move(0, -1); return
      case 'ArrowRight': e.preventDefault(); move(0, 1); return
      case 'Tab':
        if (!cur) return
        e.preventDefault()
        move(0, e.shiftKey ? -1 : 1)
        return
      case 'Enter':
      case 'F2':
        e.preventDefault()
        if (!cur) move(0, 0)
        else startEdit('edit')
        return
      case 'Escape':
        if (cur?.row === NEW) {
          setDraft({})
          setDraftMissing([])
        } else if (panelId) setPanelId(null)
        else if (someSelected) setSelected(new Set())
        return
      case 'Delete':
      case 'Backspace':
        if (cur && EDITABLE.has(cur.col) && !(cur.row !== NEW && REQUIRED.includes(cur.col))) {
          e.preventDefault()
          writeCell(cur.row, cur.col, '')
        }
        return
    }
    if (e.key === ' ' && cur && cur.row !== NEW) {
      e.preventDefault()
      toggleSelect(cur.row, e.shiftKey)
      return
    }
    if (cur && e.key.length === 1) {
      e.preventDefault()
      startEdit('replace', e.key)
    }
  }

  /** The fixed choices for list columns (H/A, competition, team, position), or undefined for free text. */
  const listChoices = (colId: string): string[] | undefined =>
    (BULK_FIELDS as readonly string[]).includes(colId) ? bulkChoices(colId as BulkField, player) : undefined

  const onEditorKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    e.stopPropagation()
    if (!editing) return
    // Arrow keys move between cells only while typing fresh text; in dates and dropdowns they change the value.
    const quickMove = editing.mode === 'replace' && e.currentTarget instanceof HTMLInputElement && e.currentTarget.type === 'text'
    const go = (dRow: number, dCol: number) => {
      e.preventDefault()
      if (commitEdit()) move(dRow, dCol)
    }
    switch (e.key) {
      case 'Enter':
        // In the new-match row, Enter moves right so you can fill the row in one go.
        if (cur?.row === NEW) go(0, 1)
        else go(1, 0)
        return
      case 'Tab': go(0, e.shiftKey ? -1 : 1); return
      case 'Escape': e.preventDefault(); cancelEdit(); return
      case 'ArrowUp': if (quickMove) go(-1, 0); return
      case 'ArrowDown': if (quickMove) go(1, 0); return
      case 'ArrowLeft': if (quickMove) go(0, -1); return
      case 'ArrowRight': if (quickMove) go(0, 1); return
    }
  }

  const onGridPaste = (e: React.ClipboardEvent) => {
    if (editing) return
    const text = e.clipboardData.getData('text/plain')
    if (!text) return
    e.preventDefault()
    const grid = parseTSV(text)
    if (grid.length === 1 && grid[0].length === 1 && cur && EDITABLE.has(cur.col)) {
      writeCell(cur.row, cur.col, grid[0][0])
      return
    }
    setPasteText(text)
    onPasteOpenChange(true)
  }

  // Left offsets for the frozen columns (date, opponent).
  const frozenLeft = useMemo(() => {
    const out: Record<string, number> = {}
    let left = SEL_W
    for (const c of columns) if (c.frozen) { out[c.id] = left; left += c.width }
    return out
  }, [columns])
  const lastFrozen = columns.filter((c) => c.frozen).at(-1)?.id
  const frozenLeftWidth = columns.filter((c) => c.frozen).reduce((w, c) => w + c.width, 0)

  const label = (c: Column) => t(`columns.${c.id}`)
  const longLabel = (c: Column) => t(`columnTitles.${c.id}`, { defaultValue: label(c) })

  const onSortClick = (col: Column, e: React.MouseEvent) => {
    const current = sort.find((s) => s.columnId === col.id)
    const first: SortKey['dir'] = col.descFirst ? 'desc' : 'asc'
    let next: SortKey | undefined
    if (!current) next = { columnId: col.id, dir: first }
    else if (current.dir === first) next = { columnId: col.id, dir: first === 'asc' ? 'desc' : 'asc' }
    const others = sort.filter((s) => s.columnId !== col.id)
    if (e.shiftKey) onSortChange(next ? [...others, next] : others)
    else onSortChange(next ? [next] : [])
  }

  const options = (col: Column): FilterOption[] => {
    const counts = new Map<string, number>()
    for (const m of allRows) {
      const v = col.value(m, player)
      if (v === undefined || v === '') continue
      counts.set(String(v), (counts.get(String(v)) ?? 0) + 1)
    }
    const list = [...counts].map(([value, count]) => ({ value, count, label: optionLabel(col, value, player, t) }))
    if (col.id === 'season') return list.sort((a, b) => b.value.localeCompare(a.value))
    if (col.id === 'age') return list.sort((a, b) => AGE_GROUPS.indexOf(a.value as AgeGroup) - AGE_GROUPS.indexOf(b.value as AgeGroup))
    return list.sort((a, b) => a.label.localeCompare(b.label))
  }

  const setFilter = (id: string, f: FilterValue | undefined) => {
    const next = { ...filters }
    if (f && isFilterActive(f)) next[id] = f
    else delete next[id]
    onFiltersChange(next)
  }

  const activeFilters = Object.entries(filters).filter(([, f]) => isFilterActive(f))

  const cellProps = (c: Column, rowKey?: string, extra = '') => {
    const isActive = rowKey !== undefined && cur?.row === rowKey && cur.col === c.id
    const missing = rowKey === NEW && draftMissing.includes(c.id)
    return {
      className: [
        c.align === 'right' ? 'num' : '', c.frozen ? 'frozen' : '', c.id === lastFrozen ? 'frozen-edge' : '', `col-${c.id}`,
        isActive ? 'active' : '', isActive && editing && !listChoices(c.id) ? 'editing' : '', missing ? 'missing' : '',
        rowKey !== undefined && !EDITABLE.has(c.id) ? 'calc' : '', extra,
      ].filter(Boolean).join(' '),
      style: c.frozen ? { left: frozenLeft[c.id], width: c.width, minWidth: c.width, maxWidth: c.width } : { minWidth: c.width },
      ...(rowKey !== undefined && {
        'data-cell': `${rowKey}|${c.id}`,
        onMouseDown: (e: React.MouseEvent) => {
          if (isActive && editing) return
          if (editing && !commitEdit()) cancelEdit()
          e.preventDefault()
          focusGrid()
          moveTo(rowKey, c.id)
        },
        onDoubleClick: () => startEdit('edit'),
      }),
    }
  }

  /** Picks a value from a dropdown: saves it right away. In the new-match row it then moves to the next cell. */
  const pickListValue = (value: string) => {
    if (!cur) return
    if (writeCell(cur.row, cur.col, value)) {
      setEditing(null)
      focusGrid()
      if (cur.row === NEW) move(0, 1)
    }
  }

  const cellContent = (c: Column, rowKey: string, m: Match) => {
    if (cur?.row === rowKey && cur.col === c.id && editing) {
      const choices = listChoices(c.id)
      const common = {
        autoFocus: true,
        'aria-label': longLabel(c),
        'aria-invalid': !!editing.error,
        'aria-describedby': editing.error ? 'cell-error' : undefined,
        onKeyDown: onEditorKeyDown,
        onBlur: () => {
          if (!commitEdit()) cancelEdit()
        },
      }
      if (choices) {
        // The cell keeps showing its value; the list opens under it, styled like every other dropdown.
        return (
          <>
            {renderCell(c, m, player, t)}
            {editing.anchor && (
              <Popover
                anchor={editing.anchor}
                onClose={cancelEdit}
                label={longLabel(c)}
                width={Math.max(c.id === 'position' ? 220 : 200, c.width)}
                initialFocus="[aria-selected='true']"
                className="select-pop"
              >
                <OptionList
                  value={editing.text}
                  options={[
                    { value: '', label: t('edit.notSet') },
                    ...choices.map((v) => (c.id === 'position' ? positionOption(v, t) : { value: v, label: optionLabel(c, v, player, t) })),
                  ]}
                  onPick={pickListValue}
                  query={editing.typed}
                />
              </Popover>
            )}
          </>
        )
      }
      if (c.id === 'date') {
        return (
          <div className="cell-editor">
            <input
              {...common}
              ref={openPicker}
              type="date"
              value={editing.text}
              onChange={(e) => setEditing({ ...editing, text: e.target.value, error: undefined })}
            />
            {editing.error && <div id="cell-error" role="alert" className="cell-error">{editing.error}</div>}
          </div>
        )
      }
      return (
        <div className="cell-editor">
          <input
            autoFocus
            aria-label={longLabel(c)}
            aria-invalid={!!editing.error}
            aria-describedby={editing.error ? 'cell-error' : undefined}
            value={editing.text}
            list={c.type === 'set' ? `options-${c.id}` : undefined}
            onChange={(e) => setEditing({ ...editing, text: e.target.value, error: undefined })}
            onKeyDown={onEditorKeyDown}
            onBlur={() => {
              if (!commitEdit()) cancelEdit()
            }}
          />
          {editing.error && <div id="cell-error" role="alert" className="cell-error">{editing.error}</div>}
        </div>
      )
    }
    return renderCell(c, m, player, t)
  }

  const draftEmpty = Object.keys(draft).length === 0

  const selStyle = { left: 0, width: SEL_W, minWidth: SEL_W, maxWidth: SEL_W }
  const frozenCount = columns.filter((c) => c.frozen).length
  const groupLabel = (key: string) => {
    if (!key) return t('layout.noValue')
    switch (layout.groupBy) {
      case 'team': return <TeamLabel player={player} teamId={key} />
      case 'competition': return t(`competition.${key}`)
      case 'age': return ageLabel(key, t)
      default: return key
    }
  }
  const toggleGroup = (key: string) => {
    const next = new Set(collapsed)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    setCollapsed(next)
  }

  const matchRow = (m: Match) => {
    const isSel = selected.has(m.id)
    return (
      <tr key={m.id} className={[cur?.row === m.id ? 'active-row' : '', isSel ? 'selected' : '', panelId === m.id ? 'in-panel' : ''].filter(Boolean).join(' ')}>
        <td className="sel frozen" style={selStyle}>
          <span className="sel-inner">
            <input
              type="checkbox"
              tabIndex={-1}
              checked={isSel}
              aria-label={t('select.row', { date: formatShortDate(m.date), opponent: m.opponent })}
              onClick={(e) => toggleSelect(m.id, e.shiftKey)}
              onChange={() => {}}
            />
            <button
              className="row-open"
              tabIndex={-1}
              aria-label={t('panel.open', { opponent: m.opponent })}
              title={t('panel.openTitle')}
              onClick={() => (panelId === m.id ? setPanelId(null) : openPanel(m.id))}
            >
              <Icon name="panel" size={14} />
            </button>
          </span>
        </td>
        {columns.map((c) =>
          c.id === 'opponent' ? (
            <th key={c.id} scope="row" {...cellProps(c, m.id)}>{cellContent(c, m.id, m)}</th>
          ) : (
            <td key={c.id} {...cellProps(c, m.id, c.id === 'points' || c.id === 'savePct' ? 'strong' : '')}>
              {cellContent(c, m.id, m)}
            </td>
          ),
        )}
      </tr>
    )
  }

  return (
    <div className={`match-table density-${layout.density}`}>
      {someSelected ? (
        <SelectionBar
          count={selectedRows.length}
          player={player}
          onSet={bulkSet}
          onExport={() => exportRows(selectedRows)}
          onDelete={() => setConfirmDelete(selectedRows)}
          onClear={() => setSelected(new Set())}
        />
      ) : (
        <div className="table-actions">
          <button className="btn" onClick={undo} disabled={!store.canUndo} title={t('edit.undoShortcut')}>
            <Icon name="undo" size={16} />{t('edit.undo')}
          </button>
          <button className="btn" onClick={store.redo} disabled={!store.canRedo} title={t('edit.redoShortcut')}>
            <Icon name="redo" size={16} />{t('edit.redo')}
          </button>
          <span className="ta-sep" aria-hidden="true" />
          <Select
            label={t('layout.groupBy')}
            value={layout.groupBy}
            options={GROUP_OPTIONS.map((g) => ({ value: g, label: t(`layout.group.${g}`) }))}
            onChange={(g) => { setLayout({ ...layout, groupBy: g as GroupBy }); setCollapsed(new Set()) }}
            width={220}
          />
          <button
            className="btn"
            aria-expanded={menu?.kind === 'columns'}
            onClick={(e) => { const anchor = e.currentTarget; setMenu((m) => (m?.kind === 'columns' ? null : { kind: 'columns', anchor })) }}
          >
            <Icon name="columns" size={16} />{t('layout.columns')}
          </button>
          <button
            className="btn"
            aria-expanded={menu?.kind === 'views'}
            onClick={(e) => { const anchor = e.currentTarget; setMenu((m) => (m?.kind === 'views' ? null : { kind: 'views', anchor })) }}
          >
            <Icon name="bookmark" size={16} />{t('layout.views')}
          </button>
          <div className="seg" role="radiogroup" aria-label={t('layout.rowHeight')}>
            {(['comfortable', 'compact'] as const).map((d) => (
              <button
                key={d}
                role="radio"
                aria-checked={layout.density === d}
                title={t(`layout.density.${d}`)}
                aria-label={t(`layout.density.${d}`)}
                onClick={() => setLayout({ ...layout, density: d })}
              >
                <Icon name={d === 'compact' ? 'rowsCompact' : 'rowsComfortable'} size={16} />
              </button>
            ))}
          </div>
          <button
            className="btn"
            aria-pressed={!!panelMatch}
            onClick={() => (panelMatch ? setPanelId(null) : (cur && cur.row !== NEW ? openPanel(cur.row) : shownRows[0] && openPanel(shownRows[0].id)))}
          >
            <Icon name="panel" size={16} />{t('panel.button')}
          </button>
          {activeFilters.length === 0 && <span className="hint filter-count">{t('table.shown', { shown: rows.length, total: allRows.length })}</span>}
        </div>
      )}

      {activeFilters.length > 0 && (
        <div className="filter-bar">
          <span className="hint">{t('table.filteredBy')}</span>
          {activeFilters.map(([id, f]) => {
            const col = columnById(id)!
            return (
              <span key={id} className="fchip">
                {label(col)}: {describeFilter(col, f, player, t)}
                <button aria-label={t('table.removeFilter', { column: longLabel(col) })} onClick={() => setFilter(id, undefined)}>
                  <Icon name="x" size={12} />
                </button>
              </span>
            )
          })}
          <button className="link-btn" onClick={() => onFiltersChange({})}>{t('table.clearAll')}</button>
          <span className="hint filter-count">{t('table.shown', { shown: rows.length, total: allRows.length })}</span>
        </div>
      )}

      <div
        ref={scrollRef}
        className="table-scroll"
        tabIndex={0}
        role="region"
        aria-label={t('nav.matches')}
        aria-describedby="grid-help"
        onKeyDown={onGridKeyDown}
        onPaste={onGridPaste}
      >
        <table className="data-table grid">
          <thead>
            <tr>
              <th scope="col" className="sel frozen" style={selStyle}>
                <span className="sel-inner">
                  <input
                    type="checkbox"
                    checked={allShownSelected}
                    ref={(el) => { if (el) el.indeterminate = someSelected && !allShownSelected }}
                    onChange={toggleAll}
                    aria-label={t('select.all')}
                    title={t('select.all')}
                  />
                </span>
              </th>
              {columns.map((c) => {
                const s = sort.find((x) => x.columnId === c.id)
                const filtered = isFilterActive(filters[c.id])
                return (
                  <th key={c.id} scope="col" aria-sort={s ? (s.dir === 'asc' ? 'ascending' : 'descending') : undefined} {...cellProps(c)}>
                    <div className={`th-inner ${c.align === 'right' ? 'th-right' : ''}`}>
                      <button className="th-sort" aria-describedby={`help-${c.id}`} onClick={(e) => onSortClick(c, e)}>
                        {label(c)}
                        {s && <Icon name={s.dir === 'asc' ? 'arrowUp' : 'arrowDown'} size={12} />}
                      </button>
                      <span id={`help-${c.id}`} role="tooltip" className="th-tip">
                        <strong>{longLabel(c)}</strong>
                        <span>{t(`columnHelp.${c.id}`, { defaultValue: '' })}</span>
                      </span>
                      {c.filterable && (
                        <button
                          className={`th-filter ${filtered ? 'on' : ''}`}
                          aria-label={t('table.filterColumn', { column: longLabel(c) })}
                          aria-expanded={openFilter?.id === c.id}
                          onClick={(e) => {
                            const anchor = e.currentTarget
                            setOpenFilter((o) => (o?.id === c.id ? null : { id: c.id, anchor }))
                          }}
                        >
                          <Icon name="filter" size={12} />
                        </button>
                      )}
                    </div>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            <tr className={`new-row ${draftEmpty ? 'empty' : 'dirty'}`}>
              <td className="sel frozen" style={selStyle} />
              {columns.map((c) => {
                const showHint = draftEmpty && c.id === 'opponent' && !(cur?.row === NEW && cur.col === c.id && editing)
                const Tag = c.id === 'opponent' ? 'th' : 'td'
                return (
                  <Tag key={c.id} {...(c.id === 'opponent' ? { scope: 'row' } : {})} {...cellProps(c, NEW)}>
                    {showHint ? <span className="new-hint"><Icon name="plus" size={14} />{t('edit.newRowHint')}</span> : draftEmpty && !(cur?.row === NEW && cur.col === c.id && editing) ? null : cellContent(c, NEW, draftMatch)}
                  </Tag>
                )
              })}
            </tr>
            {!draftEmpty && (
              <tr className="new-row-note" aria-live="polite">
                <td colSpan={columns.length + 1}>{t('edit.newRowSaveHint')}</td>
              </tr>
            )}
            {grouped
              ? groups.map((g) => {
                  const open = !collapsed.has(g.key)
                  const sub = computeTotals(g.rows, columns, player)
                  return (
                    <Fragment key={g.key || '—'}>
                      <tr className="group-row">
                        <td className="sel frozen" style={selStyle}>
                          <button
                            className={`group-toggle ${open ? 'open' : ''}`}
                            aria-expanded={open}
                            aria-label={t(open ? 'layout.collapse' : 'layout.expand', { group: g.key || t('layout.noValue') })}
                            onClick={() => toggleGroup(g.key)}
                          >
                            <Icon name="chevron" size={14} />
                          </button>
                        </td>
                        <th
                          scope="rowgroup"
                          colSpan={frozenCount}
                          className="frozen frozen-edge group-label"
                          style={{ left: SEL_W, width: frozenLeftWidth, minWidth: frozenLeftWidth, maxWidth: frozenLeftWidth }}
                        >
                          <span className="gl-name">{groupLabel(g.key)}</span>
                          <span className="gl-count">{t('table.matchCount', { count: g.rows.length })}</span>
                        </th>
                        {columns.slice(frozenCount).map((c) => (
                          <td key={c.id} className={[c.align === 'right' ? 'num' : '', `col-${c.id}`].join(' ')} style={{ minWidth: c.width }}>
                            {totalCell(c, sub, t)}
                          </td>
                        ))}
                      </tr>
                      {open && g.rows.map(matchRow)}
                    </Fragment>
                  )
                })
              : rows.map(matchRow)}
            {rows.length === 0 && (
              <tr>
                <td className="no-results" colSpan={columns.length + 1}>
                  {t('table.noResults')}{' '}
                  <button className="link-btn" onClick={() => onFiltersChange({})}>{t('table.clearAll')}</button>
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr className="tot">
              <td className="sel frozen" style={selStyle} />
              {columns.map((c) => <td key={c.id} {...cellProps(c)}>{totalCell(c, totals, t)}</td>)}
            </tr>
            <tr className="avg">
              <td className="sel frozen" style={selStyle} />
              {columns.map((c) => <td key={c.id} {...cellProps(c)}>{averageCell(c, totals, t)}</td>)}
            </tr>
          </tfoot>
        </table>
        {/* Suggestions while typing in list columns */}
        {columns.filter((c) => c.type === 'set').map((c) => (
          <datalist key={c.id} id={`options-${c.id}`}>
            {options(c).map((o) => <option key={o.value} value={o.label} />)}
          </datalist>
        ))}
      </div>
      <p id="grid-help" className="hint">{t('edit.keyboardHelp')}</p>

      <div className="toast-region" aria-live="polite">
        {notice && (
          <div className="toast">
            <span>{notice.text}</span>
            {notice.undo && <button className="link-btn" onClick={() => { undo(); setNotice(null) }}>{t('edit.undo')}</button>}
          </div>
        )}
      </div>

      {panelMatch && (
        <MatchPanel
          key={panelMatch.id}
          match={panelMatch}
          player={player}
          onClose={() => { setPanelId(null); focusGrid() }}
          onPrev={panelIndex > 0 ? () => panelStep(-1) : undefined}
          onNext={panelIndex !== -1 && panelIndex < shownRows.length - 1 ? () => panelStep(1) : undefined}
          onUpdate={(before, after) => store.apply({ type: 'update', before, after })}
          onDelete={(m) => setConfirmDelete([m])}
        />
      )}

      {confirmDelete && (
        <ConfirmDialog
          title={t('select.confirmTitle', { count: confirmDelete.length })}
          confirmLabel={t('select.confirmDelete', { count: confirmDelete.length })}
          cancelLabel={t('paste.cancel')}
          onConfirm={() => deleteRows(confirmDelete)}
          onClose={() => { setConfirmDelete(null); focusGrid() }}
        >
          <p>
            {confirmDelete.length === 1
              ? t('select.confirmOne', { date: formatShortDate(confirmDelete[0].date), opponent: confirmDelete[0].opponent })
              : t('select.confirmMany', { count: confirmDelete.length })}
          </p>
          <p className="hint">{t('select.confirmUndo')}</p>
        </ConfirmDialog>
      )}

      {menu?.kind === 'columns' && <ColumnsMenu anchor={menu.anchor} base={baseColumns} layout={layout} onChange={setLayout} onClose={closeMenu} />}
      {menu?.kind === 'views' && (
        <ViewsMenu
          anchor={menu.anchor}
          views={views}
          onApply={applyView}
          onApplyDefault={() => applyView({ filters: defaultFilters, sort: DEFAULT_SORT, layout: DEFAULT_LAYOUT })}
          onSave={(name) => {
            const v: SavedView = { id: newId(), name, filters, sort, layout }
            setViews([...views.filter((x) => x.name !== name), v])
            setNotice({ text: t('layout.viewSaved', { name }) })
          }}
          onDelete={(id) => setViews(views.filter((v) => v.id !== id))}
          onClose={closeMenu}
        />
      )}

      {openFilter && (
        <FilterPopover
          column={columnById(openFilter.id)!}
          columnLabel={longLabel(columnById(openFilter.id)!)}
          anchor={openFilter.anchor}
          value={filters[openFilter.id]}
          options={columnById(openFilter.id)!.type === 'set' ? options(columnById(openFilter.id)!) : []}
          onChange={(f) => setFilter(openFilter.id, f)}
          onClose={closeFilter}
        />
      )}

      {pasteOpen && (
        <PasteDialog
          player={player}
          existing={allRows}
          initialText={pasteText}
          onClose={() => {
            setPasteText('')
            onPasteOpenChange(false)
            focusGrid()
          }}
          onAdd={(ms) => {
            store.apply({ type: 'add', matches: ms })
            setNotice({ text: t('paste.added', { count: ms.length }), undo: true })
          }}
        />
      )}
    </div>
  )
}
