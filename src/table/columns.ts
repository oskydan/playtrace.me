/**
 * The match table's columns. Each column says how to read its value from a match,
 * which kind of filter it has, and how its total is worked out.
 */
import type { Match, Player } from '../data/types'
import { points, result, savePct, saves, seasonOf } from '../lib/stats'

export type ColumnType = 'text' | 'set' | 'number' | 'date'
export type ColumnGroup = 'shared' | 'skater' | 'goalie'

export interface Column {
  id: string
  type: ColumnType
  group: ColumnGroup
  align: 'left' | 'right'
  /** Width in pixels. Frozen columns need a fixed width. */
  width: number
  /** Stays visible when scrolling sideways. */
  frozen?: boolean
  /** Not shown as a column, only used for filtering (e.g. season). */
  hidden?: boolean
  filterable?: boolean
  /** Sort numbers high-to-low first. */
  descFirst?: boolean
  /** The value used for sorting and filtering. */
  value: (m: Match, player: Player) => string | number | undefined
  /** How the totals row adds this column up. */
  total?: 'sum'
}

const num = (id: string, get: (m: Match) => number | undefined, group: ColumnGroup, width = 56): Column => ({
  // Stat columns sort but have no filter: filtering by "2 goals" isn't useful.
  id, type: 'number', group, align: 'right', width, descFirst: true, total: 'sum', value: (m) => get(m),
})

export const allColumns: Column[] = [
  { id: 'season', type: 'set', group: 'shared', align: 'left', width: 0, hidden: true, filterable: true, value: (m) => seasonOf(m.date) },
  { id: 'date', type: 'date', group: 'shared', align: 'right', width: 90, frozen: true, filterable: true, descFirst: true, value: (m) => m.date },
  { id: 'opponent', type: 'set', group: 'shared', align: 'left', width: 172, frozen: true, filterable: true, value: (m) => m.opponent },
  { id: 'homeAway', type: 'set', group: 'shared', align: 'left', width: 72, filterable: true, value: (m) => m.homeAway },
  { id: 'competition', type: 'set', group: 'shared', align: 'left', width: 112, filterable: true, value: (m) => m.competition },
  { id: 'team', type: 'set', group: 'shared', align: 'left', width: 200, filterable: true, value: (m) => m.teamId },
  { id: 'age', type: 'set', group: 'shared', align: 'left', width: 72, filterable: true, value: (m) => m.ageGroup },
  { id: 'position', type: 'set', group: 'shared', align: 'left', width: 92, filterable: true, value: (m) => m.position },
  { id: 'result', type: 'set', group: 'shared', align: 'left', width: 92, filterable: true, value: (m) => result(m) },
  {
    id: 'score', type: 'number', group: 'shared', align: 'right', width: 72, descFirst: true,
    value: (m) => (m.scoreFor === undefined || m.scoreAgainst === undefined ? undefined : m.scoreFor - m.scoreAgainst),
  },
  num('goals', (m) => m.goals, 'skater', 48),
  num('assists', (m) => m.assists, 'skater', 48),
  num('points', points, 'skater', 48),
  num('shots', (m) => m.shots, 'skater', 60),
  num('plusMinus', (m) => m.plusMinus, 'skater', 56),
  num('pim', (m) => m.penaltyMinutes, 'skater', 56),
  num('shotsAgainst', (m) => m.shotsAgainst, 'goalie', 56),
  num('saves', saves, 'goalie', 60),
  { ...num('savePct', savePct, 'goalie', 64), total: undefined },
  num('goalsAgainst', (m) => m.goalsAgainst, 'goalie', 56),
  num('minutes', (m) => m.minutes, 'goalie', 56),
  { id: 'notes', type: 'text', group: 'shared', align: 'left', width: 260, filterable: true, value: (m) => m.notes },
]

/** Skaters see skater stats, goalies see goalie stats. */
export function columnsFor(player: Player): Column[] {
  const statGroup = player.position === 'goalie' ? 'goalie' : 'skater'
  return allColumns.filter((c) => c.group === 'shared' || c.group === statGroup)
}

export const columnById = (id: string) => allColumns.find((c) => c.id === id)
