import { useLayoutEffect, useRef } from 'react'
import { useI18n } from '../i18n'
import type { Side } from '../model/types'
import { useMedia } from './media'

/** Text that uses the largest size that fits its box. */
export function FitText({ text, max = 0.2 }: { text: string; max?: number }) {
  const box = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLParagraphElement>(null)
  useLayoutEffect(() => {
    const outer = box.current!
    const p = inner.current!
    const fit = () => {
      const { clientWidth: width, clientHeight: height } = outer
      if (!width || !height) return
      let low = 6
      let high = Math.max(8, Math.min(width * max, height * 0.6))
      for (let i = 0; i < 9; i++) {
        const size = (low + high) / 2
        p.style.fontSize = `${size}px`
        if (p.scrollHeight <= height && p.scrollWidth <= width) low = size
        else high = size
      }
      p.style.fontSize = `${low}px`
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(outer)
    void document.fonts.ready.then(fit)
    return () => observer.disconnect()
  }, [text, max])
  return (
    <div className="fit" ref={box}>
      <p ref={inner}>{text}</p>
    </div>
  )
}

/** One side of a clue. The game and the editor preview both use it, so they always match. */
export function ClueFace({ side, empty, autoPlay = false }: { side: Side; empty: string; autoPlay?: boolean }) {
  const { t } = useI18n()
  const image = useMedia(side.imageId)
  const audio = useMedia(side.audioId)
  const text = side.text.trim()
  const nothing = !text && !side.imageId && !side.audioId
  return (
    <div className={`face${side.imageId ? ' has-image' : ''}`}>
      {side.imageId && (
        <div className="face-image">
          {image && <img src={image.url} alt="" />}
          {image === null && <span className="face-note">{t('mediaMissing')}</span>}
        </div>
      )}
      {text && <FitText text={text} max={side.imageId ? 0.07 : 0.11} />}
      {side.audioId && audio && <audio src={audio.url} controls autoPlay={autoPlay} />}
      {side.audioId && audio === null && <span className="face-note">{t('mediaMissing')}</span>}
      {nothing && <span className="face-note">{empty}</span>}
    </div>
  )
}
