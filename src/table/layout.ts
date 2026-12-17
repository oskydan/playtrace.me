/**
 * How the match table is laid out: column order, hidden columns, row height and grouping.
 * Also groups rows for "Group by" and turns rows into CSV for export.
 * Pure functions, so they are easy to test.
 */
import type { TFunction } from 'i18next'
import { AGE_GROUPS, type Match, type Player } from '../data/types'
import { formatSavePct } from '../lib/stats'
import { columnById, type Column } from './columns'
import { optionLabel } from './labels'
import type { Filters, SortKey } from './model'

export type Density = 'comfortable' | 'compact'
export type GroupBy = 'none' | 'season' | 'team' | 'age' | 'opponent' | 'competition'
export const GROUP_OPTIONS: GroupBy[] = ['none', 'season', 'team', 'age', 'opponent', 'competition']

export interface Layout {
  /** Column ids in the order the parent chose. Columns missing here keep their default place. */
  order: string[]
  hidden: string[]
  density: Density
  groupBy: GroupBy
}

export const DEFAULT_LAYOUT: Layout = { order: [], hidden: [], density: 'comfortable', groupBy: 'none' }

/** A named set of filters, sorting and layout the parent can come back to. */
export interface SavedView {
  id: string
  name: string
  filters: Filters
  sort: SortKey[]
  layout: Layout
}

/** The columns to show, in order. Frozen columns (date, opponent) always come first and can't be hidden. */
export function visibleColumns(base: Column[], layout: Layout): Column[] {
  const shown = base.filter((c) => !c.hidden)
  const frozen = shown.filter((c) => c.frozen)
  const rest = shown.filter((c) => !c.frozen && !layout.hidden.includes(c.id))
  const rank = (c: Column) => {
    const i = layout.order.indexOf(c.id)
    return i === -1 ? layout.order.length + shown.indexOf(c) : i
  }
  return [...frozen, ...rest.sort((a, b) => rank(a) - rank(b))]
}

/** The movable columns in their current order, hidden ones included. */
export function orderedMovable(base: Column[], layout: Layout): Column[] {
  const movable = base.filter((c) => !c.hidden && !c.frozen)
  const rank = (c: Column) => {
    const i = layout.order.indexOf(c.id)
    return i === -1 ? layout.order.length + movable.indexOf(c) : i
  }
  return [...movable].sort((a, b) => rank(a) - rank(b))
}

/** Moves a column one place left (-1) or right (+1). */
export function moveColumn(base: Column[], layout: Layout, id: string, delta: -1 | 1): Layout {
  const ids = orderedMovable(base, layout).map((c) => c.id)
  const i = ids.indexOf(id)
  const j = i + delta
  if (i === -1 || j < 0 || j >= ids.length) return layout
  ;[ids[i], ids[j]] = [ids[j], ids[i]]
  return { ...layout, order: ids }
}

export function toggleColumn(layout: Layout, id: string): Layout {
  const hidden = layout.hidden.includes(id) ? layout.hidden.filter((h) => h !== id) : [...layout.hidden, id]
  return { ...layout, hidden }
}

export interface Group {
  /** The grouped value, or '' for matches without one. */
  key: string
  rows: Match[]
}

const COMPETITION_ORDER = ['league', 'cup', 'tournament', 'friendly']

/** Splits rows into groups. Rows keep their sort order inside each group. Matches without a value go last. */
export function groupRows(rows: Match[], groupBy: GroupBy, player: Player): Group[] {
  if (groupBy === 'none') return [{ key: '', rows }]
  const col = columnById(groupBy)!
  const map = new Map<string, Match[]>()
  for (const m of rows) {
    const key = String(col.value(m, player) ?? '')
    const list = map.get(key)
    if (list) list.push(m)
    else map.set(key, [m])
  }
  const rank = (key: string): number | string => {
    switch (groupBy) {
      case 'team': {
        const i = player.teams.findIndex((tm) => tm.id === key)
        return i === -1 ? 999 : i
      }
      case 'age': {
        const i = (AGE_GROUPS as readonly string[]).indexOf(key)
        return i === -1 ? 999 : i
      }
      case 'competition': {
        const i = COMPETITION_ORDER.indexOf(key)
        return i === -1 ? 999 : i
      }
      default:
        return key
    }
  }
  return [...map]
    .map(([key, list]) => ({ key, rows: list }))
    .sort((a, b) => {
      if (!a.key) return 1
      if (!b.key) return -1
      const ra = rank(a.key)
      const rb = rank(b.key)
      if (typeof ra === 'number' && typeof rb === 'number') return ra - rb
      // Newest season first; opponents A to Z.
      return groupBy === 'season' ? String(rb).localeCompare(String(ra)) : String(ra).localeCompare(String(rb))
    })
}

/** One cell's value for a CSV file: plain words and numbers, no formatting. */
function csvValue(col: Column, m: Match, player: Player, t: TFunction): string {
  switch (col.id) {
    case 'score': return m.scoreFor === undefined ? '' : `${m.scoreFor}-${m.scoreAgainst}`
    case 'savePct': {
      const v = col.value(m, player)
      return typeof v === 'number' ? formatSavePct(v).replace(/^\./, '0.') : ''
    }
  }
  const v = col.value(m, player)
  if (v === undefined || v === '') return ''
  if (col.type === 'set' && col.id !== 'opponent') return optionLabel(col, String(v), player, t)
  return String(v)
}

const quote = (s: string) => (/[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)

/** Rows as CSV text that Excel, Numbers and Google Sheets can open. */
export function toCSV(rows: Match[], columns: Column[], player: Player, t: TFunction): string {
  const head = columns.map((c) => quote(t(`columnTitles.${c.id}`, { defaultValue: t(`columns.${c.id}`) })))
  const body = rows.map((m) => columns.map((c) => quote(csvValue(c, m, player, t))).join(','))
  return [head.join(','), ...body].join('\r\n')
}

/** Starts a file download in the browser. */
export function downloadText(filename: string, text: string, type = 'text/csv;charset=utf-8') {
  // The byte-order mark helps Excel read letters like ē and ņ correctly.
  const blob = new Blob(['\ufeff', text], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
