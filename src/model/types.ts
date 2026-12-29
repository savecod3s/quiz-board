export interface Side {
  text: string
  imageId?: string
  audioId?: string
}

export interface Clue {
  id: string
  /** null means the clue uses its row's value. */
  value: number | null
  question: Side
  answer: Side
  dailyDouble: boolean
}

export interface Category {
  id: string
  name: string
  /** One clue per row, in the same order as Round.values. */
  clues: Clue[]
}

export interface Round {
  id: string
  name: string
  values: number[]
  categories: Category[]
}

export interface GameSettings {
  /** 0 turns the timer off. */
  timerSeconds: number
  sound: boolean
}

export interface Game {
  id: string
  title: string
  updatedAt: number
  lastExportedAt: number | null
  settings: GameSettings
  rounds: Round[]
}

export interface Media {
  id: string
  type: string
  name: string
  createdAt: number
  data: ArrayBuffer
}

export interface Team {
  id: string
  name: string
  color: string
  score: number
}

/** Points given for each clue: clue id, then team id, then points. */
export type Results = Record<string, Record<string, number>>

export interface Snapshot {
  scores: Record<string, number>
  results: Results
}

export interface Session {
  gameId: string
  teams: Team[]
  roundIndex: number
  used: string[]
  results: Results
  history: Snapshot[]
  finished: boolean
}
