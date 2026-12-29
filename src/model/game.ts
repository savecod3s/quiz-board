import type { Category, Clue, Game, Round, Side } from './types'

export const MAX_CATEGORIES = 8
export const MAX_ROWS = 8

export const COLUMN_COLORS = ['#ff8a3d', '#ffd23f', '#ff7bac', '#5cc8ff', '#9be15d', '#c6a5ff', '#ff9d8a', '#5fe0c0']
export const columnColor = (index: number) => COLUMN_COLORS[index % COLUMN_COLORS.length]!

export const newId = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('')

export const newClue = (): Clue => ({
  id: newId(),
  value: null,
  question: { text: '' },
  answer: { text: '' },
  dailyDouble: false,
})

export const newCategory = (rows: number): Category => ({
  id: newId(),
  name: '',
  clues: Array.from({ length: rows }, newClue),
})

export const newRound = (name: string, step = 100, categories = 6, rows = 5): Round => ({
  id: newId(),
  name,
  values: Array.from({ length: rows }, (_, i) => (i + 1) * step),
  categories: Array.from({ length: categories }, () => newCategory(rows)),
})

export const newGame = (title: string, roundName: string): Game => ({
  id: newId(),
  title,
  updatedAt: Date.now(),
  lastExportedAt: null,
  settings: { timerSeconds: 30, sound: true },
  rounds: [newRound(roundName)],
})

/** Copies a round with fresh ids and doubled values. */
export function doubledRound(round: Round, name: string): Round {
  return {
    id: newId(),
    name,
    values: round.values.map((v) => v * 2),
    categories: round.categories.map((c) => ({
      ...structuredClone(c),
      id: newId(),
      clues: c.clues.map((clue) => ({
        ...structuredClone(clue),
        id: newId(),
        value: clue.value === null ? null : clue.value * 2,
      })),
    })),
  }
}

export const clueValue = (round: Round, clue: Clue, row: number): number => clue.value ?? round.values[row] ?? 0

export const topValue = (round: Round): number =>
  Math.max(0, ...round.categories.flatMap((c) => c.clues.map((clue, row) => clueValue(round, clue, row))))

export const sideFilled = (side: Side): boolean => Boolean(side.text.trim() || side.imageId || side.audioId)

export function clueStatus(clue: Clue): 'empty' | 'partial' | 'ready' {
  const q = sideFilled(clue.question)
  const a = sideFilled(clue.answer)
  return q && a ? 'ready' : q || a ? 'partial' : 'empty'
}

/** A box can be opened in the game as soon as it has any content. */
export const isPlayable = (clue: Clue): boolean => clueStatus(clue) !== 'empty'

export const roundClues = (round: Round): Clue[] => round.categories.flatMap((c) => c.clues)

export function sides(game: Game): Side[] {
  return game.rounds.flatMap((r) => roundClues(r).flatMap((c) => [c.question, c.answer]))
}

export function mediaIds(game: Game): Set<string> {
  return new Set(sides(game).flatMap((s) => [s.imageId, s.audioId].filter((id): id is string => Boolean(id))))
}
