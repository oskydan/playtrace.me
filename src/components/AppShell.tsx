import { NavLink, Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Icon, type IconName } from './Icon'
import { useCurrentPlayer, usePlayers } from '../data/store'
import { useTheme, type ThemeChoice } from '../lib/theme'

const desktopNav = [
  { to: '/matches', key: 'matches' },
  { to: '/upcoming', key: 'upcoming' },
  { to: '/opponents', key: 'opponents' },
  { to: '/seasons', key: 'seasons' },
  { to: '/next', key: 'next' },
]

const phoneNav: { to: string; key: string; icon: IconName }[] = [
  { to: '/matches', key: 'matches', icon: 'list' },
  { to: '/add', key: 'add', icon: 'plus' },
  { to: '/next', key: 'next', icon: 'calendar' },
  { to: '/more', key: 'more', icon: 'more' },
]

export function ThemeSwitch() {
  const { t } = useTranslation()
  const [theme, setTheme] = useTheme()
  const options: { value: ThemeChoice; icon: IconName }[] = [
    { value: 'system', icon: 'device' },
    { value: 'light', icon: 'sun' },
    { value: 'dark', icon: 'moon' },
  ]
  return (
    <div className="theme-switch" role="radiogroup" aria-label={t('theme.label')}>
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={theme === o.value}
          aria-label={t(`theme.${o.value}`)}
          title={t(`theme.${o.value}`)}
          onClick={() => setTheme(o.value)}
        >
          <Icon name={o.icon} size={16} />
        </button>
      ))}
    </div>
  )
}

export function PlayerSwitch() {
  const { t } = useTranslation()
  const players = usePlayers()
  const { player, setPlayerId } = useCurrentPlayer()
  return (
    <label className="player-switch">
      <span className="visually-hidden">{t('player.switch')}</span>
      <select value={player.id} onChange={(e) => setPlayerId(e.target.value)}>
        {players.map((p) => (
          <option key={p.id} value={p.id}>
            {t('player.label', { name: p.name, number: p.jerseyNumber, position: t(`position.${p.position}`) })}
          </option>
        ))}
      </select>
      <Icon name="chevron" size={16} />
    </label>
  )
}

export function AppShell() {
  const { t } = useTranslation()
  return (
    <div className="shell">
      <header className="topbar">
        <span className="brand">{t('app.name')}</span>
        <nav className="topnav" aria-label={t('nav.main')}>
          {desktopNav.map((n) => (
            <NavLink key={n.to} to={n.to}>{t(`nav.${n.key}`)}</NavLink>
          ))}
        </nav>
        <div className="topbar-end">
          <PlayerSwitch />
          <ThemeSwitch />
        </div>
      </header>
      <main className="content">
        <Outlet />
      </main>
      <nav className="bottomnav" aria-label={t('nav.main')}>
        {phoneNav.map((n) => (
          <NavLink key={n.to} to={n.to}>
            <Icon name={n.icon} size={24} />
            <span>{t(`nav.${n.key}`)}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
