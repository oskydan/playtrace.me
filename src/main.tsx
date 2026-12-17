import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource/barlow/400.css'
import '@fontsource/barlow/500.css'
import '@fontsource/barlow/600.css'
import '@fontsource/barlow/700.css'
import '@fontsource/barlow-condensed/600.css'
import '@fontsource/barlow-condensed/700.css'
import './styles/tokens.css'
import './index.css'
import './i18n'
import App from './App.tsx'
import { MatchStoreProvider } from './data/store'
import { registerSW } from 'virtual:pwa-register'

// The app keeps a copy of itself for offline use. When a newer version is published,
// switch to it straight away instead of showing the old copy until the next visit.
// Matches are saved as soon as they change, so the reload loses nothing.
registerSW({
  immediate: true,
  onRegisteredSW(_url, registration) {
    if (!registration) return
    const check = () => { if (navigator.onLine) void registration.update() }
    setInterval(check, 30 * 60 * 1000)
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() })
  },
})

// Apply the saved theme before the first paint, so dark mode doesn't flash.
const savedTheme = localStorage.getItem('playtrace.theme')
if (savedTheme === 'light' || savedTheme === 'dark') document.documentElement.setAttribute('data-theme', savedTheme)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <MatchStoreProvider>
        <App />
      </MatchStoreProvider>
    </BrowserRouter>
  </StrictMode>,
)
