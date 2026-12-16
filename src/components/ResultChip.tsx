import { useTranslation } from 'react-i18next'
import type { Result } from '../data/types'

export function ResultChip({ result }: { result?: Result }) {
  const { t } = useTranslation()
  if (!result) return null
  return <span className={`chip chip-${result}`}>{t(`result.${result}`)}</span>
}
