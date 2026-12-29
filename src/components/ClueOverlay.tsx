import confetti from 'canvas-confetti'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { sfx } from '../audio/sfx'
import { useI18n } from '../i18n'
import { clampWager, maxWager } from '../model/session'
import type { Round, Team } from '../model/types'
import type { OpenClue } from './Board'
import { ClueFace } from './ClueFace'
import { IconButton, NumberInput } from './ui'
import { useTimer } from './useTimer'

type Step = 'bet' | 'question' | 'answer'

/** Whether the focused control was reached with Tab. A mouse click also leaves focus behind. */
let tabbing = false
addEventListener('keydown', (e) => e.key === 'Tab' && (tabbing = true), true)
addEventListener('pointerdown', () => (tabbing = false), true)

/** True when a key press belongs to a field or a focused control instead of the game. */
export function keyIsTaken(e: KeyboardEvent): boolean {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || document.querySelector('dialog[open]')) return true
  const target = e.target as HTMLElement
  if (target.closest('input, textarea, select')) return true
  return e.key === ' ' && (Boolean(target.closest('audio')) || (tabbing && Boolean(target.closest('button, a'))))
}

export function ClueOverlay({ open, round, teams, timerSeconds, onBet, onReveal, onClose }: {
  open: OpenClue
  round: Round
  teams: Team[]
  timerSeconds: number
  onBet: (teamId: string, points: number) => void
  onReveal: () => void
  onClose: () => void
}) {
  const { t, lang } = useI18n()
  const reduced = useReducedMotion()
  const { clue, rect, points, color } = open
  const [step, setStep] = useState<Step>(clue.dailyDouble ? 'bet' : 'question')
  const [bet, setBet] = useState(points)
  const timer = useTimer(timerSeconds)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (clue.dailyDouble) sfx.dailyDouble()
    else sfx.open()
    root.current!.focus({ preventScroll: true })
    if (!clue.dailyDouble) return
    const burst = setTimeout(() => {
      for (const x of [0.15, 0.85]) {
        void confetti({ particleCount: 110, spread: 90, startVelocity: 55, angle: x < 0.5 ? 60 : 120, origin: { x, y: 0.75 }, disableForReducedMotion: true })
      }
    }, 650)
    return () => clearTimeout(burst)
  }, [])

  const { pause, toggle } = timer
  const reveal = useCallback(() => {
    if (step !== 'question') return
    pause()
    sfx.reveal()
    setStep('answer')
    onReveal()
  }, [step, pause, onReveal])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (keyIsTaken(e)) return
      if (e.key === ' ') {
        // Take focus off the last clicked button, or releasing Space would press it again.
        root.current!.focus({ preventScroll: true })
        reveal()
      }
      else if (e.key.toLowerCase() === 't' && timerSeconds && step === 'question') toggle()
      else if (e.key === 'Escape' || e.key === 'Backspace') onClose()
      else return
      e.preventDefault()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [reveal, toggle, onClose, step, timerSeconds])

  const full = { left: 0, top: 0, width: '100%', height: '100%', rotateY: 0, opacity: 1 }
  const folded = reduced ? { ...full, opacity: 0 } : { ...rect, rotateY: -180, opacity: 1 }
  const seconds = Math.ceil(timer.left / 1000)
  const urgent = timer.running && seconds <= 5

  return (
    <motion.div ref={root} tabIndex={-1} className="overlay" role="dialog" aria-label={`${open.category}, ${points}`}
      style={{ '--tile': color, transformPerspective: 1800 } as CSSProperties & { transformPerspective: number }}
      initial={folded} animate={full} exit={{ ...folded, transition: { duration: reduced ? 0.15 : 0.45, ease: [0.5, 0, 0.3, 1] } }}
      transition={reduced ? { duration: 0.15 } : { type: 'spring', stiffness: 110, damping: 18 }}>
      <div className="overlay-back" aria-hidden="true">{points.toLocaleString(lang)}</div>
      <div className="overlay-front">
        <header className="overlay-head">
          <h2>{open.category}</h2>
          <strong>{(clue.dailyDouble && step !== 'bet' ? bet : points).toLocaleString(lang)}</strong>
        </header>
        <div className="overlay-main">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={step} className="flip" style={{ transformPerspective: 1400 }}
              initial={{ rotateX: -90, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} exit={{ rotateX: 90, opacity: 0 }}
              transition={{ duration: 0.24, ease: 'easeOut' }}>
              {step === 'bet' && (
                <DailyDouble teams={teams} round={round} bet={bet} setBet={setBet}
                  onStart={(team) => {
                    const wager = clampWager(bet, team, round)
                    setBet(wager)
                    onBet(team.id, wager)
                    sfx.open()
                    setStep('question')
                    root.current!.focus({ preventScroll: true })
                  }} />
              )}
              {step === 'question' && <ClueFace side={clue.question} empty={t('boxNoQuestion')} autoPlay />}
              {step === 'answer' && (
                <div className="answer">
                  {clue.question.text && <p className="asked">{clue.question.text}</p>}
                  <ClueFace side={clue.answer} empty={t('noAnswerText')} autoPlay />
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="overlay-tools">
          {step === 'question' && timerSeconds > 0 && (
            <div className="timer-tools">
              <button type="button" className={`ring${urgent ? ' urgent' : ''}${timer.left === 0 ? ' over' : ''}`} onClick={toggle}
                title={t(timer.running ? 'pauseTimer' : 'startTimer')}
                aria-label={t(timer.running ? 'pauseTimer' : 'startTimer')}>
                <svg viewBox="0 0 100 100" aria-hidden="true">
                  <circle cx="50" cy="50" r="43" />
                  <circle cx="50" cy="50" r="43" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - timer.fraction} />
                </svg>
                <span>{seconds}</span>
              </button>
              <span role="status">
                {timer.left === 0 ? t('timeUp') : timer.running ? '' : t(timer.fraction === 1 ? 'startTimer' : 'resumeTimer')}
              </span>
              {timer.fraction < 1 && <IconButton icon="undo" label={t('resetTimer')} onClick={timer.reset} />}
            </div>
          )}
          <span className="grow" />
          <button type="button" className="btn quiet" onClick={onClose}>{t('backToBoard')}</button>
          {step === 'question' && <button type="button" className="btn dark" onClick={reveal}>{t('showAnswer')}</button>}
        </div>
      </div>
    </motion.div>
  )
}

function DailyDouble({ teams, round, bet, setBet, onStart }: {
  teams: Team[]
  round: Round
  bet: number
  setBet: (bet: number) => void
  onStart: (team: Team) => void
}) {
  const { t, lang } = useI18n()
  const [teamId, setTeamId] = useState<string>()
  const team = teams.find((x) => x.id === teamId)
  const max = team ? maxWager(team, round) : 0
  return (
    <div className="daily">
      <div className="burst" aria-hidden="true" />
      <motion.h3 initial={{ scale: 0, rotate: -25 }} animate={{ scale: 1, rotate: -4, x: [0, 0, -16, 14, -10, 7, 0] }}
        transition={{ type: 'spring', stiffness: 200, damping: 9, delay: 0.45, x: { type: 'tween', duration: 0.6, delay: 0.75 } }}>
        {t('dailyDouble')}
      </motion.h3>
      <motion.form initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 20, delay: 1.3 }}
        onSubmit={(e) => {
          e.preventDefault()
          if (team) onStart(team)
        }}>
        <p>{t('whichTeam')}</p>
        <div className="row centre">
          {teams.map((x) => (
            <button type="button" key={x.id} className="team-pick" style={{ '--tile': x.color } as CSSProperties} aria-pressed={x.id === teamId}
              onClick={() => {
                setTeamId(x.id)
                setBet(clampWager(bet, x, round))
              }}>
              {x.name}
            </button>
          ))}
        </div>
        {team && (
          <div className="row centre bet">
            <label>
              {t('wager')}
              <NumberInput key={team.id} value={bet} max={max} onChange={(v) => setBet(v ?? 0)} />
              <small>{t('wagerMax', { max: max.toLocaleString(lang) })}</small>
            </label>
            <button type="button" className="btn quiet" onClick={() => setBet(max)}>{t('maxBet')}</button>
            <button type="submit" className="btn dark">{t('showQuestion')}</button>
          </div>
        )}
      </motion.form>
    </div>
  )
}
