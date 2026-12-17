import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="state state-empty">
      <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true">
        <ellipse cx="28" cy="34" rx="18" ry="7" fill="var(--c-line)" />
        <ellipse cx="28" cy="28" rx="18" ry="7" fill="var(--c-ink)" />
      </svg>
      <p>{children}</p>
      {action}
    </div>
  )
}

export function ErrorState({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation()
  return (
    <div className="state state-error" role="alert">
      <p>{t('states.error')}</p>
      <button className="btn" onClick={onRetry}>{t('states.retry')}</button>
    </div>
  )
}

/** Grey rows in the shape of the real list, shown while data loads. */
export function LoadingRows({ rows = 8 }: { rows?: number }) {
  const { t } = useTranslation()
  return (
    <div className="state-loading" aria-busy="true" aria-label={t('states.loading')}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton-row">
          <span style={{ width: '10%' }} /><span style={{ width: '22%' }} /><span style={{ width: '8%' }} />
          <span style={{ width: '12%' }} /><span style={{ width: '30%' }} />
        </div>
      ))}
    </div>
  )
}
