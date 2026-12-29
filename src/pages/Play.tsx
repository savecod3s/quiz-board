import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { setMuted, sfx } from '../audio/sfx'
import { Board, type OpenClue } from '../components/Board'
import { ClueOverlay, keyIsTaken } from '../components/ClueOverlay'
import { Podium } from '../components/Podium'
import { ScoreBar, type Stake } from '../components/ScoreBar'
import { TeamSetup } from '../components/TeamSetup'
import { IconButton, useConfirm } from '../components/ui'
import { useI18n } from '../i18n'
import { isPlayable, roundClues } from '../model/game'
import { markUsed, newSession, roundCleared, setResult, setScore, undo } from '../model/session'
import type { Game, Session } from '../model/types'
import { getGame, getSession, saveSession } from '../storage/db'

function toggleFullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen()
  else void document.documentElement.requestFullscreen?.().catch(() => undefined)
}

export function Play() {
  const { id = '' } = useParams()
  const { t } = useI18n()
  const [game, setGame] = useState<Game | null>()
  const [session, setSession] = useState<Session>()
  const [started, setStarted] = useState(false)

  useEffect(() => {
    Promise.all([getGame(id), getSession(id)])
      .then(([g, s]) => {
        if (g && s) setSession({ ...s, roundIndex: Math.min(s.roundIndex, g.rounds.length - 1) })
        if (g) setMuted(!g.settings.sound)
        setGame(g ?? null)
      })
      .catch(() => setGame(null))
  }, [id])
  useEffect(() => {
    if (game) document.title = game.title || t('untitled')
  }, [game, t])
  useEffect(() => {
    // Without storage the game still works, it just cannot be continued after a reload.
    if (started && session) saveSession(session).catch(() => undefined)
  }, [started, session])

  if (game === undefined) return <main className="page">{t('loading')}</main>
  if (game === null) {
    return (
      <main className="page">
        <p className="message error">{t('notFound')}</p>
        <Link className="btn" to="/">{t('toStart')}</Link>
      </main>
    )
  }
  if (!started || !session) {
    return (
      <TeamSetup game={game} saved={session} onResume={() => setStarted(true)}
        onStart={(teams) => {
          setSession(newSession(game.id, teams))
          setStarted(true)
        }} />
    )
  }
  if (session.finished) return <Podium teams={session.teams} onAgain={() => setStarted(false)} />
  return <Stage game={game} session={session} update={(change) => setSession((s) => s && change(s))} />
}

function Stage({ game, session, update }: {
  game: Game
  session: Session
  update: (change: (s: Session) => Session) => void
}) {
  const { t } = useI18n()
  const confirm = useConfirm()
  const [open, setOpen] = useState<OpenClue>()
  const [bet, setBet] = useState<{ teamId: string; points: number }>()
  const [revealed, setRevealed] = useState(false)
  const [muted, setMute] = useState(!game.settings.sound)

  const round = game.rounds[session.roundIndex]!
  const last = session.roundIndex === game.rounds.length - 1
  const left = roundClues(round).filter((c) => isPlayable(c) && !session.used.includes(c.id)).length
  const cleared = roundCleared(session, round)
  const clueId = open?.clue.id
  const judged = clueId !== undefined && Object.keys(session.results[clueId] ?? {}).length > 0

  useEffect(() => setMuted(muted), [muted])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'f' && !keyIsTaken(e)) toggleFullscreen()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  const close = useCallback(() => {
    if (!clueId) return
    sfx.close()
    // A box opened by mistake stays on the board until its answer is shown or points are given.
    if (revealed || judged) update((s) => markUsed(s, clueId))
    setOpen(undefined)
  }, [clueId, revealed, judged, update])
  const onReveal = useCallback(() => setRevealed(true), [])

  const advance = async () => {
    if (left > 0) {
      const text = left === 1 ? t('boxesLeftOne') : t('boxesLeft', { n: left })
      if (!(await confirm({ title: t(last ? 'finishTitle' : 'nextRoundTitle'), text, action: t(last ? 'finish' : 'nextRound') }))) return
    }
    setOpen(undefined)
    update((s) => (last ? { ...s, finished: true } : { ...s, roundIndex: s.roundIndex + 1 }))
  }

  let stake: Stake | null = null
  if (open) {
    const results = session.results[open.clue.id] ?? {}
    if (!open.clue.dailyDouble) stake = { points: open.points, results }
    else if (bet) stake = { points: bet.points, teamId: bet.teamId, results }
  }

  return (
    <main className="game-screen">
      <header className="game-bar">
        <Link className="link" to="/">{t('exit')}</Link>
        <h1>{game.title || t('untitled')}</h1>
        <span>{round.name}</span>
        <span className="grow" />
        <IconButton icon="undo" label={t('undo')} disabled={!session.history.length} onClick={() => update(undo)} />
        <IconButton icon={muted ? 'muted' : 'sound'} label={t(muted ? 'unmute' : 'mute')} onClick={() => setMute(!muted)} />
        <IconButton icon="full" label={t('fullscreen')} onClick={toggleFullscreen} />
        <button type="button" className="btn quiet small" disabled={Boolean(open)} onClick={() => void advance()}>{t(last ? 'finish' : 'nextRound')}</button>
      </header>
      <div className="stage">
        <Board key={round.id} round={round} used={session.used} openId={clueId}
          onOpen={(next) => {
            setBet(undefined)
            setRevealed(false)
            setOpen(next)
          }} />
        <AnimatePresence>
          {cleared && !open && (
            <motion.div key="cleared" className="cleared" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 15, delay: 0.5 }}>
              <h2>{t('roundCleared')}</h2>
              <button type="button" className="btn" onClick={() => void advance()}>{t(last ? 'finish' : 'nextRound')}</button>
            </motion.div>
          )}
          {open && (
            <ClueOverlay key={open.clue.id} open={open} round={round} teams={session.teams} timerSeconds={game.settings.timerSeconds}
              onBet={(teamId, points) => setBet({ teamId, points })} onReveal={onReveal} onClose={close} />
          )}
        </AnimatePresence>
      </div>
      <ScoreBar teams={session.teams} stake={stake}
        onResult={(teamId, points) => clueId && update((s) => setResult(s, clueId, teamId, points))}
        onScore={(teamId, score) => update((s) => setScore(s, teamId, score))} />
    </main>
  )
}
