import { describe, expect, it } from 'vitest'
import '../i18n'
import { formatShortDate } from './format'

describe('short dates', () => {
  const today = new Date('2026-12-17T12:00:00')
  it('leaves out the year for this year', () => {
    expect(formatShortDate('2026-03-05', today)).toBe('5 Mar')
  })
  it('adds the year for past and future years', () => {
    expect(formatShortDate('2025-12-12', today)).toBe('12 Dec 2025')
    expect(formatShortDate('2027-01-09', today)).toBe('9 Jan 2027')
  })
})
