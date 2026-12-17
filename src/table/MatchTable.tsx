import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import type { Match, Player } from '../data/types'
import { formatShortDate } from '../lib/format'
import { formatPlusMinus, formatSavePct, points, result, savePct, saves } from '../lib/stats'
import { Icon } from '../components/Icon'
import { ResultChip } from '../components/ResultChip'
import { TeamLabel } from '../components/TeamLabel'
import { columnById, columnsFor, type Column } from './columns'
import { FilterPopover, type FilterOption } from './FilterPopover'
import { describeFilter, optionLabel } from './labels'
import { computeTotals, isFilterActive, type Filters, type FilterValue, type SortKey, type Totals } from './model'

interface Props {
  player: Player
  /** All matches for the player, before filters. Used for the filter lists. */
  allRows: Match[]
  /** Matches after filters and sorting. */
  rows: Match[]
  filters: Filters
  onFiltersChange: (f: Filters) => void
  sort: SortKey[]
  onSortChange: (s: SortKey[]) => void
}

function renderCell(col: Column, m: Match, player: Player, t: TFunction): ReactNode {
  switch (col.id) {
    case 'date': return formatShortDate(m.date)
    case 'opponent': return m.opponent
    case 'homeAway': return m.homeAway && t(`homeAway.${m.homeAway}`)
    case 'competition': return m.competition && t(`competition.${m.competition}`)
    case 'team': return <TeamLabel player={player} teamId={m.teamId} />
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

function totalCell(col: Column, tot: Totals, t: TFunction): ReactNode {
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

function averageCell(col: Column, tot: Totals, t: TFunction): ReactNode {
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

export function MatchTable({ player, allRows, rows, filters, onFiltersChange, sort, onSortChange }: Props) {
  const { t } = useTranslation()
  const columns = useMemo(() => columnsFor(player).filter((c) => !c.hidden), [player])
  const totals = useMemo(() => computeTotals(rows, columns, player), [rows, columns, player])
  const [openFilter, setOpenFilter] = useState<{ id: string; anchor: HTMLElement } | null>(null)
  const closeFilter = useCallback(() => setOpenFilter(null), [])

  // Left offsets for the frozen columns (date, opponent).
  const frozenLeft = useMemo(() => {
    const out: Record<string, number> = {}
    let left = 0
    for (const c of columns) if (c.frozen) { out[c.id] = left; left += c.width }
    return out
  }, [columns])
  const lastFrozen = columns.filter((c) => c.frozen).at(-1)?.id

  const label = (c: Column) => t(`columns.${c.id}`)
  const longLabel = (c: Column) => t(`columnTitles.${c.id}`, { defaultValue: label(c) })

  const onSortClick = (col: Column, e: React.MouseEvent) => {
    const current = sort.find((s) => s.columnId === col.id)
    const first: SortKey['dir'] = col.descFirst ? 'desc' : 'asc'
    let next: SortKey | undefined
    if (!current) next = { columnId: col.id, dir: first }
    else if (current.dir === first) next = { columnId: col.id, dir: first === 'asc' ? 'desc' : 'asc' }
    // Third click removes the sort on this column.
    const others = sort.filter((s) => s.columnId !== col.id)
    if (e.shiftKey) onSortChange(next ? [...others, next] : others)
    else onSortChange(next ? [next] : [])
  }

  const options = (col: Column): FilterOption[] => {
    const counts = new Map<string, number>()
    for (const m of allRows) {
      const v = col.value(m, player)
      if (v === undefined || v === '') continue
      counts.set(String(v), (counts.get(String(v)) ?? 0) + 1)
    }
    const list = [...counts].map(([value, count]) => ({ value, count, label: optionLabel(col, value, player, t) }))
    return col.id === 'season' ? list.sort((a, b) => b.value.localeCompare(a.value)) : list.sort((a, b) => a.label.localeCompare(b.label))
  }

  const setFilter = (id: string, f: FilterValue | undefined) => {
    const next = { ...filters }
    if (f && isFilterActive(f)) next[id] = f
    else delete next[id]
    onFiltersChange(next)
  }

  const active = Object.entries(filters).filter(([, f]) => isFilterActive(f))

  const cellProps = (c: Column, extra = '') => ({
    className: [c.align === 'right' ? 'num' : '', c.frozen ? 'frozen' : '', c.id === lastFrozen ? 'frozen-edge' : '', `col-${c.id}`, extra].filter(Boolean).join(' '),
    style: c.frozen ? { left: frozenLeft[c.id], width: c.width, minWidth: c.width, maxWidth: c.width } : { minWidth: c.width },
  })

  return (
    <div className="match-table">
      {active.length > 0 && (
        <div className="filter-bar">
          <span className="hint">{t('table.filteredBy')}</span>
          {active.map(([id, f]) => {
            const col = columnById(id)!
            return (
              <span key={id} className="fchip">
                {label(col)}: {describeFilter(col, f, player, t)}
                <button aria-label={t('table.removeFilter', { column: longLabel(col) })} onClick={() => setFilter(id, undefined)}>
                  <Icon name="x" size={12} />
                </button>
              </span>
            )
          })}
          <button className="link-btn" onClick={() => onFiltersChange({})}>{t('table.clearAll')}</button>
          <span className="hint filter-count">{t('table.shown', { shown: rows.length, total: allRows.length })}</span>
        </div>
      )}

      <div className="table-scroll" tabIndex={0} aria-label={t('nav.matches')}>
        <table className="data-table grid">
          <thead>
            <tr>
              {columns.map((c) => {
                const s = sort.find((x) => x.columnId === c.id)
                const filtered = isFilterActive(filters[c.id])
                return (
                  <th
                    key={c.id}
                    scope="col"
                    aria-sort={s ? (s.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                    {...cellProps(c)}
                  >
                    <div className={`th-inner ${c.align === 'right' ? 'th-right' : ''}`}>
                      <button className="th-sort" title={longLabel(c)} onClick={(e) => onSortClick(c, e)}>
                        {label(c)}
                        {s && <Icon name={s.dir === 'asc' ? 'arrowUp' : 'arrowDown'} size={12} />}
                      </button>
                      {c.filterable && (
                        <button
                          className={`th-filter ${filtered ? 'on' : ''}`}
                          aria-label={t('table.filterColumn', { column: longLabel(c) })}
                          aria-expanded={openFilter?.id === c.id}
                          onClick={(e) => {
                            const anchor = e.currentTarget
                            setOpenFilter((o) => (o?.id === c.id ? null : { id: c.id, anchor }))
                          }}
                        >
                          <Icon name="filter" size={12} />
                        </button>
                      )}
                    </div>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.id}>
                {columns.map((c) =>
                  c.id === 'opponent' ? (
                    <th key={c.id} scope="row" {...cellProps(c)}>{renderCell(c, m, player, t)}</th>
                  ) : (
                    <td key={c.id} {...cellProps(c, c.id === 'points' || c.id === 'savePct' ? 'strong' : '')}>
                      {renderCell(c, m, player, t)}
                    </td>
                  ),
                )}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td className="no-results" colSpan={columns.length}>
                  {t('table.noResults')}{' '}
                  <button className="link-btn" onClick={() => onFiltersChange({})}>{t('table.clearAll')}</button>
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr className="tot">
              {columns.map((c) => <td key={c.id} {...cellProps(c)}>{totalCell(c, totals, t)}</td>)}
            </tr>
            <tr className="avg">
              {columns.map((c) => <td key={c.id} {...cellProps(c)}>{averageCell(c, totals, t)}</td>)}
            </tr>
          </tfoot>
        </table>
      </div>

      {openFilter && (
        <FilterPopover
          column={columnById(openFilter.id)!}
          columnLabel={longLabel(columnById(openFilter.id)!)}
          anchor={openFilter.anchor}
          value={filters[openFilter.id]}
          options={columnById(openFilter.id)!.type === 'set' ? options(columnById(openFilter.id)!) : []}
          onChange={(f) => setFilter(openFilter.id, f)}
          onClose={closeFilter}
        />
      )}
    </div>
  )
}

