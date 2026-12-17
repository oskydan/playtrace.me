import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useCurrentPlayer, useMatches } from '../data/store'
import type { Match } from '../data/types'
import { formatSavePct, points, result, savePct, saves } from '../lib/stats'
import { formatShortDate } from '../lib/format'
import { ResultChip } from '../components/ResultChip'
import { EmptyState, ErrorState, LoadingRows } from '../components/States'
import { Icon } from '../components/Icon'
import { TeamLabel } from '../components/TeamLabel'
import { MatchTable } from '../table/MatchTable'
import { applyFilters, seasonsIn, sortRows, type Filters, type SortKey } from '../table/model'

const score = (m: Match) => (m.scoreFor === undefined ? '' : `${m.scoreFor}–${m.scoreAgainst}`)
const EMPTY: Match[] = []

export function MatchesPage() {
  const { t } = useTranslation()
  const { player } = useCurrentPlayer()
  const [state, retry] = useMatches(player.id)
  const all = state.status === 'ready' ? state.data : EMPTY
  const goalie = player.position === 'goalie'
  const seasons = useMemo(() => seasonsIn(all, player), [all, player])

  // Filters start on the latest season. `null` means "not changed yet".
  const [filterState, setFilterState] = useState<{ playerId: string; filters: Filters } | null>(null)
  const defaultFilters = useMemo<Filters>(() => (seasons[0] ? { season: { kind: 'set', values: [seasons[0]] } } : ({} as Filters)), [seasons])
  const filters: Filters = filterState && filterState.playerId === player.id ? filterState.filters : defaultFilters
  const setFilters = (f: Filters) => setFilterState({ playerId: player.id, filters: f })
  const [sort, setSort] = useState<SortKey[]>([{ columnId: 'date', dir: 'desc' }])
  const [pasteOpen, setPasteOpen] = useState(false)

  const rows = useMemo(() => sortRows(applyFilters(all, filters, player), sort, player), [all, filters, sort, player])
  const seasonFilter = filters.season?.kind === 'set' ? filters.season.values : []
  const oneSeason = seasonFilter.length === 1 ? seasonFilter[0] : undefined

  const onSeason = (value: string) => {
    const next = { ...filters }
    if (value) next.season = { kind: 'set', values: [value] }
    else delete next.season
    setFilters(next)
  }

  return (
    <div className="page">
      <div className="page-head">
        <h1>{oneSeason ? t('matches.title', { season: oneSeason }) : t('matches.titleAll')}</h1>
        {all.length > 0 && (
          <div className="toolbar desktop-only">
            <label className="select-wrap">
              <span className="visually-hidden">{t('table.season')}</span>
              <select value={oneSeason ?? ''} onChange={(e) => onSeason(e.target.value)}>
                <option value="">{t('table.allSeasons')}</option>
                {seasons.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <Icon name="chevron" size={16} />
            </label>
            <button className="btn" onClick={() => setPasteOpen(true)}>
              <Icon name="paste" size={16} />
              {t('paste.button')}
            </button>
            <Link to="/add" className="btn btn-accent">
              <Icon name="plus" size={16} />
              {t('matches.add')}
            </Link>
          </div>
        )}
      </div>

      {state.status === 'loading' && <LoadingRows />}
      {state.status === 'error' && <ErrorState onRetry={retry} />}
      {state.status === 'ready' && all.length === 0 && (
        <EmptyState action={<Link to="/add" className="btn btn-accent">{t('matches.add')}</Link>}>
          {t('matches.empty')}
        </EmptyState>
      )}

      {all.length > 0 && (
        <>
          <div className="desktop-only">
            <MatchTable
              player={player}
              allRows={all}
              rows={rows}
              filters={filters}
              onFiltersChange={setFilters}
              sort={sort}
              onSortChange={setSort}
              pasteOpen={pasteOpen}
              onPasteOpenChange={setPasteOpen}
              defaultFilters={defaultFilters}
            />
          </div>

          {/* Phone: compact rows, never a squeezed table. Redesigned in step 7. */}
          <ul className="match-list phone-only">
            {rows.map((m) => (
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
