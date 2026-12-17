import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useCurrentPlayer, useMatches } from '../data/store'
import type { Match } from '../data/types'
import { formatPlusMinus, formatSavePct, points, result, savePct, saves, seasonOf } from '../lib/stats'
import { formatShortDate } from '../lib/format'
import { ResultChip } from '../components/ResultChip'
import { EmptyState, ErrorState, LoadingRows } from '../components/States'
import { Icon } from '../components/Icon'
import { TeamLabel } from '../components/TeamLabel'

const score = (m: Match) => (m.scoreFor === undefined ? '' : `${m.scoreFor}–${m.scoreAgainst}`)

export function MatchesPage() {
  const { t } = useTranslation()
  const { player } = useCurrentPlayer()
  const [state, retry] = useMatches(player.id)
  const goalie = player.position === 'goalie'
  const matches = state.status === 'ready' ? [...state.data].sort((a, b) => b.date.localeCompare(a.date)) : []
  const season = matches[0] ? seasonOf(matches[0].date) : undefined

  return (
    <div className="page">
      <div className="page-head">
        <h1>{season ? t('matches.title', { season }) : t('matches.titleAll')}</h1>
        <Link to="/add" className="btn btn-accent desktop-only">
          <Icon name="plus" size={16} />
          {t('matches.add')}
        </Link>
      </div>

      {state.status === 'loading' && <LoadingRows />}
      {state.status === 'error' && <ErrorState onRetry={retry} />}
      {state.status === 'ready' && matches.length === 0 && (
        <EmptyState action={<Link to="/add" className="btn btn-accent">{t('matches.add')}</Link>}>
          {t('matches.empty')}
        </EmptyState>
      )}

      {matches.length > 0 && (
        <>
          <p className="hint">{t('matches.previewNote')}</p>

          {/* Desktop and tablet: the table. Replaced by the full spreadsheet-style table in step 4. */}
          <div className="table-wrap desktop-only">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">{t('columns.date')}</th>
                  <th scope="col">{t('columns.opponent')}</th>
                  <th scope="col">{t('columns.homeAway')}</th>
                  <th scope="col">{t('columns.competition')}</th>
                  <th scope="col">{t('columns.team')}</th>
                  <th scope="col">{t('columns.result')}</th>
                  <th scope="col" className="num">{t('columns.score')}</th>
                  {goalie ? (
                    <>
                      <th scope="col" className="num" title={t('columnTitles.shotsAgainst')}>{t('columns.shotsAgainst')}</th>
                      <th scope="col" className="num">{t('columns.saves')}</th>
                      <th scope="col" className="num" title={t('columnTitles.savePct')}>{t('columns.savePct')}</th>
                      <th scope="col" className="num" title={t('columnTitles.goalsAgainst')}>{t('columns.goalsAgainst')}</th>
                      <th scope="col" className="num" title={t('columnTitles.minutes')}>{t('columns.minutes')}</th>
                    </>
                  ) : (
                    <>
                      <th scope="col" className="num" title={t('columnTitles.goals')}>{t('columns.goals')}</th>
                      <th scope="col" className="num" title={t('columnTitles.assists')}>{t('columns.assists')}</th>
                      <th scope="col" className="num" title={t('columnTitles.points')}>{t('columns.points')}</th>
                      <th scope="col" className="num">{t('columns.shots')}</th>
                      <th scope="col" className="num" title={t('columnTitles.plusMinus')}>{t('columns.plusMinus')}</th>
                      <th scope="col" className="num" title={t('columnTitles.pim')}>{t('columns.pim')}</th>
                    </>
                  )}
                  <th scope="col">{t('columns.notes')}</th>
                </tr>
              </thead>
              <tbody>
                {matches.map((m) => (
                  <tr key={m.id}>
                    <td>{formatShortDate(m.date)}</td>
                    <th scope="row">{m.opponent}</th>
                    <td>{m.homeAway && t(`homeAway.${m.homeAway}`)}</td>
                    <td>{m.competition && t(`competition.${m.competition}`)}</td>
                    <td><TeamLabel player={player} teamId={m.teamId} /></td>
                    <td><ResultChip result={result(m)} /></td>
                    <td className="num">{score(m)}</td>
                    {goalie ? (
                      <>
                        <td className="num">{m.shotsAgainst}</td>
                        <td className="num">{saves(m)}</td>
                        <td className="num strong">{formatSavePct(savePct(m))}</td>
                        <td className="num">{m.goalsAgainst}</td>
                        <td className="num">{m.minutes}</td>
                      </>
                    ) : (
                      <>
                        <td className="num">{m.goals}</td>
                        <td className="num">{m.assists}</td>
                        <td className="num strong">{points(m)}</td>
                        <td className="num">{m.shots}</td>
                        <td className="num">{formatPlusMinus(m.plusMinus)}</td>
                        <td className="num">{m.penaltyMinutes}</td>
                      </>
                    )}
                    <td className="notes">{m.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Phone: compact rows, never a squeezed table. */}
          <ul className="match-list phone-only">
            {matches.map((m) => (
              <li key={m.id}>
                <button className="match-row">
                  <span className="mr-date">{formatShortDate(m.date)}</span>
                  <span className="mr-main">
                    <span className="mr-opp">{m.opponent}</span>
                    <TeamLabel player={player} teamId={m.teamId} hideMain />
                    <span className="mr-stats">
                      {goalie
                        ? t('matches.goalieLine', { saves: saves(m) ?? 0, pct: formatSavePct(savePct(m)) })
                        : t('matches.skaterLine', { goals: m.goals ?? 0, assists: m.assists ?? 0, points: points(m) ?? 0 })}
                    </span>
                  </span>
                  <span className="mr-score">
                    <span className="num">{score(m)}</span>
                    <ResultChip result={result(m)} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
