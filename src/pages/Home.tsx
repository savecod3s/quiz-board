import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { LanguageSwitch, useConfirm } from '../components/ui'
import { useI18n } from '../i18n'
import { clueStatus, columnColor, newGame, roundClues } from '../model/game'
import { addSampleGame } from '../model/sample'
import type { Game } from '../model/types'
import { deleteGame, duplicateGame, listGames, pruneMedia, saveGame } from '../storage/db'
import { GameFileError } from '../storage/gameFile'
import { exportGame, importGame } from '../storage/transfer'

export function Home() {
  const { t, lang } = useI18n()
  const navigate = useNavigate()
  const confirm = useConfirm()
  const picker = useRef<HTMLInputElement>(null)
  const [games, setGames] = useState<Game[]>()
  const [message, setMessage] = useState<{ text: string; error?: boolean }>()

  const refresh = async () => setGames(await listGames())
  const failed = () => setMessage({ text: t('storageFailed'), error: true })
  /** Runs an action, then updates the list. Any storage problem is shown to the user. */
  const act = (action: () => Promise<unknown>) => {
    setMessage(undefined)
    action().then(refresh).catch(failed)
  }

  useEffect(() => {
    document.title = t('appName')
  }, [t])
  useEffect(() => {
    listGames()
      .then(setGames)
      .then(() => pruneMedia())
      .catch(() => setMessage({ text: t('storageFailed'), error: true }))
    // Only on the first visit: a language change does not need a new list.
  }, [])

  const create = () =>
    act(async () => {
      const game = newGame('', t('roundName', { n: 1 }))
      await saveGame(game)
      navigate(`/edit/${game.id}`)
    })

  const load = (file: File) =>
    act(async () => {
      try {
        const game = await importGame(file)
        setMessage({ text: t('imported', { title: game.title || t('untitled') }) })
      } catch (error) {
        if (!(error instanceof GameFileError)) throw error
        setMessage({ text: t(error.reason === 'newer' ? 'importNewer' : 'importInvalid'), error: true })
      }
    })

  const remove = async (game: Game) => {
    const title = t('deleteGameTitle', { title: game.title || t('untitled') })
    if (await confirm({ title, text: t('deleteGameText'), action: t('delete') })) act(() => deleteGame(game.id))
  }

  return (
    <main className="page home">
      <header className="home-head">
        <div>
          <h1 className="logo" aria-label={t('appName')}>
            {[...'QUIZ'].map((letter, i) => (
              <span key={i} aria-hidden="true" style={{ background: columnColor(i) }}>{letter}</span>
            ))}
            <b aria-hidden="true">Board</b>
          </h1>
          <p className="lead">{t('homeIntro')}</p>
        </div>
        <LanguageSwitch />
      </header>

      <div className="row">
        <button type="button" className="btn" onClick={create}>{t('newGame')}</button>
        <button type="button" className="btn quiet" onClick={() => picker.current!.click()}>{t('importGame')}</button>
        <button type="button" className="btn quiet" onClick={() => act(() => addSampleGame(lang))}>{t('addSample')}</button>
        <input
          ref={picker}
          type="file"
          accept=".quiz,.zip"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) load(file)
          }}
        />
      </div>
      <p role="status" className={message ? `message${message.error ? ' error' : ''}` : 'sr-only'}>{message?.text}</p>

      {games?.length === 0 && <p className="no-games">{t('noGames')}</p>}
      <ul className="games">
        {games?.map((game) => {
          const clues = game.rounds.flatMap(roundClues)
          const ready = clues.filter((c) => clueStatus(c) === 'ready').length
          const backedUp = (game.lastExportedAt ?? 0) >= game.updatedAt
          return (
            <li key={game.id} className="game">
              <MiniBoard game={game} />
              <div className="game-info">
                <h2>{game.title || t('untitled')}</h2>
                <p>
                  {t(game.rounds.length === 1 ? 'gameSummaryOne' : 'gameSummary', { rounds: game.rounds.length, ready, total: clues.length })}
                </p>
                <p className={backedUp ? 'backup' : 'backup due'}>{t(backedUp ? 'backedUp' : 'notBackedUp')}</p>
              </div>
              <div className="game-actions">
                <Link className="btn" to={`/play/${game.id}`}>{t('play')}</Link>
                <Link className="btn quiet" to={`/edit/${game.id}`}>{t('edit')}</Link>
                <button type="button" className="link" onClick={() => act(() => exportGame(game))}>{t('export')}</button>
                <button type="button" className="link" onClick={() => act(() => duplicateGame(game, t('copyOf', { title: game.title || t('untitled') })))}>
                  {t('duplicate')}
                </button>
                <button type="button" className="link" onClick={() => remove(game)}>{t('delete')}</button>
              </div>
            </li>
          )
        })}
      </ul>
      <p className="note">{t('storageNote')}</p>
    </main>
  )
}

/** The first round in miniature: solid boxes are ready, faint ones still need content. */
function MiniBoard({ game }: { game: Game }) {
  const round = game.rounds[0]!
  return (
    <div className="mini" aria-hidden="true">
      {round.categories.map((c, i) => (
        <div key={c.id}>
          {c.clues.map((clue) => (
            <i key={clue.id} style={{ background: columnColor(i), opacity: clueStatus(clue) === 'ready' ? 1 : 0.25 }} />
          ))}
        </div>
      ))}
    </div>
  )
}
