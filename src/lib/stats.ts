import type { Match, Result } from '../data/types'

export const isPlayed = (m: Match) => m.scoreFor !== undefined && m.scoreAgainst !== undefined

/** Win, loss or draw, and whether a win or loss came in overtime (OT) or a shootout (SO). */
export function result(m: Match): Result | undefined {
  if (!isPlayed(m)) return undefined
  if (m.scoreFor === m.scoreAgainst) return 'draw'
  const won = m.scoreFor! > m.scoreAgainst!
  if (m.decidedIn === 'overtime') return won ? 'otWin' : 'otLoss'
  if (m.decidedIn === 'shootout') return won ? 'soWin' : 'soLoss'
  return won ? 'win' : 'loss'
}

export const isWin = (r?: Result) => r === 'win' || r === 'otWin' || r === 'soWin'
export const isLoss = (r?: Result) => r === 'loss' || r === 'otLoss' || r === 'soLoss'

/** Points = goals + assists. Undefined when neither was recorded. */
export function points(m: Match): number | undefined {
  if (m.goals === undefined && m.assists === undefined) return undefined
  return (m.goals ?? 0) + (m.assists ?? 0)
}

/** Saves = shots against − goals against. */
export function saves(m: Match): number | undefined {
  if (m.shotsAgainst === undefined) return undefined
  return Math.max(0, m.shotsAgainst - (m.goalsAgainst ?? 0))
}

/** Save percentage as a fraction 0..1, or undefined when there were no shots. */
export function savePct(m: Match): number | undefined {
  const s = saves(m)
  if (s === undefined || !m.shotsAgainst) return undefined
  return s / m.shotsAgainst
}

/** Hockey seasons run 1 August to 31 July. "2026-12-12" is in season "2026/27". */
export function seasonOf(date: string): string {
  const [y, mo] = date.split('-').map(Number)
  const start = mo >= 8 ? y : y - 1
  return `${start}/${String((start + 1) % 100).padStart(2, '0')}`
}

/** Save percentage in the usual hockey style: .917 */
export function formatSavePct(v: number | undefined): string {
  if (v === undefined) return ''
  return v >= 1 ? '1.000' : v.toFixed(3).replace(/^0/, '')
}

export function formatPlusMinus(v: number | undefined): string {
  if (v === undefined) return ''
  if (v > 0) return `+${v}`
  if (v < 0) return `−${-v}`
  return '0'
}
