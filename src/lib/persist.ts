import { useEffect, useState } from 'react'

/** Like useState, but remembered on this device between visits. */
export function usePersistentState<T>(key: string, initial: T): [T, (v: T) => void] {
  const [state, setState] = useState<{ key: string; value: T }>(() => ({ key, value: read(key, initial) }))
  // When the key changes (e.g. another player), load that key's value.
  const value = state.key === key ? state.value : read(key, initial)
  useEffect(() => {
    if (state.key === key) localStorage.setItem(key, JSON.stringify(state.value))
  }, [key, state])
  return [value, (v: T) => setState({ key, value: v })]
}

function read<T>(key: string, initial: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return initial
    const parsed = JSON.parse(raw)
    // Objects get any new settings added since they were saved.
    return Array.isArray(initial) ? parsed : { ...initial, ...parsed }
  } catch {
    return initial
  }
}
