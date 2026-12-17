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
