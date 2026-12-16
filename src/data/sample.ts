/**
 * Invented example data. These are not real children, teams or matches.
 * A small seeded random generator keeps the data the same every time.
 */
import type { Competition, HomeAway, Match, Player } from './types'

export const samplePlayers: Player[] = [
  { id: 'p-leo', name: 'Leo Bērziņš', jerseyNumber: 14, position: 'forward', birthYear: 2015 },
  { id: 'p-anna', name: 'Anna Bērziņa', jerseyNumber: 31, position: 'goalie', birthYear: 2017 },
]

const opponents = [
  'Rīga Lynx', 'Ogre Wolves', 'Tallinn Stars', 'Vilnius Kings', 'Jelgava Bears',
  'Liepāja Sharks', 'Valmiera Owls', 'Daugavpils Hawks', 'Kaunas Foxes', 'Tukums Eagles',
]
const rinks = ['Volvo Sporta centrs', 'Ozolnieki Arena', 'Ogre Ice Hall', 'Jelgava Ice Hall', 'Tallinn Tondiraba']
const notes = ['', '', '', 'Strong 2nd period', 'Tired after tournament', 'Played centre', 'Two minors', 'Great passing', 'Hat trick!', 'Moved up a line']

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

export function generateMatches(player: Player, count: number, seed = 7, endDate = '2026-12-14'): Match[] {
  const r = rng(seed)
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]
  const int = (min: number, max: number) => min + Math.floor(r() * (max - min + 1))
  const out: Match[] = []
  const day = new Date(endDate + 'T12:00:00Z')
  for (let i = 0; i < count; i++) {
    day.setUTCDate(day.getUTCDate() - int(3, 8))
    const competition: Competition = pick(['league', 'league', 'league', 'cup', 'tournament', 'friendly'])
    const scoreFor = int(0, 7)
    const scoreAgainst = int(0, 6)
    const m: Match = {
      id: `${player.id}-m${i}`,
      playerId: player.id,
      date: day.toISOString().slice(0, 10),
      time: pick(['09:00', '10:30', '12:15', '14:00', '17:45']),
      opponent: pick(opponents),
      homeAway: pick<HomeAway>(['home', 'away']),
      rink: pick(rinks),
      competition,
      team: r() < 0.85 ? 'U12 A' : 'U12 B',
      jerseyNumber: player.jerseyNumber,
      position: player.position,
      notes: pick(notes) || undefined,
      scoreFor,
      scoreAgainst,
    }
    if (player.position === 'goalie') {
      m.shotsAgainst = scoreAgainst + int(8, 28)
      m.goalsAgainst = scoreAgainst
      m.minutes = r() < 0.8 ? 45 : int(15, 30)
    } else {
      m.goals = Math.min(scoreFor, int(0, 2) * (r() < 0.6 ? 1 : 0) + (r() < 0.15 ? 1 : 0))
      m.assists = int(0, 2)
      m.shots = (m.goals ?? 0) + int(0, 5)
      m.plusMinus = int(-2, 3)
      m.penaltyMinutes = r() < 0.2 ? pick([2, 2, 4]) : 0
    }
    out.push(m)
  }
  return out
}

export const sampleUpcoming: Match[] = [
  {
    id: 'u-1', playerId: 'p-leo', date: '2026-12-20', time: '10:30', opponent: 'Ogre Wolves',
    homeAway: 'away', rink: 'Ogre Ice Hall', competition: 'league', team: 'U12 A',
    jerseyNumber: 14, position: 'forward',
  },
]

export const sampleMatches: Match[] = [
  ...generateMatches(samplePlayers[0], 38, 7),
  ...generateMatches(samplePlayers[1], 20, 11),
]
