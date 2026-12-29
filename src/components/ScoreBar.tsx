import confetti from 'canvas-confetti'
import { animate, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { sfx } from '../audio/sfx'
import { useI18n } from '../i18n'
import type { Team } from '../model/types'
import { Icon } from './ui'

export interface Stake {
  points: number
  results: Record<string, number>
  /** Set when only one team can win or lose points. */
  teamId?: string
}

export function Points({ value }: { value: number }) {
  const { lang } = useI18n()
  const reduced = useReducedMotion()
  const shown = useRef(value)
  const [display, setDisplay] = useState(value)
  useEffect(() => {
    if (reduced) {
      shown.current = value
      setDisplay(value)
      return
    }
    const run = animate(shown.current, value, {
      duration: 0.8,
      ease: 'easeOut',
      onUpdate: (v) => {
        shown.current = v
        setDisplay(Math.round(v))
      },
    })
    return () => run.stop()
  }, [value, reduced])
  return <>{display.toLocaleString(lang)}</>
}

export function ScoreBar({ teams, stake, onResult, onScore }: {
  teams: Team[]
  stake: Stake | null
  onResult: (teamId: string, points: number) => void
  onScore: (teamId: string, score: number) => void
}) {
  return (
    <footer className="scores">
      {teams.map((team) => (
        <TeamScore key={team.id} team={team} stake={stake && (!stake.teamId || stake.teamId === team.id) ? stake : null}
          dimmed={Boolean(stake?.teamId && stake.teamId !== team.id)}
          onResult={(points) => onResult(team.id, points)} onScore={(score) => onScore(team.id, score)} />
      ))}
    </footer>
  )
}

function TeamScore({ team, stake, dimmed, onResult, onScore }: {
  team: Team
  stake: Stake | null
  dimmed: boolean
  onResult: (points: number) => void
  onScore: (score: number) => void
}) {
  const { t, lang } = useI18n()
  const reduced = useReducedMotion()
  const card = useRef<HTMLDivElement>(null)
  const [draft, setDraft] = useState<string | null>(null)
  const result = stake?.results[team.id] ?? 0

  const give = (points: number) => {
    if (result === points) return onResult(0)
    onResult(points)
    if (points > 0) {
      sfx.correct()
      const box = card.current!.getBoundingClientRect()
      void confetti({
        particleCount: 90,
        spread: 75,
        startVelocity: 48,
        origin: { x: (box.left + box.width / 2) / innerWidth, y: box.top / innerHeight },
        colors: [team.color, '#ffffff', '#ffd23f'],
        disableForReducedMotion: true,
      })
    } else {
      sfx.wrong()
      if (!reduced) {
        card.current!.animate(
          [0, -12, 11, -9, 7, -4, 0].map((x) => ({ transform: `translateX(${x}px)` })),
          { duration: 450, easing: 'ease-out' },
        )
      }
    }
  }
  const commit = () => {
    if (draft !== null && draft.trim() !== '' && Number.isFinite(Number(draft))) onScore(Math.round(Number(draft)))
    setDraft(null)
  }
  const shown = stake ? stake.points.toLocaleString(lang) : ''

  return (
    <div ref={card} className={dimmed ? 'team dimmed' : 'team'} style={{ '--tile': team.color } as CSSProperties}>
      <span className="team-name">{team.name}</span>
      {draft === null ? (
        <button type="button" className="team-score" aria-label={`${t('editScore', { name: team.name })}: ${team.score}`} onClick={() => setDraft(String(team.score))}>
          <Points value={team.score} />
        </button>
      ) : (
        <input className="team-score" type="number" autoFocus value={draft} aria-label={t('editScore', { name: team.name })}
          onFocus={(e) => e.target.select()} onChange={(e) => setDraft(e.target.value)} onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit()
            if (e.key === 'Escape') setDraft(null)
          }} />
      )}
      {stake && stake.points > 0 && (
        <div className="judge">
          <button type="button" className="right" aria-pressed={result > 0} title={t('correctFor', { name: team.name, points: shown })}
            aria-label={t('correctFor', { name: team.name, points: shown })} onClick={() => give(stake.points)}>
            <Icon name="check" />
          </button>
          <button type="button" className="wrong" aria-pressed={result < 0} title={t('wrongFor', { name: team.name, points: shown })}
            aria-label={t('wrongFor', { name: team.name, points: shown })} onClick={() => give(-stake.points)}>
            <Icon name="cross" />
          </button>
        </div>
      )}
    </div>
  )
}
