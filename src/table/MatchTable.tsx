import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Match, Player } from '../data/types'
import { newId, useMatchStore } from '../data/store'
import { formatShortDate } from '../lib/format'
import { Icon } from '../components/Icon'
import { columnById, columnsFor, type Column } from './columns'
import { averageCell, renderCell, totalCell } from './cells'
import { FilterPopover, type FilterOption } from './FilterPopover'
import { describeFilter, optionLabel } from './labels'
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
}

const NEW = 'new'
type Active = { row: string; col: string }
type Editing = { mode: 'replace' | 'edit'; text: string; error?: string }
type Notice = { text: string; undo?: boolean }

const REQUIRED = ['date', 'opponent']

export function MatchTable({ player, allRows, rows, filters, onFiltersChange, sort, onSortChange, pasteOpen, onPasteOpenChange }: Props) {
  const { t } = useTranslation()
  const store = useMatchStore()
  const columns = useMemo(() => columnsFor(player).filter((c) => !c.hidden), [player])
  const totals = useMemo(() => computeTotals(rows, columns, player), [rows, columns, player])
  const [openFilter, setOpenFilter] = useState<{ id: string; anchor: HTMLElement } | null>(null)
  const closeFilter = useCallback(() => setOpenFilter(null), [])

  // Spreadsheet state
  const scrollRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState<Active | null>(null)
  const [editing, setEditing] = useState<Editing | null>(null)
  const draftDefaults = useMemo<Partial<Match>>(
    () => ({ teamId: player.teams.find((tm) => tm.kind === 'main')?.id, position: player.position, jerseyNumber: player.jerseyNumber }),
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

  const rowKeys = useMemo(() => [NEW, ...rows.map((m) => m.id)], [rows])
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
    setEditing({ mode, text: initial ?? (m ? editText(cur.col, m, player) : '') })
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
        }
        return
      case 'Delete':
      case 'Backspace':
        if (cur && EDITABLE.has(cur.col) && !(cur.row !== NEW && REQUIRED.includes(cur.col))) {
          e.preventDefault()
          writeCell(cur.row, cur.col, '')
        }
        return
    }
    if (cur && e.key.length === 1) {
      e.preventDefault()
      startEdit('replace', e.key)
    }
  }

  const onEditorKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    e.stopPropagation()
    if (!editing) return
    const quickMove = editing.mode === 'replace'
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
    let left = 0
    for (const c of columns) if (c.frozen) { out[c.id] = left; left += c.width }
    return out
  }, [columns])
  const lastFrozen = columns.filter((c) => c.frozen).at(-1)?.id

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
    return col.id === 'season' ? list.sort((a, b) => b.value.localeCompare(a.value)) : list.sort((a, b) => a.label.localeCompare(b.label))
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
        isActive ? 'active' : '', isActive && editing ? 'editing' : '', missing ? 'missing' : '',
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

  const cellContent = (c: Column, rowKey: string, m: Match) => {
    if (cur?.row === rowKey && cur.col === c.id && editing) {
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

  return (
    <div className="match-table">
      <div className="table-actions">
        <button className="btn" onClick={undo} disabled={!store.canUndo} title={t('edit.undoShortcut')}>
          <Icon name="undo" size={16} />{t('edit.undo')}
        </button>
        <button className="btn" onClick={store.redo} disabled={!store.canRedo} title={t('edit.redoShortcut')}>
          <Icon name="redo" size={16} />{t('edit.redo')}
        </button>
        <span className="hint">{t('edit.keyboardHelp')}</span>
        {activeFilters.length === 0 && <span className="hint filter-count">{t('table.shown', { shown: rows.length, total: allRows.length })}</span>}
      </div>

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
        onKeyDown={onGridKeyDown}
        onPaste={onGridPaste}
      >
        <table className="data-table grid">
          <thead>
            <tr>
              {columns.map((c) => {
                const s = sort.find((x) => x.columnId === c.id)
                const filtered = isFilterActive(filters[c.id])
                return (
                  <th key={c.id} scope="col" aria-sort={s ? (s.dir === 'asc' ? 'ascending' : 'descending') : undefined} {...cellProps(c)}>
                    <div className={`th-inner ${c.align === 'right' ? 'th-right' : ''}`}>
                      <button className="th-sort" title={longLabel(c)} onClick={(e) => onSortClick(c, e)}>
                        {label(c)}
                        {s && <Icon name={s.dir === 'asc' ? 'arrowUp' : 'arrowDown'} size={12} />}
                      </button>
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
                <td colSpan={columns.length}>{t('edit.newRowSaveHint')}</td>
              </tr>
            )}
            {rows.map((m) => (
              <tr key={m.id} className={cur?.row === m.id ? 'active-row' : undefined}>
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
            ))}
            {rows.length === 0 && (
              <tr>
                <td className="no-results" colSpan={columns.length}>
                  {t('table.noResults')}{' '}
                  <button className="link-btn" onClick={() => onFiltersChange({})}>{t('table.clearAll')}</button>
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr className="tot">
              {columns.map((c) => <td key={c.id} {...cellProps(c)}>{totalCell(c, totals, t)}</td>)}
            </tr>
            <tr className="avg">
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

      <div className="toast-region" aria-live="polite">
        {notice && (
          <div className="toast">
            <span>{notice.text}</span>
            {notice.undo && <button className="link-btn" onClick={() => { undo(); setNotice(null) }}>{t('edit.undo')}</button>}
          </div>
        )}
      </div>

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
