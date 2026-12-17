import { useTranslation } from 'react-i18next'
import type { Result } from '../data/types'
import { isLoss, isWin } from '../lib/stats'

/** Green for wins, yellow for draws, red for losses. OT and SO results add a short suffix. */
export function ResultChip({ result, long }: { result?: Result; long?: boolean }) {
  const { t } = useTranslation()
  if (!result) return null
  const tone = isWin(result) ? 'win' : isLoss(result) ? 'loss' : 'draw'
  return (
    <span className={`chip chip-${tone}`} title={t(`resultTitle.${result}`)}>
      {t(long ? `resultTitle.${result}` : `result.${result}`)}
    </span>
  )
}
