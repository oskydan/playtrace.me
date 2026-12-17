import { useEffect, useMemo, useRef, useState } from 'react'
import { Select } from '../components/Select'
import { useTranslation } from 'react-i18next'
import { ageGroupFor, type Match, type Player } from '../data/types'
import { newId } from '../data/store'
import { columnsFor } from './columns'
import { EDITABLE, parseCell, parseTSV } from './parse'

interface Props {
  player: Player
  existing: Match[]
  initialText: string
  onAdd: (matches: Match[]) => void
  onClose: () => void
}

/** Other names people use for columns in their own spreadsheets. */
const ALIASES: Record<string, string[]> = {
  date: ['date', 'day', 'datums'],
  opponent: ['opponent', 'vs', 'against', 'team against', 'pretinieks'],
  homeAway: ['h/a', 'home/away', 'home or away', 'venue'],
  competition: ['competition', 'comp', 'type', 'league'],
  team: ['team', 'our team', 'komanda'],
  age: ['age', 'age group', 'agegroup', 'vecums'],
  position: ['position', 'pos'],
  score: ['score', 'result', 'final'],
  goals: ['g', 'goals', 'goal'],
  assists: ['a', 'assists', 'assist'],
  shots: ['shots', 'sog', 'shots on goal'],
  plusMinus: ['+/-', '+/−', 'plus/minus', 'plus minus', 'pm'],
  pim: ['pim', 'penalty minutes', 'penalties', 'pen min'],
  shotsAgainst: ['sa', 'shots against'],
  goalsAgainst: ['ga', 'goals against'],
  minutes: ['min', 'minutes', 'toi', 'time on ice'],
  notes: ['notes', 'note', 'comment', 'comments'],
}

function guessColumn(header: string, allowed: string[]): string | undefined {
  const h = header.trim().toLowerCase()
  return allowed.find((id) => ALIASES[id]?.includes(h))
}

type CellCheck = { text: string; error?: string }
type RowCheck = { cells: CellCheck[]; match?: Match; problem?: string; duplicate?: boolean }

/** A preview of pasted spreadsheet rows. Nothing is saved until "Add matches" is pressed. */
export function PasteDialog({ player, existing, initialText, onAdd, onClose }: Props) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDialogElement>(null)
  const [text, setText] = useState(initialText)

  const allowed = useMemo(() => columnsFor(player).filter((c) => EDITABLE.has(c.id)).map((c) => c.id), [player])
  const grid = useMemo(() => parseTSV(text), [text])
  const width = Math.max(0, ...grid.map((r) => r.length))

  // Is the first row a header (column names)?
  const headerGuesses = useMemo(() => (grid[0] ?? []).map((h) => guessColumn(h, allowed)), [grid, allowed])
  const hasHeader = headerGuesses.filter(Boolean).length >= 2

  const defaultMapping = useMemo(() => {
    if (hasHeader) return Array.from({ length: width }, (_, i) => headerGuesses[i] ?? '')
    // No header: assume the same column order as the table.
    return Array.from({ length: width }, (_, i) => allowed[i] ?? '')
  }, [hasHeader, headerGuesses, width, allowed])
  const [mappingOverride, setMappingOverride] = useState<Record<number, string>>({})
  const mapping = defaultMapping.map((m, i) => mappingOverride[i] ?? m)

  const dataRows = hasHeader ? grid.slice(1) : grid
  const existingKeys = useMemo(() => new Set(existing.map((m) => `${m.date}|${m.opponent.toLowerCase()}`)), [existing])

  const checks: RowCheck[] = useMemo(
    () =>
      dataRows.map((row) => {
        let match: Match = {
          id: newId(), playerId: player.id, date: '', opponent: '',
          teamId: player.teams.find((tm) => tm.kind === 'main')?.id, position: player.position, jerseyNumber: player.jerseyNumber,
        }
        const cells: CellCheck[] = []
        let bad = false
        for (let i = 0; i < width; i++) {
          const raw = row[i] ?? ''
          const col = mapping[i]
          if (!col || !raw.trim()) {
            cells.push({ text: raw })
            continue
          }
          const res = parseCell(col, raw, player)
          if (res.ok) {
            match = { ...match, ...res.patch }
            cells.push({ text: raw })
          } else {
            bad = true
            cells.push({ text: raw, error: t(`edit.errors.${res.error}`) })
          }
        }
        // Without an Age column, work it out from the date and the player's birth year.
        if (match.date && !mapping.includes('age')) match = { ...match, ageGroup: ageGroupFor(player.birthYear, match.date) }
        const missing = (['date', 'opponent'] as const).filter((k) => !match[k])
        if (missing.length) return { cells, problem: t('paste.missing', { fields: missing.map((k) => t(`columnTitles.${k}`).toLowerCase()).join(', ') }) }
        if (bad) return { cells, problem: t('paste.problem') }
        if (existingKeys.has(`${match.date}|${match.opponent.toLowerCase()}`)) return { cells, duplicate: true }
        return { cells, match }
      }),
    [dataRows, width, mapping, player, t, existingKeys],
  )
  const ready = checks.filter((c) => c.match).map((c) => c.match!)
  const skipped = checks.length - ready.length

  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
  }, [])

  return (
    <dialog ref={ref} className="paste-dialog" onClose={onClose} aria-labelledby="paste-title">
      <div className="pd-head">
        <h2 id="paste-title">{t('paste.title')}</h2>
        <p className="hint">{t('paste.intro')}</p>
      </div>

      {grid.length === 0 ? (
        <textarea
          className="pd-input"
          autoFocus
          placeholder={t('paste.placeholder')}
          aria-label={t('paste.placeholder')}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      ) : (
        <>
          {hasHeader && <p className="hint">{t('paste.headerDetected')}</p>}
          <div className="pd-scroll">
            <table className="data-table pd-table">
              <thead>
                <tr>
                  <th scope="col">{t('paste.status')}</th>
                  {mapping.map((m, i) => (
                    <th scope="col" key={i}>
                      <Select
                        className="small"
                        label={t('paste.columnFor', { n: i + 1 })}
                        value={m}
                        options={[{ value: '', label: t('paste.skip') }, ...allowed.map((id) => ({ value: id, label: t(`columnTitles.${id}`) }))]}
                        onChange={(v) => setMappingOverride({ ...mappingOverride, [i]: v })}
                        width={200}
                      />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {checks.map((c, r) => (
                  <tr key={r} className={c.match ? '' : 'pd-skip'}>
                    <td>
                      {c.match ? <span className="chip chip-win">{t('paste.ready')}</span>
                        : c.duplicate ? <span className="chip chip-draw">{t('paste.duplicate')}</span>
                        : <span className="chip chip-loss" title={c.problem}>{c.problem}</span>}
                    </td>
                    {c.cells.map((cell, i) => (
                      <td key={i} className={[cell.error ? 'pd-error' : '', mapping[i] ? '' : 'pd-unmapped'].join(' ')} title={cell.error}>
                        {cell.text}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="pd-summary">
            {t('paste.summary', { count: ready.length })} {skipped > 0 && t('paste.skipped', { count: skipped })}
          </p>
        </>
      )}

      <div className="pd-actions">
        {grid.length > 0 && <button className="link-btn" onClick={() => { setText(''); setMappingOverride({}) }}>{t('paste.clear')}</button>}
        <span style={{ flex: 1 }} />
        <button className="btn" onClick={() => ref.current?.close()}>{t('paste.cancel')}</button>
        <button
          className="btn btn-accent"
          disabled={ready.length === 0}
          onClick={() => {
            onAdd(ready)
            ref.current?.close()
          }}
        >
          {t('paste.add', { count: ready.length })}
        </button>
      </div>
    </dialog>
  )
}
