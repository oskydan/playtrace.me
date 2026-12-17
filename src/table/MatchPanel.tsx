import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Match, Player } from '../data/types'
import { ageLabel } from './labels'
import { formatLongDate } from '../lib/format'
import { result, seasonOf } from '../lib/stats'
import { Icon } from '../components/Icon'
import { ResultChip } from '../components/ResultChip'
import { TeamLabel } from '../components/TeamLabel'
import { columnsFor } from './columns'
import { renderCell } from './cells'

interface Props {
  match: Match
  player: Player
  onClose: () => void
  onPrev?: () => void
  onNext?: () => void
  onUpdate: (before: Match, after: Match) => void
  onDelete: (m: Match) => void
}

/** Everything about one match, beside the table. Notes can be written here. */
export function MatchPanel({ match, player, onClose, onPrev, onNext, onUpdate, onDelete }: Props) {
  const { t } = useTranslation()
  const ref = useRef<HTMLElement>(null)
  const stats = columnsFor(player).filter((c) => c.group !== 'shared')
  const r = result(match)

  useEffect(() => {
    ref.current?.focus({ preventScroll: true })
  }, [])

  const facts: [string, React.ReactNode][] = [
    [t('columnTitles.homeAway'), match.homeAway && t(`homeAway.${match.homeAway}`)],
    [t('columnTitles.competition'), match.competition && t(`competition.${match.competition}`)],
    [t('columnTitles.team'), match.teamId && <TeamLabel player={player} teamId={match.teamId} />],
    [t('columnTitles.age'), match.ageGroup && ageLabel(match.ageGroup, t)],
    [t('columnTitles.position'), match.position && t(`positionLabel.${match.position}`)],
    [t('panel.jersey'), match.jerseyNumber !== undefined && `#${match.jerseyNumber}`],
    [t('columnTitles.season'), match.date && seasonOf(match.date)],
  ]

  return (
    <aside
      ref={ref}
      tabIndex={-1}
      className="match-panel"
      aria-label={t('panel.title', { opponent: match.opponent })}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !(e.target instanceof HTMLTextAreaElement)) onClose()
      }}
    >
      <div className="mp-bar">
        <button className="icon-btn" onClick={onPrev} disabled={!onPrev} aria-label={t('panel.prev')} title={t('panel.prev')}>
          <Icon name="arrowUp" size={16} />
        </button>
        <button className="icon-btn" onClick={onNext} disabled={!onNext} aria-label={t('panel.next')} title={t('panel.next')}>
          <Icon name="arrowDown" size={16} />
        </button>
        <span className="hint mp-date">{match.date && formatLongDate(match.date)}</span>
        <button className="icon-btn" onClick={onClose} aria-label={t('panel.close')} title={t('panel.close')}>
          <Icon name="x" size={18} />
        </button>
      </div>

      <div className="mp-head">
        <h2>{match.opponent}</h2>
        <div className="mp-score">
          <span className="num">{match.scoreFor === undefined ? '–' : `${match.scoreFor}–${match.scoreAgainst}`}</span>
          {r && <ResultChip result={r} long />}
        </div>
      </div>

      <dl className="mp-facts">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value || <span className="hint">{t('panel.notSet')}</span>}</dd>
          </div>
        ))}
      </dl>

      <dl className="mp-stats">
        {stats.map((c) => {
          const v = renderCell(c, match, player, t)
          return (
            <div key={c.id}>
              <dt title={t(`columnTitles.${c.id}`)}>{t(`columns.${c.id}`)}</dt>
              <dd className="stat-val">{v === undefined || v === '' ? '–' : v}</dd>
            </div>
          )
        })}
      </dl>

      <Notes key={match.id} match={match} onSave={(notes) => onUpdate(match, { ...match, notes: notes || undefined })} />

      <p className="hint">{t('panel.editHint')}</p>

      <div className="mp-footer">
        <button className="btn btn-danger-outline" onClick={() => onDelete(match)}>
          <Icon name="trash" size={16} />
          {t('panel.delete')}
        </button>
      </div>
    </aside>
  )
}

function Notes({ match, onSave }: { match: Match; onSave: (notes: string) => void }) {
  const { t } = useTranslation()
  const [text, setText] = useState(match.notes ?? '')
  return (
    <label className="mp-notes">
      <span>{t('columnTitles.notes')}</span>
      <textarea
        value={text}
        rows={4}
        placeholder={t('panel.notesPlaceholder')}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          if (text.trim() !== (match.notes ?? '')) onSave(text.trim())
        }}
      />
    </label>
  )
}
