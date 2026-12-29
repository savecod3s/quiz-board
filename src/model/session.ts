import { isPlayable, roundClues, topValue } from './game'
import type { Round, Session, Snapshot, Team } from './types'

const MAX_HISTORY = 100

export const newSession = (gameId: string, teams: Team[]): Session => ({
  gameId,
  teams,
  roundIndex: 0,
  used: [],
  results: {},
  history: [],
  finished: false,
})

const snapshot = (s: Session): Snapshot => ({
  scores: Object.fromEntries(s.teams.map((t) => [t.id, t.score])),
  results: s.results,
})

const remember = (s: Session): Snapshot[] => [...s.history, snapshot(s)].slice(-MAX_HISTORY)

/**
 * Sets how many points a team got for a clue. Setting it again replaces the earlier
 * points, and 0 removes them, so a wrong click can never count twice.
 */
export function setResult(s: Session, clueId: string, teamId: string, points: number): Session {
  const previous = s.results[clueId]?.[teamId] ?? 0
  if (previous === points) return s
  const forClue = { ...s.results[clueId] }
  if (points === 0) delete forClue[teamId]
  else forClue[teamId] = points
  return {
    ...s,
    history: remember(s),
    results: { ...s.results, [clueId]: forClue },
    teams: s.teams.map((t) => (t.id === teamId ? { ...t, score: t.score - previous + points } : t)),
  }
}

export function setScore(s: Session, teamId: string, score: number): Session {
  const team = s.teams.find((t) => t.id === teamId)
  if (!team || team.score === score || !Number.isFinite(score)) return s
  return { ...s, history: remember(s), teams: s.teams.map((t) => (t.id === teamId ? { ...t, score } : t)) }
}

export function undo(s: Session): Session {
  const last = s.history.at(-1)
  if (!last) return s
  return {
    ...s,
    history: s.history.slice(0, -1),
    results: last.results,
    teams: s.teams.map((t) => ({ ...t, score: last.scores[t.id] ?? t.score })),
  }
}

export const markUsed = (s: Session, clueId: string): Session =>
  s.used.includes(clueId) ? s : { ...s, used: [...s.used, clueId] }

export const maxWager = (team: Team, round: Round): number => Math.max(team.score, topValue(round), 0)

export const clampWager = (wager: number, team: Team, round: Round): number =>
  Number.isFinite(wager) ? Math.min(Math.max(0, Math.round(wager)), maxWager(team, round)) : 0

export const roundCleared = (s: Session, round: Round): boolean =>
  roundClues(round).every((c) => !isPlayable(c) || s.used.includes(c.id))

/** Highest score first. Teams with equal scores share a rank. */
export function ranking(teams: Team[]): (Team & { rank: number })[] {
  return [...teams]
    .sort((a, b) => b.score - a.score)
    .map((t) => ({ ...t, rank: 1 + teams.filter((o) => o.score > t.score).length }))
}
