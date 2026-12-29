import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate'
import { MAX_CATEGORIES, MAX_ROWS, mediaIds, newClue, newId, sides } from '../model/game'
import type { Category, Clue, Game, Media, Round, Side } from '../model/types'

export const SCHEMA_VERSION = 1

export class GameFileError extends Error {
  constructor(public readonly reason: 'invalid' | 'newer') {
    super(reason)
  }
}

export function packGame(game: Game, media: Media[]): Uint8Array<ArrayBuffer> {
  const used = mediaIds(game)
  const included = media.filter((m) => used.has(m.id))
  const manifest = {
    schema: SCHEMA_VERSION,
    game,
    media: included.map(({ id, type, name }) => ({ id, type, name })),
  }
  const files: Zippable = { 'game.json': strToU8(JSON.stringify(manifest)) }
  // Images and audio are already compressed, so they are stored as they are.
  for (const m of included) files[`media/${m.id}`] = [new Uint8Array(m.data), { level: 0 }]
  return new Uint8Array(zipSync(files))
}

type Json = Record<string, unknown>
const invalid = () => new GameFileError('invalid')
const object = (v: unknown): Json => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw invalid()
  return v as Json
}
const list = (v: unknown, max: number): unknown[] => {
  if (!Array.isArray(v) || v.length < 1 || v.length > max) throw invalid()
  return v
}
const text = (v: unknown): string => (typeof v === 'string' ? v : '')
const number = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)

/** Reads a game file. The game and its media get new ids, so an import never overwrites anything. */
export function unpackGame(bytes: Uint8Array): { game: Game; media: Media[] } {
  let files: Record<string, Uint8Array>
  let manifest: Json
  try {
    files = unzipSync(bytes)
    manifest = object(JSON.parse(strFromU8(files['game.json']!)))
  } catch {
    throw invalid()
  }
  const schema = number(manifest.schema, 0)
  if (schema > SCHEMA_VERSION) throw new GameFileError('newer')
  if (schema < 1) throw invalid()

  const newIds = new Map<string, string>()
  const media: Media[] = []
  for (const entry of Array.isArray(manifest.media) ? manifest.media : []) {
    const m = object(entry)
    const oldId = text(m.id)
    const type = text(m.type)
    const data = files[`media/${oldId}`]
    if (!data || !/^(image|audio)\//.test(type)) continue
    const id = newId()
    newIds.set(oldId, id)
    media.push({ id, type, name: text(m.name), createdAt: Date.now(), data: new Uint8Array(data).buffer })
  }

  const readSide = (v: unknown): Side => {
    const s = object(v)
    const side: Side = { text: text(s.text) }
    const imageId = newIds.get(text(s.imageId))
    const audioId = newIds.get(text(s.audioId))
    if (imageId) side.imageId = imageId
    if (audioId) side.audioId = audioId
    return side
  }
  const readClue = (v: unknown): Clue => {
    const c = object(v)
    return {
      id: newId(),
      value: c.value === null ? null : number(c.value, 0),
      question: readSide(c.question),
      answer: readSide(c.answer),
      dailyDouble: c.dailyDouble === true,
    }
  }
  const readRound = (v: unknown): Round => {
    const r = object(v)
    const values = list(r.values, MAX_ROWS).map((n) => number(n, 0))
    const categories = list(r.categories, MAX_CATEGORIES).map((entry): Category => {
      const c = object(entry)
      const clues = list(c.clues, MAX_ROWS)
      return {
        id: newId(),
        name: text(c.name),
        clues: values.map((_, row) => (clues[row] === undefined ? newClue() : readClue(clues[row]))),
      }
    })
    return { id: newId(), name: text(r.name), values, categories }
  }

  const g = object(manifest.game)
  const settings = object(g.settings ?? {})
  const now = Date.now()
  const game: Game = {
    id: newId(),
    title: text(g.title),
    updatedAt: now,
    lastExportedAt: now,
    settings: {
      timerSeconds: Math.min(600, Math.max(0, number(settings.timerSeconds, 30))),
      sound: settings.sound !== false,
    },
    rounds: list(g.rounds, 50).map(readRound),
  }
  const used = new Set(sides(game).flatMap((s) => [s.imageId, s.audioId]))
  return { game, media: media.filter((m) => used.has(m.id)) }
}

export const gameFileName = (title: string): string =>
  `${title.normalize('NFC').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 60) || 'quiz'}.quiz`
