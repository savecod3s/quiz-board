import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { mediaIds, newId } from '../model/game'
import type { Game, Media, Session } from '../model/types'

interface Schema extends DBSchema {
  games: { key: string; value: Game }
  media: { key: string; value: Media }
  sessions: { key: string; value: Session }
}

let connection: Promise<IDBPDatabase<Schema>> | undefined

const db = () =>
  (connection ??= openDB<Schema>('quiz-board', 1, {
    upgrade(d) {
      d.createObjectStore('games', { keyPath: 'id' })
      d.createObjectStore('media', { keyPath: 'id' })
      d.createObjectStore('sessions', { keyPath: 'gameId' })
    },
  }).catch((error) => {
    connection = undefined
    throw error
  }))

export const listGames = async (): Promise<Game[]> =>
  (await (await db()).getAll('games')).sort((a, b) => b.updatedAt - a.updatedAt)

export const getGame = async (id: string) => (await db()).get('games', id)
export const saveGame = async (game: Game) => void (await (await db()).put('games', game))

export async function deleteGame(id: string): Promise<void> {
  const tx = (await db()).transaction(['games', 'sessions'], 'readwrite')
  await Promise.all([tx.objectStore('games').delete(id), tx.objectStore('sessions').delete(id), tx.done])
  await pruneMedia()
}

export async function duplicateGame(game: Game, title: string): Promise<Game> {
  const copy: Game = { ...structuredClone(game), id: newId(), title, updatedAt: Date.now(), lastExportedAt: null }
  await saveGame(copy)
  return copy
}

/** Saves an imported game together with its media, or nothing at all. */
export async function saveGameWithMedia(game: Game, media: Media[]): Promise<void> {
  const tx = (await db()).transaction(['games', 'media'], 'readwrite')
  await Promise.all([
    ...media.map((m) => tx.objectStore('media').put(m)),
    tx.objectStore('games').put(game),
    tx.done,
  ])
}

export const getMedia = async (id: string) => (await db()).get('media', id)

export async function addMedia(blob: Blob, name: string): Promise<string> {
  const id = newId()
  const data = await blob.arrayBuffer()
  await (await db()).put('media', { id, type: blob.type, name, createdAt: Date.now(), data })
  return id
}

/**
 * Deletes media that no game uses. Recent files are kept by default because an
 * editor in another tab may not have saved its reference yet.
 */
export async function pruneMedia(minAge = 60 * 60 * 1000): Promise<void> {
  const tx = (await db()).transaction(['games', 'media'], 'readwrite')
  const used = new Set((await tx.objectStore('games').getAll()).flatMap((g) => [...mediaIds(g)]))
  let cursor = await tx.objectStore('media').openCursor()
  while (cursor) {
    if (!used.has(cursor.key) && Date.now() - cursor.value.createdAt >= minAge) await cursor.delete()
    cursor = await cursor.continue()
  }
  await tx.done
}

export const getSession = async (gameId: string) => (await db()).get('sessions', gameId)
export const saveSession = async (session: Session) => void (await (await db()).put('sessions', session))
export const deleteSession = async (gameId: string) => (await db()).delete('sessions', gameId)
