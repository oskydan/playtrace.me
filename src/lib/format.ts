import i18n from '../i18n'

/** Which regional format each language uses for dates and numbers (English uses day-month order). */
const formatLocales: Record<string, string> = { en: 'en-GB' }
const locale = () => formatLocales[i18n.language] ?? i18n.language

/** "12 Dec" in the current language. Dates in another year get the year too: "12 Dec 2025". */
export function formatShortDate(iso: string, today = new Date()): string {
  const d = new Date(iso + 'T12:00:00Z')
  const otherYear = d.getUTCFullYear() !== today.getFullYear()
  return new Intl.DateTimeFormat(locale(), {
    day: 'numeric', month: 'short', ...(otherYear && { year: 'numeric' }), timeZone: 'UTC',
  }).format(d)
}

export function formatNumber(v: number, digits = 0): string {
  return new Intl.NumberFormat(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v)
}

/** "Saturday 12 December 2026" in the current language. */
export function formatLongDate(iso: string): string {
  const d = new Date(iso + 'T12:00:00Z')
  return new Intl.DateTimeFormat(locale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d)
}
