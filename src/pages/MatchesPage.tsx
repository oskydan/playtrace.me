import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useCurrentPlayer, useMatches } from '../data/store'
import type { Match } from '../data/types'
import { formatSavePct, points, result, savePct, saves, seasonOf } from '../lib/stats'
import { formatShortDate } from '../lib/format'
import { ResultChip } from '../components/ResultChip'
import { EmptyState, ErrorState, LoadingRows } from '../components/States'
import { Icon } from '../components/Icon'
import { TeamLabel } from '../components/TeamLabel'
import { MatchTable } from '../table/MatchTable'
import { FilterPopover } from '../table/FilterPopover'
import { columnById } from '../table/columns'
import { applyFilters, sortRows, type Filters, type SortKey } from '../table/model'

const score = (m: Match) => (m.scoreFor === undefined ? '' : `${m.scoreFor}–${m.scoreAgainst}`)
const EMPTY: Match[] = []

export function MatchesPage() {
  const { t } = useTranslation()
  const { player } = useCurrentPlayer()
  const [state, retry] = useMatches(player.id)
  const all = state.status === 'ready' ? state.data : EMPTY
  const goalie = player.position === 'goalie'

  // Filters start on the latest season. `null` means "not changed yet".
  const [filterState, setFilterState] = useState<{ playerId: string; filters: Filters } | null>(null)
  // By default the table shows the current season (1 August to 31 July).
  const [currentSeason] = useState(() => seasonOf(new Date().toISOString().slice(0, 10)))
  const defaultFilters = useMemo<Filters>(() => ({ season: { kind: 'set', values: [currentSeason] } }), [currentSeason])
  const filters: Filters = filterState && filterState.playerId === player.id ? filterState.filters : defaultFilters
  const setFilters = (f: Filters) => setFilterState({ playerId: player.id, filters: f })
  const [sort, setSort] = useState<SortKey[]>([{ columnId: 'date', dir: 'desc' }])
  const [pasteOpen, setPasteOpen] = useState(false)

  const rows = useMemo(() => sortRows(applyFilters(all, filters, player), sort, player), [all, filters, sort, player])
  const seasonFilter = filters.season?.kind === 'set' ? filters.season.values : []
  const oneSeason = seasonFilter.length === 1 ? seasonFilter[0] : undefined
  const [seasonAnchor, setSeasonAnchor] = useState<HTMLElement | null>(null)
  const closeSeasons = useCallback(() => setSeasonAnchor(null), [])
  // Every season with matches, plus the current one even before its first match.
  const seasonOptions = useMemo(() => {
    const counts = new Map<string, number>([[currentSeason, 0]])
    for (const m of all) counts.set(seasonOf(m.date), (counts.get(seasonOf(m.date)) ?? 0) + 1)
    return [...counts].sort((a, b) => b[0].localeCompare(a[0])).map(([value, count]) => ({ value, label: value, count }))
  }, [all, currentSeason])
  const seasonButton =
    seasonFilter.length === 0 || seasonFilter.length === seasonOptions.length
      ? t('table.allSeasons')
      : seasonFilter.length === 1
        ? t('table.seasonOne', { season: seasonFilter[0] })
        : seasonFilter.length === 2
          ? [...seasonFilter].sort().reverse().join(', ')
          : t('table.seasonsMany', { count: seasonFilter.length })

  return (
    <div className="page">
      <div className="page-head">
        <h1>
          {oneSeason
            ? t('matches.title', { season: oneSeason })
            : seasonFilter.length > 1 && seasonFilter.length < seasonOptions.length
              ? t('matches.titleSeasons', { count: seasonFilter.length })
              : t('matches.titleAll')}
        </h1>
        {all.length > 0 && (
          <div className="toolbar desktop-only">
            <button
              className="btn season-btn"
              aria-expanded={!!seasonAnchor}
              aria-haspopup="dialog"
              onClick={(e) => { const a = e.currentTarget; setSeasonAnchor((x) => (x ? null : a)) }}
            >
              {seasonButton}
              <Icon name="chevron" size={16} />
            </button>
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

      {seasonAnchor && (
        <FilterPopover
          column={columnById('season')!}
          columnLabel={t('table.seasons')}
          anchor={seasonAnchor}
          value={filters.season}
          options={seasonOptions}
          onChange={(f) => {
            const next = { ...filters }
            if (f) next.season = f
            else delete next.season
            setFilters(next)
          }}
          onClose={closeSeasons}
        />
      )}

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
