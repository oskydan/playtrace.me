import type { TFunction } from 'i18next'
import type { Player } from '../data/types'
import { formatShortDate } from '../lib/format'
import type { Column } from './columns'
import type { FilterValue } from './model'

/** "U12" stays as it is; "senior" is translated. */
export const ageLabel = (value: string, t: TFunction) => (value === 'senior' ? t('age.senior') : value)

/** The words shown for a value in a filter list or chip, e.g. "away" → "Away". */
export function optionLabel(col: Column, value: string, player: Player, t: TFunction): string {
  switch (col.id) {
    case 'homeAway': return t(`homeAway.${value}`)
    case 'competition': return t(`competition.${value}`)
    case 'result': return t(`resultTitle.${value}`)
    case 'position': return t(`positionLabel.${value}`)
    case 'age': return ageLabel(value, t)
    case 'team': return player.teams.find((tm) => tm.id === value)?.name ?? value
    default: return value
  }
}

/** A short description of an active filter, for the chips above the table. */
export function describeFilter(col: Column, f: FilterValue, player: Player, t: TFunction): string {
  switch (f.kind) {
    case 'set':
      return f.values.length > 3
        ? t('table.chip.nSelected', { count: f.values.length })
        : f.values.map((v) => optionLabel(col, v, player, t)).join(', ')
    case 'range':
      if (f.min !== undefined && f.max !== undefined) return t('table.chip.between', { min: f.min, max: f.max })
      if (f.min !== undefined) return t('table.chip.atLeast', { min: f.min })
      return t('table.chip.atMost', { max: f.max })
    case 'dateRange':
      if (f.from && f.to) return t('table.chip.between', { min: formatShortDate(f.from), max: formatShortDate(f.to) })
      if (f.from) return t('table.chip.from', { from: formatShortDate(f.from) })
      return t('table.chip.until', { to: formatShortDate(f.to!) })
    case 'text':
      return t('table.chip.contains', { text: f.text.trim() })
  }
}
