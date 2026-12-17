import { describe, expect, it } from 'vitest'
import { reducer, type MatchState } from './history'
import type { Match } from './types'

const a: Match = { id: 'a', playerId: 'p', date: '2026-10-01', opponent: 'A', goals: 1 }
const b: Match = { id: 'b', playerId: 'p', date: '2026-10-02', opponent: 'B' }
const start: MatchState = { matches: [a], undo: [], redo: [] }

describe('undo and redo', () => {
  it('undoes and redoes an edit', () => {
    let s = reducer(start, { type: 'apply', change: { type: 'update', before: a, after: { ...a, goals: 3 } } })
    expect(s.matches[0].goals).toBe(3)
    s = reducer(s, { type: 'undo' })
    expect(s.matches[0].goals).toBe(1)
    s = reducer(s, { type: 'redo' })
    expect(s.matches[0].goals).toBe(3)
  })
  it('undoes adding and deleting several matches in one step', () => {
    let s = reducer(start, { type: 'apply', change: { type: 'add', matches: [b, { ...b, id: 'c' }] } })
    expect(s.matches).toHaveLength(3)
    s = reducer(s, { type: 'undo' })
    expect(s.matches.map((m) => m.id)).toEqual(['a'])
    s = reducer(s, { type: 'apply', change: { type: 'delete', matches: [a] } })
    expect(s.matches).toHaveLength(0)
    s = reducer(s, { type: 'undo' })
    expect(s.matches.map((m) => m.id)).toEqual(['a'])
  })
  it('undoes a change to several matches in one step', () => {
    const two: MatchState = { matches: [a, b], undo: [], redo: [] }
    let s = reducer(two, {
      type: 'apply',
      change: { type: 'updateMany', before: [a, b], after: [{ ...a, competition: 'cup' }, { ...b, competition: 'cup' }] },
    })
    expect(s.matches.map((m) => m.competition)).toEqual(['cup', 'cup'])
    s = reducer(s, { type: 'undo' })
    expect(s.matches.map((m) => m.competition)).toEqual([undefined, undefined])
  })
  it('clears redo after a new change', () => {
    let s = reducer(start, { type: 'apply', change: { type: 'update', before: a, after: { ...a, goals: 2 } } })
    s = reducer(s, { type: 'undo' })
    s = reducer(s, { type: 'apply', change: { type: 'update', before: a, after: { ...a, goals: 5 } } })
    expect(s.redo).toHaveLength(0)
    expect(reducer(s, { type: 'redo' })).toBe(s)
  })
})
