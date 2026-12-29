import type { Lang } from '../i18n'
import { addMedia, saveGame } from '../storage/db'
import { newClue, newId } from './game'
import type { Game } from './types'

type QA = [question: string, answer: string]
interface Text {
  title: string
  rounds: { name: string; values: number[]; categories: { name: string; clues: QA[] }[] }[]
}

const en: Text = {
  title: 'Sample game',
  rounds: [
    {
      name: 'Round 1',
      values: [100, 200, 300, 400],
      categories: [
        { name: 'Animals', clues: [
          ['The tallest animal in the world', 'Giraffe'],
          ['It sleeps hanging upside down and finds its way with sound', 'Bat'],
          ['It has three hearts and eight arms', 'Octopus'],
          ['The only bird that can fly backwards', 'Hummingbird'],
        ] },
        { name: 'Flags', clues: [
          ['Which country has this flag?', 'Japan'],
          ['The two colours of the Swedish flag', 'Blue and yellow'],
          ['The leaf on the flag of Canada', 'Maple leaf'],
          ['The only national flag that is not a rectangle', 'Nepal'],
        ] },
        { name: 'Name that tune', clues: [
          ['Which song is this?', 'Twinkle, Twinkle, Little Star'],
          ['How many strings does a standard guitar have?', 'Six'],
          ['He wrote “Für Elise”', 'Ludwig van Beethoven'],
          ['The number of keys on a full-size piano', '88'],
        ] },
        { name: 'Food', clues: [
          ['The main ingredient in guacamole', 'Avocado'],
          ['The country that gave us sushi', 'Japan'],
          ['The nut used to make marzipan', 'Almond'],
          ['The world’s most expensive spice by weight', 'Saffron'],
        ] },
      ],
    },
    {
      name: 'Round 2',
      values: [200, 400, 600],
      categories: [
        { name: 'Space', clues: [
          ['The largest planet in our solar system', 'Jupiter'],
          ['The first person to walk on the Moon', 'Neil Armstrong'],
          ['The galaxy we live in', 'The Milky Way'],
        ] },
        { name: 'Geography', clues: [
          ['The capital of Australia', 'Canberra'],
          ['The largest ocean', 'The Pacific Ocean'],
          ['The smallest country in the world', 'Vatican City'],
        ] },
        { name: 'Numbers', clues: [
          ['The number of sides on a hexagon', 'Six'],
          ['The only even prime number', 'Two'],
          ['The number of minutes in a day', '1,440'],
        ] },
      ],
    },
  ],
}

const sv: Text = {
  title: 'Exempelspel',
  rounds: [
    {
      name: 'Omgång 1',
      values: [100, 200, 300, 400],
      categories: [
        { name: 'Djur', clues: [
          ['Världens högsta djur', 'Giraff'],
          ['Den sover upp och ner och hittar med hjälp av ljud', 'Fladdermus'],
          ['Den har tre hjärtan och åtta armar', 'Bläckfisk (åttaarmad)'],
          ['Den enda fågeln som kan flyga baklänges', 'Kolibri'],
        ] },
        { name: 'Flaggor', clues: [
          ['Vilket land har den här flaggan?', 'Japan'],
          ['De två färgerna i Sveriges flagga', 'Blått och gult'],
          ['Lövet på Kanadas flagga', 'Lönnlöv'],
          ['Den enda nationsflaggan som inte är en rektangel', 'Nepal'],
        ] },
        { name: 'Vilken låt?', clues: [
          ['Vilken låt är det här?', 'Blinka lilla stjärna'],
          ['Så många strängar har en vanlig gitarr', 'Sex'],
          ['Han skrev ”Für Elise”', 'Ludwig van Beethoven'],
          ['Antalet tangenter på ett piano i full storlek', '88'],
        ] },
        { name: 'Mat', clues: [
          ['Huvudingrediensen i guacamole', 'Avokado'],
          ['Landet som gav oss sushi', 'Japan'],
          ['Nöten i marsipan', 'Mandel'],
          ['Världens dyraste krydda räknat i vikt', 'Saffran'],
        ] },
      ],
    },
    {
      name: 'Omgång 2',
      values: [200, 400, 600],
      categories: [
        { name: 'Rymden', clues: [
          ['Den största planeten i vårt solsystem', 'Jupiter'],
          ['Den första människan på månen', 'Neil Armstrong'],
          ['Galaxen vi bor i', 'Vintergatan'],
        ] },
        { name: 'Geografi', clues: [
          ['Australiens huvudstad', 'Canberra'],
          ['Det största havet', 'Stilla havet'],
          ['Världens minsta land', 'Vatikanstaten'],
        ] },
        { name: 'Siffror', clues: [
          ['Antalet sidor i en hexagon', 'Sex'],
          ['Det enda jämna primtalet', 'Två'],
          ['Antalet minuter på ett dygn', '1 440'],
        ] },
      ],
    },
  ],
}

const flag =
  '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600" viewBox="0 0 900 600"><rect width="900" height="600" fill="#fff"/><circle cx="450" cy="300" r="180" fill="#bc002d"/></svg>'

/** Builds a short WAV file with the opening of Twinkle, Twinkle, Little Star. */
function tune(): Blob {
  const rate = 16000
  const beat = 0.45
  const notes: [semitones: number, beats: number][] = [
    [0, 1], [0, 1], [7, 1], [7, 1], [9, 1], [9, 1], [7, 2],
    [5, 1], [5, 1], [4, 1], [4, 1], [2, 1], [2, 1], [0, 2],
  ]
  const total = Math.round(notes.reduce((sum, [, beats]) => sum + beats, 0) * beat * rate)
  const view = new DataView(new ArrayBuffer(44 + total * 2))
  const ascii = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)))
  ascii(0, 'RIFF')
  view.setUint32(4, 36 + total * 2, true)
  ascii(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  ascii(36, 'data')
  view.setUint32(40, total * 2, true)
  let at = 0
  for (const [semitones, beats] of notes) {
    const length = Math.round(beats * beat * rate)
    const freq = 523.25 * 2 ** (semitones / 12)
    for (let i = 0; i < length && at < total; i++, at++) {
      const time = i / rate
      const wave = Math.sin(2 * Math.PI * freq * time) + 0.3 * Math.sin(4 * Math.PI * freq * time)
      const level = Math.min(1, time * 100) * Math.exp(-3 * time)
      view.setInt16(44 + at * 2, wave * level * 14000, true)
    }
  }
  return new Blob([view], { type: 'audio/wav' })
}

export async function addSampleGame(lang: Lang): Promise<Game> {
  const text = lang === 'sv' ? sv : en
  const game: Game = {
    id: newId(),
    title: text.title,
    updatedAt: Date.now(),
    lastExportedAt: null,
    settings: { timerSeconds: 30, sound: true },
    rounds: text.rounds.map((r) => ({
      id: newId(),
      name: r.name,
      values: r.values,
      categories: r.categories.map((c) => ({
        id: newId(),
        name: c.name,
        clues: c.clues.map(([q, a]) => ({ ...newClue(), question: { text: q }, answer: { text: a } })),
      })),
    })),
  }
  const at = (round: number, category: number, row: number) => game.rounds[round]!.categories[category]!.clues[row]!
  at(0, 1, 0).question.imageId = await addMedia(new Blob([flag], { type: 'image/svg+xml' }), 'flag.svg')
  at(0, 2, 0).question.audioId = await addMedia(tune(), 'tune.wav')
  at(0, 0, 2).dailyDouble = true
  at(1, 1, 2).dailyDouble = true
  await saveGame(game)
  return game
}
