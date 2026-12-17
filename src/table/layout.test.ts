import { describe, expect, it } from 'vitest'
import i18n from '../i18n'
import { generateMatches, samplePlayers } from '../data/sample'
import type { Match } from '../data/types'
import { columnsFor } from './columns'
import { computeTotals } from './model'
import { DEFAULT_LAYOUT, groupRows, moveColumn, toCSV, toggleColumn, visibleColumns } from './layout'

const leo = samplePlayers[0]
const m = (over: Partial<Match>): Match => ({ id: Math.random().toString(), playerId: leo.id, date: '2026-10-01', opponent: 'A', ...over })
const base = columnsFor(leo)
const ids = (cols: { id: string }[]) => cols.map((c) => c.id)

describe('columns', () => {
  it('keeps date and opponent first, even if moved or hidden', () => {
    let layout = toggleColumn(DEFAULT_LAYOUT, 'date')
    layout = toggleColumn(layout, 'notes')
    const cols = ids(visibleColumns(base, layout))
    expect(cols.slice(0, 2)).toEqual(['date', 'opponent'])
    expect(cols).not.toContain('notes')
    expect(cols).not.toContain('season')
  })
  it('moves a column and leaves the rest in place', () => {
    const layout = moveColumn(base, DEFAULT_LAYOUT, 'goals', -1)
    const cols = ids(visibleColumns(base, layout))
    expect(cols.indexOf('goals')).toBeLessThan(cols.indexOf('score'))
    expect(cols.indexOf('score')).toBe(cols.indexOf('goals') + 1)
    // Moving past the end does nothing.
    const last = ids(visibleColumns(base, layout)).at(-1)!
    expect(moveColumn(base, layout, last, 1)).toBe(layout)
  })
  it('shows a hidden column again', () => {
    const hidden = toggleColumn(DEFAULT_LAYOUT, 'pim')
    expect(ids(visibleColumns(base, toggleColumn(hidden, 'pim')))).toContain('pim')
  })
})

describe('grouping', () => {
  const rows = [
    m({ id: '1', date: '2026-10-01', competition: 'cup', teamId: 't-leo-select', goals: 1 }),
    m({ id: '2', date: '2025-10-01', competition: 'league', teamId: 't-leo-main', goals: 2 }),
    m({ id: '3', date: '2026-11-01', teamId: 't-leo-main', goals: 3 }),
    m({ id: '4', date: '2026-12-01', competition: 'league', teamId: 't-leo-national', goals: 4 }),
  ]
  it('groups seasons newest first', () => {
    expect(groupRows(rows, 'season', leo).map((g) => [g.key, g.rows.map((r) => r.id)])).toEqual([
      ['2026/27', ['1', '3', '4']],
      ['2025/26', ['2']],
    ])
  })
  it('groups competitions in a fixed order with missing values last', () => {
    expect(groupRows(rows, 'competition', leo).map((g) => g.key)).toEqual(['league', 'cup', ''])
  })
  it('groups teams main, select, national', () => {
    expect(groupRows(rows, 'team', leo).map((g) => g.key)).toEqual(['t-leo-main', 't-leo-select', 't-leo-national'])
  })
  it('subtotals add up to the grand total', () => {
    const all = generateMatches(leo, 300, 11)
    const cols = columnsFor(leo)
    const grand = computeTotals(all, cols, leo)
    for (const by of ['season', 'team', 'opponent', 'competition'] as const) {
      const groups = groupRows(all, by, leo)
      expect(groups.reduce((s, g) => s + g.rows.length, 0)).toBe(300)
      const goals = groups.reduce((s, g) => s + computeTotals(g.rows, cols, leo).sums.goals.sum, 0)
      expect(goals).toBe(grand.sums.goals.sum)
      const wins = groups.reduce((s, g) => s + computeTotals(g.rows, cols, leo).wins, 0)
      expect(wins).toBe(grand.wins)
    }
  })
})

describe('CSV export', () => {
  it('writes readable words and quotes commas', () => {
    const rows = [m({ date: '2026-10-01', opponent: 'Rīga Lynx', homeAway: 'away', competition: 'cup', scoreFor: 4, scoreAgainst: 3, decidedIn: 'overtime', goals: 2, teamId: 't-leo-select', notes: 'Good, "fast" game' })]
    const cols = visibleColumns(base, DEFAULT_LAYOUT)
    const [head, line] = toCSV(rows, cols, leo, i18n.t).split('\r\n')
    expect(head.startsWith('Date,Opponent,Home or away,Competition,Team')).toBe(true)
    expect(line).toContain('2026-10-01,Rīga Lynx,Away,Cup,Rīga Select U12')
    expect(line).toContain('Win in overtime,4-3,2')
    expect(line.endsWith('"Good, ""fast"" game"')).toBe(true)
  })
})
