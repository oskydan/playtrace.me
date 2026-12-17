import { useTranslation } from 'react-i18next'
import { PlayerSwitch, ThemeSwitch } from '../components/AppShell'
import { useMatchStore } from '../data/store'

export function PlaceholderPage({ titleKey, textKey, showSettings = false }: { titleKey: string; textKey: string; showSettings?: boolean }) {
  const { t } = useTranslation()
  const { resetExampleData } = useMatchStore()
  return (
    <div className="page">
      <div className="page-head">
        <h1>{t(titleKey)}</h1>
      </div>
      <div className="state">
        <p>{t(textKey)}</p>
        <p className="hint">{t('placeholder.comingSoon')}</p>
      </div>
      {showSettings && (
        <div className="settings-list">
          <PlayerSwitch />
          <ThemeSwitch />
          <p className="hint">{t('placeholder.resetDataHint')}</p>
          <button className="btn" onClick={resetExampleData}>{t('placeholder.resetData')}</button>
        </div>
      )}
    </div>
  )
}
