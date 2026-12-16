import { useMemo, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { PlayerContext, usePlayers } from './data/store'
import { MatchesPage } from './pages/MatchesPage'
import { PlaceholderPage } from './pages/PlaceholderPage'

export default function App() {
  const players = usePlayers()
  const [playerId, setPlayerId] = useState(players[0].id)
  const player = players.find((p) => p.id === playerId) ?? players[0]
  const ctx = useMemo(() => ({ player, setPlayerId }), [player])

  return (
    <PlayerContext.Provider value={ctx}>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to="/matches" replace />} />
          <Route path="matches" element={<MatchesPage />} />
          <Route path="add" element={<PlaceholderPage titleKey="add.title" textKey="add.previewNote" />} />
          <Route path="upcoming" element={<PlaceholderPage titleKey="nav.upcoming" textKey="placeholder.upcoming" />} />
          <Route path="opponents" element={<PlaceholderPage titleKey="nav.opponents" textKey="placeholder.opponents" />} />
          <Route path="seasons" element={<PlaceholderPage titleKey="nav.seasons" textKey="placeholder.seasons" />} />
          <Route path="next" element={<PlaceholderPage titleKey="nav.next" textKey="placeholder.next" />} />
          <Route path="more" element={<PlaceholderPage titleKey="nav.more" textKey="placeholder.more" showSettings />} />
          <Route path="*" element={<Navigate to="/matches" replace />} />
        </Route>
      </Routes>
    </PlayerContext.Provider>
  )
}
