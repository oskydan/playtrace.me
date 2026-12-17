/**
 * Turns what a parent types or pastes into match values.
 * Accepts the many ways people write dates, scores and names, and explains what went wrong when it can't.
 */
import { AGE_GROUPS, type AgeGroup, type Competition, type DecidedIn, type HomeAway, type Match, type Player, type Position } from '../data/types'

export type ParseResult = { ok: true; patch: Partial<Match> } | { ok: false; error: string }

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const pad = (n: number) => String(n).padStart(2, '0')

function validDate(y: number, m: number, d: number): string | undefined {
  if (y < 100) y += 2000
  const dt = new Date(Date.UTC(y, m - 1, d))
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return undefined
  return `${y}-${pad(m)}-${pad(d)}`
}

/**
 * Reads a date. Day comes before month, as in Europe: "12.12.2026", "12/12/26", "12 Dec", "Dec 12 2026", "2026-12-12".
 * Without a year, the current year is used.
 */
export function parseDate(input: string, today = new Date()): string | undefined {
  const s = input.trim().toLowerCase().replace(/,/g, ' ').replace(/\s+/g, ' ')
  if (!s) return undefined
  const year = today.getFullYear()
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[t ].*)?$/)
  if (m) return validDate(+m[1], +m[2], +m[3])
  m = s.match(/^(\d{1,2})[./-](\d{1,2})(?:[./-](\d{2}|\d{4}))?\.?$/)
  if (m) return validDate(m[3] ? +m[3] : year, +m[2], +m[1])
  m = s.match(/^(\d{1,2})\.? ([a-z]+)\.?(?: (\d{4}))?$/)
  if (m) {
    const mi = MONTHS.indexOf(m[2].slice(0, 3))
    return mi < 0 ? undefined : validDate(m[3] ? +m[3] : year, mi + 1, +m[1])
  }
  m = s.match(/^([a-z]+)\.? (\d{1,2})(?: (\d{4}))?$/)
  if (m) {
    const mi = MONTHS.indexOf(m[1].slice(0, 3))
    return mi < 0 ? undefined : validDate(m[3] ? +m[3] : year, mi + 1, +m[2])
  }
  return undefined
}

/** Reads "5-3", "5–3", "5:3", "4-3 OT", "3:4 SO" or "4-3 pen". Our team's goals come first. */
export function parseScore(input: string): { scoreFor: number; scoreAgainst: number; decidedIn?: DecidedIn } | undefined {
  const s = input.trim().toLowerCase()
  const m = s.match(/^(\d{1,2})\s*[-–—:]\s*(\d{1,2})\s*(\(?\s*(ot|overtime|so|shootout|pen|ps|penalties)\s*\)?)?$/)
  if (!m) return undefined
  const word = m[4]
  const decidedIn: DecidedIn | undefined = !word ? undefined : word === 'ot' || word === 'overtime' ? 'overtime' : 'shootout'
  return { scoreFor: +m[1], scoreAgainst: +m[2], decidedIn }
}

export function parseInteger(input: string): number | undefined | 'invalid' {
  const s = input.trim().replace('−', '-').replace(/^\+/, '')
  if (s === '') return undefined
  return /^-?\d{1,4}$/.test(s) ? Number(s) : 'invalid'
}

/** Finds a choice by its key or label, ignoring case. A unique start is enough ("h" → home, "tour" → tournament). */
export function pickChoice<T extends string>(input: string, choices: Record<T, string[]>): T | undefined {
  const s = input.trim().toLowerCase()
  if (!s) return undefined
  const entries = Object.entries(choices) as [T, string[]][]
  const exact = entries.find(([, names]) => names.some((n) => n.toLowerCase() === s))
  if (exact) return exact[0]
  const starts = entries.filter(([, names]) => names.some((n) => n.toLowerCase().startsWith(s)))
  return starts.length === 1 ? starts[0][0] : undefined
}

const homeAwayChoices: Record<HomeAway, string[]> = { home: ['home', 'h'], away: ['away', 'a'] }
const competitionChoices: Record<Competition, string[]> = {
  league: ['league'], cup: ['cup'], tournament: ['tournament'], friendly: ['friendly', 'exhibition'],
}
/** Reads "U12", "u 12", "12" or "Senior" / "Adult". */
export function parseAgeGroup(s: string): AgeGroup | undefined {
  const x = s.trim().toLowerCase().replace(/\s+/g, '')
  if (x === 'senior' || x === 'adult' || x === 'adults' || x === 'men' || x === 'women') return 'senior'
  const m = /^u?(\d{1,2})$/.exec(x)
  const v = m && `U${Number(m[1])}`
  return v && (AGE_GROUPS as readonly string[]).includes(v) ? (v as AgeGroup) : undefined
}

const positionChoices: Record<Position, string[]> = {
  forward: ['forward', 'f', 'fw'],
  center: ['center', 'centre', 'c'],
  leftWing: ['left wing', 'lw', 'left forward', 'lf'],
  rightWing: ['right wing', 'rw', 'right forward', 'rf'],
  leftDefence: ['left defence', 'left defense', 'ld'],
  rightDefence: ['right defence', 'right defense', 'rd'],
  goalie: ['goalie', 'g', 'goalkeeper', 'goaltender'],
}

/** Columns a parent can type into. Result, points, saves and save percentage are calculated. */
export const EDITABLE = new Set([
  'date', 'opponent', 'homeAway', 'competition', 'team', 'age', 'position', 'score',
  'goals', 'assists', 'shots', 'plusMinus', 'pim', 'shotsAgainst', 'goalsAgainst', 'minutes', 'notes',
])

const NUMBER_FIELDS: Record<string, keyof Match> = {
  goals: 'goals', assists: 'assists', shots: 'shots', plusMinus: 'plusMinus', pim: 'penaltyMinutes',
  shotsAgainst: 'shotsAgainst', goalsAgainst: 'goalsAgainst', minutes: 'minutes',
}

/** Error messages are i18n keys under "edit.errors". */
export function parseCell(colId: string, raw: string, player: Player, today = new Date()): ParseResult {
  const s = raw.trim()
  switch (colId) {
    case 'date': {
      const d = parseDate(s, today)
      return d ? { ok: true, patch: { date: d } } : { ok: false, error: s ? 'date' : 'required' }
    }
    case 'opponent':
      return s ? { ok: true, patch: { opponent: s } } : { ok: false, error: 'required' }
    case 'homeAway': {
      if (!s) return { ok: true, patch: { homeAway: undefined } }
      const v = pickChoice(s, homeAwayChoices)
      return v ? { ok: true, patch: { homeAway: v } } : { ok: false, error: 'homeAway' }
    }
    case 'competition': {
      if (!s) return { ok: true, patch: { competition: undefined } }
      const v = pickChoice(s, competitionChoices)
      return v ? { ok: true, patch: { competition: v } } : { ok: false, error: 'competition' }
    }
    case 'position': {
      if (!s) return { ok: true, patch: { position: undefined } }
      const v = s in positionChoices ? (s as Position) : pickChoice(s, positionChoices)
      return v ? { ok: true, patch: { position: v } } : { ok: false, error: 'position' }
    }
    case 'age': {
      if (!s) return { ok: true, patch: { ageGroup: undefined } }
      const v = parseAgeGroup(s)
      return v ? { ok: true, patch: { ageGroup: v } } : { ok: false, error: 'age' }
    }
    case 'team': {
      if (!s) return { ok: true, patch: { teamId: undefined } }
      const byId = player.teams.find((tm) => tm.id === s)
      if (byId) return { ok: true, patch: { teamId: byId.id } }
      const choices = Object.fromEntries(player.teams.map((tm) => [tm.id, [tm.name, tm.kind]]))
      const id = pickChoice(s, choices)
      return id ? { ok: true, patch: { teamId: id } } : { ok: false, error: 'team' }
    }
    case 'score': {
      if (!s) return { ok: true, patch: { scoreFor: undefined, scoreAgainst: undefined, decidedIn: undefined } }
      const v = parseScore(s)
      return v ? { ok: true, patch: { scoreFor: v.scoreFor, scoreAgainst: v.scoreAgainst, decidedIn: v.decidedIn } } : { ok: false, error: 'score' }
    }
    case 'notes':
      return { ok: true, patch: { notes: s || undefined } }
  }
  const field = NUMBER_FIELDS[colId]
  if (field) {
    const n = parseInteger(s)
    if (n === 'invalid') return { ok: false, error: 'number' }
    if (n !== undefined && n < 0 && colId !== 'plusMinus') return { ok: false, error: 'negative' }
    return { ok: true, patch: { [field]: n } }
  }
  return { ok: false, error: 'readOnly' }
}

/** What a cell shows when you start editing it, e.g. "4-3 OT" for an overtime win. */
export function editText(colId: string, m: Partial<Match>): string {
  switch (colId) {
    case 'date': return m.date ?? ''
    case 'opponent': return m.opponent ?? ''
    case 'homeAway': return m.homeAway ?? ''
    case 'competition': return m.competition ?? ''
    case 'position': return m.position ?? ''
    case 'team': return m.teamId ?? ''
    case 'age': return m.ageGroup ?? ''
    case 'score':
      if (m.scoreFor === undefined || m.scoreAgainst === undefined) return ''
      return `${m.scoreFor}-${m.scoreAgainst}${m.decidedIn === 'overtime' ? ' OT' : m.decidedIn === 'shootout' ? ' SO' : ''}`
    case 'notes': return m.notes ?? ''
  }
  const field = NUMBER_FIELDS[colId]
  const v = field ? (m[field] as number | undefined) : undefined
  return v === undefined ? '' : String(v)
}

/** Splits text copied from Excel or Google Sheets into rows and cells (tab-separated, quotes allowed). */
export function parseTSV(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  const t = text.replace(/\r\n?/g, '\n')
  for (let i = 0; i < t.length; i++) {
    const ch = t[i]
    if (quoted) {
      if (ch === '"' && t[i + 1] === '"') { cell += '"'; i++ }
      else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"' && cell === '') quoted = true
    else if (ch === '\t') { row.push(cell); cell = '' }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = '' }
    else cell += ch
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row) }
  return rows.filter((r) => r.some((c) => c.trim() !== ''))
}
