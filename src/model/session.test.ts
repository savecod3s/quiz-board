import { expect, test } from 'vitest'
import { doubledRound, newRound, topValue } from './game'
import { clampWager, markUsed, maxWager, newSession, ranking, roundCleared, setResult, setScore, undo } from './session'

const team = (id: string, score = 0) => ({ id, name: id, color: '#fff', score })
const start = () => newSession('g', [team('a'), team('b')])
const scores = (s: ReturnType<typeof start>) => s.teams.map((t) => t.score)

test('awards and subtracts points', () => {
  let s = setResult(start(), 'c1', 'a', 200)
  s = setResult(s, 'c1', 'b', -200)
  expect(scores(s)).toEqual([200, -200])
})

test('changing a result replaces it instead of adding to it', () => {
  let s = setResult(start(), 'c1', 'a', 200)
  s = setResult(s, 'c1', 'a', 200)
  expect(scores(s)).toEqual([200, 0])
  s = setResult(s, 'c1', 'a', -200)
  expect(scores(s)).toEqual([-200, 0])
  s = setResult(s, 'c1', 'a', 0)
  expect(scores(s)).toEqual([0, 0])
})

test('undo steps back through results and manual edits', () => {
  let s = setResult(start(), 'c1', 'a', 200)
  s = setScore(s, 'a', 950)
  s = undo(s)
  expect(scores(s)).toEqual([200, 0])
  s = undo(s)
  expect(scores(s)).toEqual([0, 0])
  expect(s.results).toEqual({})
  expect(undo(s)).toBe(s)
})

test('wagers are limited to the higher of the score and the top value', () => {
  const round = newRound('r')
  expect(topValue(round)).toBe(500)
  expect(maxWager(team('a', -300), round)).toBe(500)
  expect(maxWager(team('a', 1200), round)).toBe(1200)
  expect(clampWager(9999, team('a', 1200), round)).toBe(1200)
  expect(clampWager(-5, team('a'), round)).toBe(0)
  expect(clampWager(NaN, team('a'), round)).toBe(0)
})

test('a round is cleared when every box with content is used', () => {
  const round = newRound('r', 100, 2, 2)
  const clue = round.categories[0]!.clues[0]!
  clue.question.text = 'Q'
  expect(roundCleared(start(), round)).toBe(false)
  expect(roundCleared(markUsed(start(), clue.id), round)).toBe(true)
})

test('teams with equal scores share a rank', () => {
  expect(ranking([team('a', 100), team('b', 300), team('c', 300)]).map((t) => [t.id, t.rank])).toEqual([
    ['b', 1],
    ['c', 1],
    ['a', 3],
  ])
})

test('a doubled round has new ids and doubled values', () => {
  const round = newRound('r', 100, 1, 2)
  round.categories[0]!.clues[1]!.value = 250
  const copy = doubledRound(round, 'r2')
  expect(copy.values).toEqual([200, 400])
  expect(copy.categories[0]!.clues[1]!.value).toBe(500)
  expect(copy.categories[0]!.clues[0]!.id).not.toBe(round.categories[0]!.clues[0]!.id)
})
