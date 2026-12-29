import { useCallback, useEffect, useRef, useState } from 'react'
import { sfx } from '../audio/sfx'

/** Countdown that stays accurate when the tab is slow, with ticks for the last five seconds. */
export function useTimer(seconds: number) {
  const [left, setLeft] = useState(seconds * 1000)
  const [running, setRunning] = useState(false)
  const lastTick = useRef(0)

  useEffect(() => {
    if (!running) return
    const end = performance.now() + left
    lastTick.current = 0
    const timer = setInterval(() => {
      const now = Math.max(0, end - performance.now())
      setLeft(now)
      const second = Math.ceil(now / 1000)
      if (now === 0) {
        setRunning(false)
        sfx.timeUp()
      } else if (second <= 5 && second !== lastTick.current) {
        lastTick.current = second
        sfx.tick()
      }
    }, 100)
    return () => clearInterval(timer)
    // `left` is only the starting point; including it would restart the interval on every step.
  }, [running])

  const toggle = useCallback(() => {
    if (!running && left === 0) setLeft(seconds * 1000)
    setRunning(!running)
  }, [running, left, seconds])
  const pause = useCallback(() => setRunning(false), [])
  const reset = useCallback(() => {
    setRunning(false)
    setLeft(seconds * 1000)
  }, [seconds])
  return { left, running, toggle, pause, reset, fraction: seconds ? left / (seconds * 1000) : 0 }
}
