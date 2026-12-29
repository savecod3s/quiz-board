import { mediaIds } from '../model/game'
import type { Game } from '../model/types'
import { getMedia, saveGame, saveGameWithMedia } from './db'
import { gameFileName, packGame, unpackGame } from './gameFile'

export async function exportGame(game: Game): Promise<Game> {
  const media = (await Promise.all([...mediaIds(game)].map(getMedia))).filter((m) => m !== undefined)
  const url = URL.createObjectURL(new Blob([packGame(game, media)], { type: 'application/octet-stream' }))
  const link = document.createElement('a')
  link.href = url
  link.download = gameFileName(game.title)
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  const exported = { ...game, lastExportedAt: game.updatedAt }
  await saveGame(exported)
  return exported
}

export async function importGame(file: File): Promise<Game> {
  const { game, media } = unpackGame(new Uint8Array(await file.arrayBuffer()))
  await saveGameWithMedia(game, media)
  return game
}
