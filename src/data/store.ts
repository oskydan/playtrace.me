/**
 * Where the app gets its data. For now this returns invented example data.
 * In step 8 this file will talk to the online database instead, and the rest of the app won't change.
 *
 * Tip for checking the screens: add ?state=loading, ?state=error or ?state=empty to the address.
 */
import { createContext, useContext, useEffect, useState } from 'react'
import type { Match, Player } from './types'
import { sampleMatches, samplePlayers } from './sample'

export type LoadState<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T }

function forcedState() {
  return new URLSearchParams(window.location.search).get('state')
}

export function usePlayers(): Player[] {
  return samplePlayers
}

export function useMatches(playerId: string): [LoadState<Match[]>, () => void] {
  const [state, setState] = useState<LoadState<Match[]>>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    setState({ status: 'loading' })
    const forced = forcedState()
    if (forced === 'loading') return
    const timer = setTimeout(() => {
      if (forced === 'error') setState({ status: 'error' })
      else if (forced === 'empty') setState({ status: 'ready', data: [] })
      else setState({ status: 'ready', data: sampleMatches.filter((m) => m.playerId === playerId) })
    }, 250)
    return () => clearTimeout(timer)
  }, [playerId, attempt])
  return [state, () => setAttempt((a) => a + 1)]
}

export const PlayerContext = createContext<{ player: Player; setPlayerId: (id: string) => void } | null>(null)

export function useCurrentPlayer() {
  const ctx = useContext(PlayerContext)
  if (!ctx) throw new Error('useCurrentPlayer must be used inside PlayerContext')
  return ctx
}
