/** "Forward" and "Defence" are for when the side doesn't matter, as often with younger teams. */
export type Position = 'forward' | 'center' | 'leftWing' | 'rightWing' | 'defence' | 'leftDefence' | 'rightDefence' | 'goalie'
export const POSITIONS: Position[] = ['forward', 'center', 'leftWing', 'rightWing', 'defence', 'leftDefence', 'rightDefence', 'goalie']
export type HomeAway = 'home' | 'away'
export type Competition = 'league' | 'cup' | 'tournament' | 'friendly'
/** How the match ended. A draw is a tie that was not decided in overtime or a shootout. */
export type Result = 'win' | 'otWin' | 'soWin' | 'draw' | 'soLoss' | 'otLoss' | 'loss'
export type DecidedIn = 'regulation' | 'overtime' | 'shootout'
export type TeamKind = 'main' | 'select' | 'national'

/** A team the player plays for, e.g. their club team, a select team or the national team. */
export interface Team {
  id: string
  name: string
  kind: TeamKind
}

export interface Player {
  id: string
  name: string
  jerseyNumber: number
  position: Position
  birthYear: number
  teams: Team[]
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
  /** Which of the player's teams played this match. */
  teamId?: string
  jerseyNumber?: number
  position?: Position
  notes?: string
  /** Our team's goals. Missing = not played yet. */
  scoreFor?: number
  scoreAgainst?: number
  /** Regulation (default), overtime or shootout. The score includes the deciding goal. */
  decidedIn?: DecidedIn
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
