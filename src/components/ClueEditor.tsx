import { useId, useRef, useState, type CSSProperties } from 'react'
import { useI18n } from '../i18n'
import type { Clue, Side } from '../model/types'
import { addMedia } from '../storage/db'
import { MediaError, prepareAudio, prepareImage } from '../storage/prepareMedia'
import { ClueFace } from './ClueFace'
import { useMedia } from './media'
import { Icon, IconButton, Modal, NumberInput } from './ui'

type SideName = 'question' | 'answer'

export function ClueEditor({ clue, rowValue, category, color, onChange, onClose }: {
  clue: Clue
  rowValue: number
  category: string
  color: string
  onChange: (edit: (clue: Clue) => void) => void
  onClose: () => void
}) {
  const { t } = useI18n()
  const [active, setActive] = useState<SideName>('question')
  const valueId = useId()
  return (
    <Modal label={category} onClose={onClose} className="clue-modal">
      <header className="clue-head">
        <h2>{category}</h2>
        <IconButton icon="cross" label={t('close')} onClick={onClose} />
      </header>
      <div className="clue-columns">
        <div className="clue-sides">
          {(['question', 'answer'] as const).map((name) => (
            <SideEditor key={name} title={t(name)} side={clue[name]} autoFocus={name === 'question'}
              onActive={() => setActive(name)} onChange={(edit) => onChange((c) => edit(c[name]))} />
          ))}
        </div>
        <aside>
          <div className="preview-tabs" role="group" aria-label={t('preview')}>
            {(['question', 'answer'] as const).map((name) => (
              <button type="button" key={name} aria-pressed={active === name} onClick={() => setActive(name)}>{t(name)}</button>
            ))}
          </div>
          <div className="preview" style={{ '--tile': color } as CSSProperties}>
            <ClueFace key={active} side={clue[active]} empty={t('previewEmpty')} />
          </div>
          <div className="field">
            <label htmlFor={valueId}>{t('boxValue')}</label>
            <NumberInput id={valueId} value={clue.value} placeholder={String(rowValue)} onChange={(v) => onChange((c) => void (c.value = v))} />
            <small>{t('boxValueHint')}</small>
          </div>
          <label className="check">
            <input type="checkbox" checked={clue.dailyDouble} onChange={(e) => onChange((c) => void (c.dailyDouble = e.target.checked))} />
            {t('dailyDouble')}
          </label>
          <small>{t('dailyDoubleHint')}</small>
        </aside>
      </div>
      <div className="row end">
        <button type="button" className="btn" onClick={onClose}>{t('done')}</button>
      </div>
    </Modal>
  )
}

function SideEditor({ title, side, autoFocus, onActive, onChange }: {
  title: string
  side: Side
  autoFocus: boolean
  onActive: () => void
  onChange: (edit: (side: Side) => void) => void
}) {
  const { t } = useI18n()
  const [error, setError] = useState<string>()
  const [over, setOver] = useState(false)

  const add = async (file: File, kind: 'image' | 'audio' = file.type.startsWith('audio/') ? 'audio' : 'image') => {
    setError(undefined)
    onActive()
    try {
      const blob = await (kind === 'audio' ? prepareAudio(file) : prepareImage(file))
      const id = await addMedia(blob, file.name)
      onChange((s) => void (s[kind === 'audio' ? 'audioId' : 'imageId'] = id))
    } catch (e) {
      setError(t(e instanceof MediaError ? e.problem : 'storageFailed'))
    }
  }

  return (
    <fieldset
      className={over ? 'side over' : 'side'}
      onFocus={onActive}
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        const file = e.dataTransfer.files[0]
        if (file) void add(file)
      }}
      onPaste={(e) => {
        const file = [...e.clipboardData.files].find((f) => /^(image|audio)\//.test(f.type))
        if (!file) return
        e.preventDefault()
        void add(file)
      }}
    >
      <legend>{title}</legend>
      <textarea rows={3} aria-label={`${title}: ${t('text')}`} autoFocus={autoFocus} value={side.text}
        onChange={(e) => onChange((s) => void (s.text = e.target.value))} />
      <div className="row">
        <MediaSlot kind="image" id={side.imageId} onPick={(f) => void add(f, 'image')} onRemove={() => onChange((s) => void delete s.imageId)} />
        <MediaSlot kind="audio" id={side.audioId} onPick={(f) => void add(f, 'audio')} onRemove={() => onChange((s) => void delete s.audioId)} />
      </div>
      {error ? <p role="alert" className="message error">{error}</p> : <small>{t('dropHint')}</small>}
    </fieldset>
  )
}

function MediaSlot({ kind, id, onPick, onRemove }: {
  kind: 'image' | 'audio'
  id: string | undefined
  onPick: (file: File) => void
  onRemove: () => void
}) {
  const { t } = useI18n()
  const input = useRef<HTMLInputElement>(null)
  const media = useMedia(id)
  return (
    <div className="media-slot">
      {id && kind === 'image' && media && <img src={media.url} alt="" />}
      {id && <span className="media-name">{media === null ? t('mediaMissing') : media?.name || t(kind)}</span>}
      <button type="button" className={id ? 'link' : 'btn quiet small'} onClick={() => input.current!.click()}>
        {!id && <Icon name={kind} />}
        {id ? t('replace') : t(kind === 'image' ? 'addImage' : 'addAudio')}
      </button>
      {id && <button type="button" className="link" onClick={onRemove}>{t('remove')}</button>}
      <input ref={input} type="file" accept={`${kind}/*`} hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) onPick(file)
        }} />
    </div>
  )
}
