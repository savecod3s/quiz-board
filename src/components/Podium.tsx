import confetti from 'canvas-confetti'
import { motion, useReducedMotion } from 'motion/react'
import { useEffect, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { sfx } from '../audio/sfx'
import { useI18n } from '../i18n'
import { ranking } from '../model/session'
import type { Team } from '../model/types'

const riseDelay = (place: number) => 0.3 + (2 - place) * 0.8

export function Podium({ teams, onAgain }: { teams: Team[]; onAgain: () => void }) {
  const { t, lang } = useI18n()
  const reduced = useReducedMotion()
  const ranked = ranking(teams)
  const top = ranked.slice(0, 3)
  const rest = ranked.slice(3)
  const winners = ranked.filter((x) => x.rank === 1)
  const announce = reduced ? 0 : riseDelay(0) + 0.7
  // The winner stands in the middle, with second place on the left.
  const steps = [top[1], top[0], top[2]].filter((x) => x !== undefined)

  useEffect(() => {
    const colors = winners.map((w) => w.color).concat('#ffffff', '#ffd23f')
    const timers = [
      setTimeout(sfx.fanfare, announce * 1000),
      ...[0, 500, 1100, 1800].map((extra, i) =>
        setTimeout(() => {
          void confetti({ particleCount: 130, spread: 100, startVelocity: 50, origin: { x: [0.5, 0.2, 0.8, 0.5][i]!, y: 0.6 }, colors, disableForReducedMotion: true })
        }, announce * 1000 + extra),
      ),
    ]
    return () => timers.forEach(clearTimeout)
  }, [])

  return (
    <main className="podium">
      <motion.h1 initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 13, delay: announce }}>
        {winners.length > 1 ? t('tie') : t('winner', { name: winners[0]!.name })}
      </motion.h1>
      <div className="steps">
        {steps.map((team) => {
          const delay = reduced ? 0 : riseDelay(ranked.indexOf(team))
          return (
            <div key={team.id} className={`step rank-${team.rank}`} style={{ '--tile': team.color } as CSSProperties}>
              <motion.div className="step-team" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 240, damping: 16, delay: delay + 0.35 }}>
                <span>{team.name}</span>
                <strong>{team.score.toLocaleString(lang)}</strong>
              </motion.div>
              <motion.div className="step-block" initial={{ scaleY: 0 }} animate={{ scaleY: 1 }}
                transition={{ type: 'spring', stiffness: 170, damping: 17, delay }}>
                {team.rank}
              </motion.div>
            </div>
          )
        })}
      </div>
      {rest.length > 0 && (
        <ol className="others" start={4}>
          {rest.map((team) => (
            <li key={team.id} value={team.rank}>{team.name}<strong>{team.score.toLocaleString(lang)}</strong></li>
          ))}
        </ol>
      )}
      <div className="row centre">
        <button type="button" className="btn" onClick={onAgain}>{t('playAgain')}</button>
        <Link className="btn quiet" to="/">{t('toStart')}</Link>
      </div>
    </main>
  )
}
