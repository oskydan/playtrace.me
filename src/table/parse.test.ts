import { describe, expect, it } from 'vitest'
import { samplePlayers } from '../data/sample'
import { editText, parseAgeGroup, parseCell, parseDate, parseScore, parseTSV, pickChoice } from './parse'
import { ageGroupFor } from '../data/types'

const today = new Date('2026-12-17T10:00:00')
const leo = samplePlayers[0]

describe('parseDate', () => {
  it('reads European and ISO formats', () => {
    expect(parseDate('2026-12-12', today)).toBe('2026-12-12')
    expect(parseDate('12.12.2026', today)).toBe('2026-12-12')
    expect(parseDate('3/1/27', today)).toBe('2027-01-03')
    expect(parseDate('12.12', today)).toBe('2026-12-12')
    expect(parseDate('12 Dec', today)).toBe('2026-12-12')
    expect(parseDate('Dec 12 2025', today)).toBe('2025-12-12')
    expect(parseDate('5 sept 2026', today)).toBe('2026-09-05')
  })
  it('rejects impossible dates', () => {
    expect(parseDate('31.02.2026', today)).toBeUndefined()
    expect(parseDate('tomorrow', today)).toBeUndefined()
    expect(parseDate('', today)).toBeUndefined()
  })
})

describe('parseScore', () => {
  it('reads regulation, overtime and shootout scores', () => {
    expect(parseScore('5-3')).toEqual({ scoreFor: 5, scoreAgainst: 3, decidedIn: undefined })
    expect(parseScore('5–3')).toEqual({ scoreFor: 5, scoreAgainst: 3, decidedIn: undefined })
    expect(parseScore('4:3 OT')).toEqual({ scoreFor: 4, scoreAgainst: 3, decidedIn: 'overtime' })
    expect(parseScore('3-4 so')).toEqual({ scoreFor: 3, scoreAgainst: 4, decidedIn: 'shootout' })
    expect(parseScore('2-1 (pen)')).toEqual({ scoreFor: 2, scoreAgainst: 1, decidedIn: 'shootout' })
    expect(parseScore('five')).toBeUndefined()
  })
})

describe('pickChoice', () => {
  it('matches keys, labels and unique starts', () => {
    const c = { home: ['home', 'h'], away: ['away', 'a'] }
    expect(pickChoice('H', c)).toBe('home')
    expect(pickChoice('Away', c)).toBe('away')
    expect(pickChoice('x', c)).toBeUndefined()
  })
})

describe('parseCell', () => {
  it('parses each kind of column', () => {
    expect(parseCell('goals', '2', leo)).toEqual({ ok: true, patch: { goals: 2 } })
    expect(parseCell('plusMinus', '−2', leo)).toEqual({ ok: true, patch: { plusMinus: -2 } })
    expect(parseCell('plusMinus', '+3', leo)).toEqual({ ok: true, patch: { plusMinus: 3 } })
    expect(parseCell('goals', '-1', leo)).toEqual({ ok: false, error: 'negative' })
    expect(parseCell('goals', 'two', leo)).toEqual({ ok: false, error: 'number' })
    expect(parseCell('goals', '', leo)).toEqual({ ok: true, patch: { goals: undefined } })
    expect(parseCell('competition', 'tour', leo)).toEqual({ ok: true, patch: { competition: 'tournament' } })
    expect(parseCell('team', 'national', leo)).toEqual({ ok: true, patch: { teamId: 't-leo-national' } })
    expect(parseCell('team', 'Rīga Select U12', leo)).toEqual({ ok: true, patch: { teamId: 't-leo-select' } })
    expect(parseCell('team', 'Unknown FC', leo)).toEqual({ ok: false, error: 'team' })
    expect(parseCell('opponent', '', leo)).toEqual({ ok: false, error: 'required' })
    expect(parseCell('date', '31.02', leo, today)).toEqual({ ok: false, error: 'date' })
    expect(parseCell('points', '3', leo)).toEqual({ ok: false, error: 'readOnly' })
  })
  it('shows the score for editing the way it can be typed back', () => {
    expect(editText('score', { scoreFor: 4, scoreAgainst: 3, decidedIn: 'overtime' })).toBe('4-3 OT')
    expect(editText('team', { teamId: 't-leo-select' })).toBe('t-leo-select')
  })
  it('reads hockey positions by name, short code or key', () => {
    expect(parseCell('position', 'LW', leo)).toEqual({ ok: true, patch: { position: 'leftWing' } })
    expect(parseCell('position', 'left forward', leo)).toEqual({ ok: true, patch: { position: 'leftWing' } })
    expect(parseCell('position', 'Right defence', leo)).toEqual({ ok: true, patch: { position: 'rightDefence' } })
    expect(parseCell('position', 'center', leo)).toEqual({ ok: true, patch: { position: 'center' } })
    expect(parseCell('position', 'rightWing', leo)).toEqual({ ok: true, patch: { position: 'rightWing' } })
    expect(parseCell('position', 'left', leo)).toEqual({ ok: false, error: 'position' })
    expect(parseCell('position', 'F', leo)).toEqual({ ok: true, patch: { position: 'forward' } })
    expect(parseCell('position', 'LD', leo)).toEqual({ ok: true, patch: { position: 'leftDefence' } })
  })
})

describe('parseTSV', () => {
  it('splits rows and cells, and handles quotes from Google Sheets', () => {
    expect(parseTSV('a\tb\r\nc\td\n')).toEqual([['a', 'b'], ['c', 'd']])
    expect(parseTSV('"line 1\nline 2"\tx')).toEqual([['line 1\nline 2', 'x']])
    expect(parseTSV('a\t\n\n')).toEqual([['a', '']])
  })
})

describe('age groups', () => {
  it('reads common ways of writing an age group', () => {
    expect(parseAgeGroup('U12')).toBe('U12')
    expect(parseAgeGroup('u 9')).toBe('U9')
    expect(parseAgeGroup('16')).toBe('U16')
    expect(parseAgeGroup('Adult')).toBe('senior')
    expect(parseAgeGroup('U5')).toBeUndefined()
    expect(parseAgeGroup('U21')).toBeUndefined()
  })
  it('works out the age group from birth year and date', () => {
    expect(ageGroupFor(2015, '2026-12-17')).toBe('U12')
    expect(ageGroupFor(2015, '2026-05-01')).toBe('U11')
    expect(ageGroupFor(2024, '2026-12-17')).toBe('U6')
    expect(ageGroupFor(1990, '2026-12-17')).toBe('senior')
  })
})
