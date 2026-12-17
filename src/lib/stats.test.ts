import { describe, expect, it } from 'vitest'
import { formatPlusMinus, formatSavePct, points, result, savePct, saves, seasonOf } from './stats'
import type { Match } from '../data/types'

const base: Match = { id: '1', playerId: 'p', date: '2026-12-12', opponent: 'Rīga Lynx' }

describe('stats', () => {
  it('calculates points from goals and assists', () => {
    expect(points({ ...base, goals: 2, assists: 1 })).toBe(3)
    expect(points({ ...base, goals: 1 })).toBe(1)
    expect(points(base)).toBeUndefined()
  })
  it('calculates saves and save percentage', () => {
    const m = { ...base, shotsAgainst: 24, goalsAgainst: 2 }
    expect(saves(m)).toBe(22)
    expect(savePct(m)).toBeCloseTo(0.9167, 4)
    expect(formatSavePct(savePct(m))).toBe('.917')
    expect(savePct({ ...base, shotsAgainst: 0, goalsAgainst: 0 })).toBeUndefined()
    expect(formatSavePct(1)).toBe('1.000')
  })
  it('works out the result', () => {
    expect(result({ ...base, scoreFor: 5, scoreAgainst: 3 })).toBe('win')
    expect(result({ ...base, scoreFor: 1, scoreAgainst: 3 })).toBe('loss')
    expect(result({ ...base, scoreFor: 2, scoreAgainst: 2 })).toBe('draw')
    expect(result({ ...base, scoreFor: 2, scoreAgainst: 2, decidedIn: 'shootout' })).toBe('draw')
    expect(result({ ...base, scoreFor: 3, scoreAgainst: 2, decidedIn: 'overtime' })).toBe('otWin')
    expect(result({ ...base, scoreFor: 2, scoreAgainst: 3, decidedIn: 'overtime' })).toBe('otLoss')
    expect(result({ ...base, scoreFor: 4, scoreAgainst: 3, decidedIn: 'shootout' })).toBe('soWin')
    expect(result({ ...base, scoreFor: 3, scoreAgainst: 4, decidedIn: 'shootout' })).toBe('soLoss')
    expect(result({ ...base, scoreFor: 4, scoreAgainst: 3, decidedIn: 'regulation' })).toBe('win')
    expect(result(base)).toBeUndefined()
  })
  it('puts dates in the right season', () => {
    expect(seasonOf('2026-12-12')).toBe('2026/27')
    expect(seasonOf('2027-07-31')).toBe('2026/27')
    expect(seasonOf('2027-08-01')).toBe('2027/28')
    expect(seasonOf('2099-09-01')).toBe('2099/00')
  })
  it('formats plus/minus', () => {
    expect(formatPlusMinus(2)).toBe('+2')
    expect(formatPlusMinus(-1)).toBe('−1')
    expect(formatPlusMinus(0)).toBe('0')
  })
})
