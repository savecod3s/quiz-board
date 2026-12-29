import 'fake-indexeddb/auto'
import { strToU8, zipSync } from 'fflate'
import { expect, test } from 'vitest'
import { newGame } from '../model/game'
import { addMedia, deleteGame, duplicateGame, getGame, getMedia, pruneMedia, saveGame, saveGameWithMedia } from './db'
import { GameFileError, gameFileName, packGame, unpackGame } from './gameFile'

async function gameWithMedia() {
  const game = newGame('Räksmörgås', 'Round 1')
  const clue = game.rounds[0]!.categories[0]!.clues[0]!
  clue.question = { text: 'Q', imageId: await addMedia(new Blob(['picture'], { type: 'image/png' }), 'p.png') }
  clue.answer = { text: 'A', audioId: await addMedia(new Blob(['sound'], { type: 'audio/mpeg' }), 's.mp3') }
  clue.dailyDouble = true
  clue.value = 750
  await saveGame(game)
  return { game, clue }
}

test('a game survives export and import with its media', async () => {
  const { game, clue } = await gameWithMedia()
  const media = [(await getMedia(clue.question.imageId!))!, (await getMedia(clue.answer.audioId!))!]
  const result = unpackGame(packGame(game, media))
  expect(result.game.id).not.toBe(game.id)
  expect(result.game.title).toBe('Räksmörgås')
  await saveGameWithMedia(result.game, result.media)

  const copy = (await getGame(result.game.id))!.rounds[0]!.categories[0]!.clues[0]!
  expect(copy).toMatchObject({ value: 750, dailyDouble: true, question: { text: 'Q' }, answer: { text: 'A' } })
  expect(copy.question.imageId).not.toBe(clue.question.imageId)
  const image = (await getMedia(copy.question.imageId!))!
  expect(image.type).toBe('image/png')
  expect(new TextDecoder().decode(image.data)).toBe('picture')
})

test('broken, foreign and newer files are rejected', () => {
  const pack = (value: unknown) => zipSync({ 'game.json': strToU8(JSON.stringify(value)) })
  expect(() => unpackGame(strToU8('not a zip'))).toThrow(GameFileError)
  expect(() => unpackGame(zipSync({ 'other.txt': strToU8('hi') }))).toThrow(GameFileError)
  expect(() => unpackGame(pack({ schema: 1, game: { title: 'x', rounds: [] } }))).toThrow(GameFileError)
  expect(() => unpackGame(pack({ schema: 1, game: { rounds: [{ values: [1], categories: 'no' }] } }))).toThrow(GameFileError)
  expect(() => unpackGame(pack({ schema: 99 }))).toThrow('newer')
})

test('deleting a copy keeps media that the original still uses', async () => {
  const { game, clue } = await gameWithMedia()
  const copy = await duplicateGame(game, 'Copy')
  await deleteGame(copy.id)
  await pruneMedia(0)
  expect(await getMedia(clue.question.imageId!)).toBeDefined()
  await deleteGame(game.id)
  await pruneMedia(0)
  expect(await getMedia(clue.question.imageId!)).toBeUndefined()
})

test('file names are safe', () => {
  expect(gameFileName('Fest / 2026: åäö?')).toBe('Fest  2026 åäö.quiz')
  expect(gameFileName('???')).toBe('quiz.quiz')
})
