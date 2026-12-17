/**
 * Pure functions for the match table: filtering, sorting and totals.
 * They don't know anything about the screen, which makes them easy to test.
 */
import type { Match, Player } from '../data/types'
import { isLoss, isWin, result, saves } from '../lib/stats'
import { columnById, type Column } from './columns'

export type FilterValue =
  | { kind: 'set'; values: string[] }
  | { kind: 'range'; min?: number; max?: number }
  | { kind: 'text'; text: string }
  | { kind: 'dateRange'; from?: string; to?: string }

/** Active filters, keyed by column id. */
export type Filters = Record<string, FilterValue>

export interface SortKey {
  columnId: string
  dir: 'asc' | 'desc'
}

export function isFilterActive(f: FilterValue | undefined): boolean {
  if (!f) return false
  switch (f.kind) {
    case 'set': return f.values.length > 0
    case 'range': return f.min !== undefined || f.max !== undefined
    case 'text': return f.text.trim() !== ''
    case 'dateRange': return !!f.from || !!f.to
  }
}

export function matchesFilter(value: string | number | undefined, f: FilterValue): boolean {
  switch (f.kind) {
    case 'set':
      return f.values.length === 0 || (value !== undefined && f.values.includes(String(value)))
    case 'range':
      if (value === undefined || typeof value !== 'number') return f.min === undefined && f.max === undefined
      return (f.min === undefined || value >= f.min) && (f.max === undefined || value <= f.max)
    case 'text':
      return !f.text.trim() || String(value ?? '').toLocaleLowerCase().includes(f.text.trim().toLocaleLowerCase())
    case 'dateRange':
      if (typeof value !== 'string') return !f.from && !f.to
      return (!f.from || value >= f.from) && (!f.to || value <= f.to)
  }
}

export function applyFilters(rows: Match[], filters: Filters, player: Player): Match[] {
  const active = Object.entries(filters).filter(([, f]) => isFilterActive(f))
  if (active.length === 0) return rows
  return rows.filter((m) =>
    active.every(([id, f]) => {
      const col = columnById(id)
      return col ? matchesFilter(col.value(m, player), f) : true
    }),
  )
}

/** Sorts by each key in turn. Empty values always go last. */
export function sortRows(rows: Match[], sort: SortKey[], player: Player): Match[] {
  if (sort.length === 0) return rows
  const cols = sort.map((s) => [columnById(s.columnId), s.dir === 'asc' ? 1 : -1] as const)
  return [...rows].sort((a, b) => {
    for (const [col, dir] of cols) {
      if (!col) continue
      const va = col.value(a, player)
      const vb = col.value(b, player)
      if (va === vb) continue
      if (va === undefined || va === '') return 1
      if (vb === undefined || vb === '') return -1
      const c = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb))
      if (c !== 0) return c * dir
    }
    return 0
  })
}

export interface Totals {
  count: number
  played: number
  wins: number
  draws: number
  losses: number
  goalsFor: number
  goalsAgainst: number
  /** Sum per stat column, and how many matches had a value for it. */
  sums: Record<string, { sum: number; n: number }>
  savePct?: number
}

export function computeTotals(rows: Match[], columns: Column[], player: Player): Totals {
  const t: Totals = { count: rows.length, played: 0, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, sums: {} }
  for (const c of columns) if (c.total === 'sum') t.sums[c.id] = { sum: 0, n: 0 }
  for (const m of rows) {
    const r = result(m)
    if (r) {
      t.played++
      if (isWin(r)) t.wins++
      else if (isLoss(r)) t.losses++
      else t.draws++
      t.goalsFor += m.scoreFor!
      t.goalsAgainst += m.scoreAgainst!
    }
    for (const c of columns) {
      if (c.total !== 'sum') continue
      const v = c.value(m, player)
      if (typeof v === 'number') {
        t.sums[c.id].sum += v
        t.sums[c.id].n++
      }
    }
  }
  // Season save percentage = all saves / all shots against (not the average of each match).
  const sa = rows.reduce((s, m) => s + (m.shotsAgainst ?? 0), 0)
  if (sa > 0) t.savePct = rows.reduce((s, m) => s + (saves(m) ?? 0), 0) / sa
  return t
}

/** Seasons that have matches, newest first. */
export function seasonsIn(rows: Match[], player: Player): string[] {
  const col = columnById('season')!
  return [...new Set(rows.map((m) => String(col.value(m, player))))].sort().reverse()
}
