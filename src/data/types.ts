/** "Forward" and "Defence" are for when the side doesn't matter, as often with younger teams. */
export type Position = 'forward' | 'leftWing' | 'rightWing' | 'center' | 'leftDefence' | 'rightDefence' | 'goalie'
export const POSITIONS: Position[] = ['forward', 'leftWing', 'rightWing', 'center', 'leftDefence', 'rightDefence', 'goalie']
/**
 * Age groups as used in youth ice hockey: "U12" means under 12, by birth year for the season.
 * Players can play up a group. Senior is adult hockey.
 */
export const AGE_GROUPS = ['U6', 'U7', 'U8', 'U9', 'U10', 'U11', 'U12', 'U13', 'U14', 'U15', 'U16', 'U17', 'U18', 'U19', 'U20', 'senior'] as const
export type AgeGroup = (typeof AGE_GROUPS)[number]

/** The age group a player born in birthYear belongs to on a date, e.g. born 2015 → U12 in season 2026/27. */
export function ageGroupFor(birthYear: number, date: string): AgeGroup {
  const [y, mo] = date.split('-').map(Number)
  const seasonEnd = mo >= 8 ? y + 1 : y
  const n = Math.max(6, seasonEnd - birthYear)
  return n > 20 ? 'senior' : (`U${n}` as AgeGroup)
}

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
  /** The age group of the team in this match, e.g. U12. */
  ageGroup?: AgeGroup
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
