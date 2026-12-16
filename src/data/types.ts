export type Position = 'forward' | 'defence' | 'goalie'
export type HomeAway = 'home' | 'away'
export type Competition = 'league' | 'cup' | 'tournament' | 'friendly'
export type Result = 'win' | 'loss' | 'tie'

export interface Player {
  id: string
  name: string
  jerseyNumber: number
  position: Position
  birthYear: number
}

/** One match for one player. Upcoming matches have no score yet. */
export interface Match {
  id: string
  playerId: string
  date: string // YYYY-MM-DD
  time?: string // HH:MM
  opponent: string
  homeAway?: HomeAway
  rink?: string
  competition?: Competition
  team?: string
  jerseyNumber?: number
  position?: Position
  notes?: string
  /** Our team's goals. Missing = not played yet. */
  scoreFor?: number
  scoreAgainst?: number
  // Skater stats
  goals?: number
  assists?: number
  shots?: number
  plusMinus?: number
  penaltyMinutes?: number
  // Goalie stats
  shotsAgainst?: number
  goalsAgainst?: number
  minutes?: number
}
