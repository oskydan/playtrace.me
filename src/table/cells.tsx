import type { ReactNode } from 'react'
import type { TFunction } from 'i18next'
import type { Match, Player } from '../data/types'
import { formatShortDate } from '../lib/format'
import { formatPlusMinus, formatSavePct, points, result, savePct, saves } from '../lib/stats'
import { ResultChip } from '../components/ResultChip'
import { TeamLabel } from '../components/TeamLabel'
import type { Column } from './columns'
import { ageLabel } from './labels'
import type { Totals } from './model'

export function renderCell(col: Column, m: Match, player: Player, t: TFunction): ReactNode {
  switch (col.id) {
    case 'date': return m.date ? formatShortDate(m.date) : ''
    case 'opponent': return m.opponent
    case 'homeAway': return m.homeAway && t(`homeAway.${m.homeAway}`)
    case 'competition': return m.competition && t(`competition.${m.competition}`)
    case 'team': return <TeamLabel player={player} teamId={m.teamId} />
    case 'age': return m.ageGroup && ageLabel(m.ageGroup, t)
    case 'position': return m.position && t(`positionLabel.${m.position}`)
    case 'result': return <ResultChip result={result(m)} />
    case 'score': return m.scoreFor === undefined ? '' : `${m.scoreFor}–${m.scoreAgainst}`
    case 'goals': return m.goals
    case 'assists': return m.assists
    case 'points': return points(m)
    case 'shots': return m.shots
    case 'plusMinus': return formatPlusMinus(m.plusMinus)
    case 'pim': return m.penaltyMinutes
    case 'shotsAgainst': return m.shotsAgainst
    case 'saves': return saves(m)
    case 'savePct': return formatSavePct(savePct(m))
    case 'goalsAgainst': return m.goalsAgainst
    case 'minutes': return m.minutes
    case 'notes': return m.notes
    default: return null
  }
}

const fmt = (v: number, digits: number) => (Number.isInteger(v) && digits === 0 ? String(v) : v.toFixed(digits))

export function totalCell(col: Column, tot: Totals, t: TFunction): ReactNode {
  switch (col.id) {
    case 'date': return t('table.totals')
    case 'opponent': return t('table.matchCount', { count: tot.count })
    case 'result':
      return <span title={t('table.record', { wins: tot.wins, draws: tot.draws, losses: tot.losses })}>{`${tot.wins}–${tot.draws}–${tot.losses}`}</span>
    case 'score': return tot.played ? `${tot.goalsFor}–${tot.goalsAgainst}` : ''
    case 'savePct': return formatSavePct(tot.savePct)
    case 'plusMinus': return tot.sums.plusMinus?.n ? formatPlusMinus(tot.sums.plusMinus.sum) : ''
  }
  const s = tot.sums[col.id]
  return s?.n ? s.sum : ''
}

export function averageCell(col: Column, tot: Totals, t: TFunction): ReactNode {
  switch (col.id) {
    case 'date': return t('table.average')
    case 'opponent': return t('table.perMatch')
    case 'score': return tot.played ? `${fmt(tot.goalsFor / tot.played, 1)}–${fmt(tot.goalsAgainst / tot.played, 1)}` : ''
    case 'savePct': return formatSavePct(tot.savePct)
    case 'plusMinus': {
      const s = tot.sums.plusMinus
      if (!s?.n) return ''
      const v = Math.round((s.sum / s.n) * 10) / 10
      return v > 0 ? `+${v.toFixed(1)}` : v < 0 ? `−${(-v).toFixed(1)}` : '0.0'
    }
  }
  const s = tot.sums[col.id]
  return s?.n ? fmt(s.sum / s.n, col.id === 'minutes' ? 1 : 2) : ''
}

