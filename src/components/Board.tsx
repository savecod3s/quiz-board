import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useState, type CSSProperties } from 'react'
import { sfx } from '../audio/sfx'
import { useI18n } from '../i18n'
import { clueValue, columnColor, isPlayable } from '../model/game'
import type { Clue, Round } from '../model/types'
import { FitText } from './ClueFace'

export interface OpenClue {
  clue: Clue
  category: string
  points: number
  color: string
  rect: { left: number; top: number; width: number; height: number }
}

export function Board({ round, used, openId, onOpen }: {
  round: Round
  used: string[]
  openId: string | undefined
  onOpen: (open: OpenClue) => void
}) {
  const { t, lang } = useI18n()
  const reduced = useReducedMotion()
  const columns = round.categories.length
  const rows = round.values.length
  const tilesDone = columns * 0.07 + rows * 0.09 + 0.35
  const introTime = tilesDone + columns * 0.16 + 0.5
  const [intro, setIntro] = useState(true)

  useEffect(() => {
    sfx.intro(columns + rows)
    const timer = setTimeout(() => setIntro(false), introTime * 1000)
    return () => clearTimeout(timer)
  }, [])

  return (
    <div className="board" style={{ '--columns': columns, '--rows': rows } as CSSProperties} inert={openId !== undefined}>
      {round.categories.map((c, column) => (
        <motion.h2 key={c.id} className="board-category" style={{ '--tile': columnColor(column) } as CSSProperties}
          initial={{ scale: 0, rotate: column % 2 ? 8 : -8 }} animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 17, delay: reduced ? 0 : tilesDone + column * 0.16 }}>
          <FitText text={c.name || t('categoryN', { n: column + 1 })} max={0.2} />
        </motion.h2>
      ))}
      {round.values.map((_, row) =>
        round.categories.map((c, column) => {
          const clue = c.clues[row]!
          const points = clueValue(round, clue, row)
          const isUsed = used.includes(clue.id)
          const playable = isPlayable(clue)
          const category = c.name || t('categoryN', { n: column + 1 })
          const color = columnColor(column)
          return (
            <motion.button type="button" key={clue.id} disabled={!playable}
              className={`tile${isUsed ? ' used' : ''}${openId === clue.id ? ' lifted' : ''}`}
              style={{ '--tile': color, gridColumn: column + 1, gridRow: row + 2 } as CSSProperties}
              aria-label={t(isUsed ? 'reopen' : 'open', { category, value: points })}
              initial={{ y: '-90vh', rotate: column % 2 ? 14 : -14, scale: 1 }}
              animate={{ y: 0, rotate: 0, scale: isUsed ? 0.72 : 1 }}
              transition={{
                type: 'spring', stiffness: 260, damping: 19,
                delay: intro && !reduced ? column * 0.07 + (rows - 1 - row) * 0.09 : 0,
              }}
              whileHover={playable ? { scale: isUsed ? 0.78 : 1.04 } : undefined}
              whileTap={{ scale: 0.94 }}
              onClick={(e) => {
                const stage = e.currentTarget.closest('.stage')!.getBoundingClientRect()
                const box = e.currentTarget.getBoundingClientRect()
                onOpen({
                  clue, category, points, color,
                  rect: { left: box.left - stage.left, top: box.top - stage.top, width: box.width, height: box.height },
                })
              }}>
              {playable && points.toLocaleString(lang)}
            </motion.button>
          )
        }),
      )}
    </div>
  )
}
