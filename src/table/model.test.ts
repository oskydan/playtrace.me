import { describe, expect, it } from 'vitest'
import { generateMatches, samplePlayers } from '../data/sample'
import type { Match } from '../data/types'
import { columnsFor } from './columns'
import { applyFilters, computeTotals, isFilterActive, sortRows } from './model'

const leo = samplePlayers[0]
const anna = samplePlayers[1]
const m = (over: Partial<Match>): Match => ({ id: Math.random().toString(), playerId: leo.id, date: '2026-10-01', opponent: 'A', ...over })

const rows: Match[] = [
  m({ id: '1', date: '2026-10-01', opponent: 'Rīga Lynx', competition: 'league', homeAway: 'home', scoreFor: 5, scoreAgainst: 3, goals: 2, assists: 1, shots: 4, plusMinus: 1, penaltyMinutes: 0, teamId: 't-leo-main', notes: 'Strong 2nd period' }),
  m({ id: '2', date: '2026-11-15', opponent: 'Ogre Wolves', competition: 'cup', homeAway: 'away', scoreFor: 2, scoreAgainst: 2, goals: 0, assists: 0, shots: 2, plusMinus: -1, penaltyMinutes: 2, teamId: 't-leo-select' }),
  m({ id: '3', date: '2027-01-10', opponent: 'Rīga Lynx', competition: 'league', homeAway: 'away', scoreFor: 3, scoreAgainst: 4, decidedIn: 'overtime', goals: 1, assists: 2, shots: 5, plusMinus: 0, penaltyMinutes: 4, teamId: 't-leo-main' }),
  m({ id: '4', date: '2025-12-01', opponent: 'Tallinn Stars', competition: 'friendly', homeAway: 'home', scoreFor: 1, scoreAgainst: 0, goals: 1, shots: 1, teamId: 't-leo-national' }),
]

describe('filters', () => {
  it('filters by a set of values', () => {
    expect(applyFilters(rows, { opponent: { kind: 'set', values: ['Rīga Lynx'] } }, leo).map((r) => r.id)).toEqual(['1', '3'])
    expect(applyFilters(rows, { team: { kind: 'set', values: ['t-leo-select', 't-leo-national'] } }, leo).map((r) => r.id)).toEqual(['2', '4'])
  })
  it('filters by season', () => {
    expect(applyFilters(rows, { season: { kind: 'set', values: ['2026/27'] } }, leo).map((r) => r.id)).toEqual(['1', '2', '3'])
  })
  it('filters by result, including overtime and draws', () => {
    expect(applyFilters(rows, { result: { kind: 'set', values: ['otLoss', 'draw'] } }, leo).map((r) => r.id)).toEqual(['2', '3'])
  })
  it('filters by number range and date range', () => {
    expect(applyFilters(rows, { goals: { kind: 'range', min: 1 } }, leo).map((r) => r.id)).toEqual(['1', '3', '4'])
    expect(applyFilters(rows, { points: { kind: 'range', min: 1, max: 2 } }, leo).map((r) => r.id)).toEqual(['4'])
    expect(applyFilters(rows, { date: { kind: 'dateRange', from: '2026-11-01', to: '2026-12-31' } }, leo).map((r) => r.id)).toEqual(['2'])
  })
  it('filters notes by text, ignoring case', () => {
    expect(applyFilters(rows, { notes: { kind: 'text', text: 'STRONG' } }, leo).map((r) => r.id)).toEqual(['1'])
  })
  it('combines filters with AND', () => {
    expect(applyFilters(rows, { competition: { kind: 'set', values: ['league'] }, homeAway: { kind: 'set', values: ['away'] } }, leo).map((r) => r.id)).toEqual(['3'])
  })
  it('ignores empty filters', () => {
    expect(isFilterActive({ kind: 'set', values: [] })).toBe(false)
    expect(isFilterActive({ kind: 'text', text: '  ' })).toBe(false)
    expect(applyFilters(rows, { opponent: { kind: 'set', values: [] } }, leo)).toHaveLength(4)
  })
})

describe('sorting', () => {
  it('sorts by date and by numbers, empty values last', () => {
    expect(sortRows(rows, [{ columnId: 'date', dir: 'desc' }], leo).map((r) => r.id)).toEqual(['3', '2', '1', '4'])
    expect(sortRows(rows, [{ columnId: 'assists', dir: 'desc' }], leo).map((r) => r.id)).toEqual(['3', '1', '2', '4'])
    expect(sortRows(rows, [{ columnId: 'assists', dir: 'asc' }], leo).map((r) => r.id)).toEqual(['2', '1', '3', '4'])
  })
  it('uses a second key for ties', () => {
    expect(sortRows(rows, [{ columnId: 'opponent', dir: 'asc' }, { columnId: 'date', dir: 'desc' }], leo).map((r) => r.id)).toEqual(['2', '3', '1', '4'])
  })
})

describe('totals', () => {
  it('adds up the filtered rows', () => {
    const season = applyFilters(rows, { season: { kind: 'set', values: ['2026/27'] } }, leo)
    const t = computeTotals(season, columnsFor(leo), leo)
    expect(t.count).toBe(3)
    expect([t.wins, t.draws, t.losses]).toEqual([1, 1, 1])
    expect([t.goalsFor, t.goalsAgainst]).toEqual([10, 9])
    expect(t.sums.goals).toEqual({ sum: 3, n: 3 })
    expect(t.sums.points).toEqual({ sum: 6, n: 3 })
    expect(t.sums.pim).toEqual({ sum: 6, n: 3 })
    expect(t.sums.plusMinus.sum).toBe(0)
  })
  it('works out the season save percentage from all shots', () => {
    const gm: Match[] = [
      { id: 'g1', playerId: anna.id, date: '2026-10-01', opponent: 'A', scoreFor: 2, scoreAgainst: 1, shotsAgainst: 20, goalsAgainst: 1 },
      { id: 'g2', playerId: anna.id, date: '2026-10-08', opponent: 'B', scoreFor: 1, scoreAgainst: 4, shotsAgainst: 10, goalsAgainst: 4 },
    ]
    const t = computeTotals(gm, columnsFor(anna), anna)
    expect(t.sums.saves.sum).toBe(25)
    expect(t.savePct).toBeCloseTo(25 / 30)
  })
  it('handles 300 matches quickly', () => {
    const many = generateMatches(leo, 300, 3)
    const start = performance.now()
    const filtered = applyFilters(many, { competition: { kind: 'set', values: ['league'] } }, leo)
    sortRows(filtered, [{ columnId: 'points', dir: 'desc' }], leo)
    computeTotals(filtered, columnsFor(leo), leo)
    expect(performance.now() - start).toBeLessThan(50)
  })
})
