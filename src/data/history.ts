/**
 * The list of matches plus an undo/redo history.
 * Every change is recorded as a step that knows how to reverse itself.
 */
import type { Match } from './types'

export type Change =
  | { type: 'update'; before: Match; after: Match }
  /** Several matches changed at once, e.g. "set competition to Cup" for 5 rows. One undo step. */
  | { type: 'updateMany'; before: Match[]; after: Match[] }
  | { type: 'add'; matches: Match[] }
  | { type: 'delete'; matches: Match[] }

export interface MatchState {
  matches: Match[]
  undo: Change[]
  redo: Change[]
}

export type Action =
  | { type: 'apply'; change: Change }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'reset'; matches: Match[] }

function run(matches: Match[], c: Change, reverse: boolean): Match[] {
  if (c.type === 'update') {
    const to = reverse ? c.before : c.after
    return matches.map((m) => (m.id === to.id ? to : m))
  }
  if (c.type === 'updateMany') {
    const to = new Map((reverse ? c.before : c.after).map((m) => [m.id, m]))
    return matches.map((m) => to.get(m.id) ?? m)
  }
  const adding = (c.type === 'add') !== reverse
  if (adding) return [...c.matches, ...matches]
  const ids = new Set(c.matches.map((m) => m.id))
  return matches.filter((m) => !ids.has(m.id))
}

const MAX_HISTORY = 100

export function reducer(state: MatchState, a: Action): MatchState {
  switch (a.type) {
    case 'apply':
      return { matches: run(state.matches, a.change, false), undo: [...state.undo, a.change].slice(-MAX_HISTORY), redo: [] }
    case 'undo': {
      const c = state.undo.at(-1)
      if (!c) return state
      return { matches: run(state.matches, c, true), undo: state.undo.slice(0, -1), redo: [...state.redo, c] }
    }
    case 'redo': {
      const c = state.redo.at(-1)
      if (!c) return state
      return { matches: run(state.matches, c, false), undo: [...state.undo, c], redo: state.redo.slice(0, -1) }
    }
    case 'reset':
      return { matches: a.matches, undo: [], redo: [] }
  }
}
