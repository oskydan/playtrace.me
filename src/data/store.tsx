/**
 * Where the app gets and saves its data.
 * For now the matches live in this browser (invented example data to start with).
 * In step 8 this file will talk to the online database instead, and the screens won't change.
 *
 * Tip for checking the screens: add ?state=loading, ?state=error or ?state=empty to the address.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState, type ReactNode } from 'react'
import type { Match, Player } from './types'
import { sampleMatches, samplePlayers } from './sample'
import { reducer, type Change } from './history'

export type LoadState<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T }

const STORAGE_KEY = 'playtrace.demo.matches.v3'

function loadSaved(): Match[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as Match[]
  } catch {
    // Broken saved data: start again from the example data.
  }
  return sampleMatches
}

interface MatchStore {
  matches: Match[]
  apply: (c: Change) => void
  undo: () => void
  redo: () => void
  canUndo: boolean
  canRedo: boolean
  resetExampleData: () => void
}

const MatchStoreContext = createContext<MatchStore | null>(null)

export function MatchStoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => ({ matches: loadSaved(), undo: [], redo: [] }))
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.matches))
  }, [state.matches])
  const apply = useCallback((change: Change) => dispatch({ type: 'apply', change }), [])
  const undo = useCallback(() => dispatch({ type: 'undo' }), [])
  const redo = useCallback(() => dispatch({ type: 'redo' }), [])
  const resetExampleData = useCallback(() => dispatch({ type: 'reset', matches: sampleMatches }), [])
  const value = useMemo(
    () => ({ matches: state.matches, apply, undo, redo, canUndo: state.undo.length > 0, canRedo: state.redo.length > 0, resetExampleData }),
    [state, apply, undo, redo, resetExampleData],
  )
  return <MatchStoreContext.Provider value={value}>{children}</MatchStoreContext.Provider>
}

export function useMatchStore(): MatchStore {
  const ctx = useContext(MatchStoreContext)
  if (!ctx) throw new Error('useMatchStore must be used inside MatchStoreProvider')
  return ctx
}

function forcedState() {
  return new URLSearchParams(window.location.search).get('state')
}

export function usePlayers(): Player[] {
  return samplePlayers
}

export function useMatches(playerId: string): [LoadState<Match[]>, () => void] {
  const { matches } = useMatchStore()
  const [loaded, setLoaded] = useState<'loading' | 'error' | 'ready'>('loading')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const forced = forcedState()
    if (forced === 'loading') return
    const timer = setTimeout(() => setLoaded(forced === 'error' ? 'error' : 'ready'), 250)
    return () => {
      clearTimeout(timer)
      setLoaded('loading')
    }
  }, [playerId, attempt])
  const data = useMemo(
    () => (forcedState() === 'empty' ? [] : matches.filter((m) => m.playerId === playerId)),
    [matches, playerId],
  )
  const state: LoadState<Match[]> = loaded === 'ready' ? { status: 'ready', data } : { status: loaded }
  return [state, () => setAttempt((a) => a + 1)]
}

export const newId = () => crypto.randomUUID()

export const PlayerContext = createContext<{ player: Player; setPlayerId: (id: string) => void } | null>(null)

export function useCurrentPlayer() {
  const ctx = useContext(PlayerContext)
  if (!ctx) throw new Error('useCurrentPlayer must be used inside PlayerContext')
  return ctx
}
