import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useI18n } from '../i18n'

const paths = {
  plus: 'M12 5v14M5 12h14',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  image: 'M4 5h16v14H4zM4 16l5-5 5 5 2-2 4 4M15.5 9.5h.01',
  audio: 'M9 18V6l11-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  check: 'M5 13l5 5L20 7',
  cross: 'M6 6l12 12M18 6L6 18',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  sound: 'M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11',
  muted: 'M4 9v6h4l5 4V5L8 9zM17 9.5l5 5M22 9.5l-5 5',
  full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  star: 'M12 3l2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2l-5.6 3.1 1.2-6.3L3 9.6l6.3-.8z',
}
export type IconName = keyof typeof paths

export const Icon = ({ name }: { name: IconName }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d={paths[name]} />
  </svg>
)

export function IconButton({ icon, label, onClick, disabled, className = '' }: {
  icon: IconName
  label: string
  onClick: () => void
  disabled?: boolean
  className?: string
}) {
  return (
    <button type="button" className={`icon-btn ${className}`} aria-label={label} title={label} onClick={onClick} disabled={disabled}>
      <Icon name={icon} />
    </button>
  )
}

/** A modal on the native dialog element, which handles focus and Escape. */
export function Modal({ label, onClose, className = '', children }: {
  label: string
  onClose: () => void
  className?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    if (!dialog.open) dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={`modal ${className}`}
      aria-label={label}
      onCancel={(e) => {
        // A cancelled file picker inside the dialog also sends this event.
        if (e.target !== e.currentTarget) return
        e.preventDefault()
        onClose()
      }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="modal-body">{children}</div>
    </dialog>
  )
}

interface Question {
  title: string
  text: string
  action: string
}
const ConfirmContext = createContext<(q: Question) => Promise<boolean>>(async () => false)
export const useConfirm = () => useContext(ConfirmContext)

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n()
  const [pending, setPending] = useState<Question & { resolve: (ok: boolean) => void }>()
  const confirm = useCallback((q: Question) => new Promise<boolean>((resolve) => setPending({ ...q, resolve })), [])
  const answer = (ok: boolean) => {
    pending?.resolve(ok)
    setPending(undefined)
  }
  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {pending && (
        <Modal label={pending.title} onClose={() => answer(false)} className="confirm">
          <h2>{pending.title}</h2>
          <p>{pending.text}</p>
          <div className="row end">
            <button type="button" className="btn quiet" onClick={() => answer(false)}>{t('cancel')}</button>
            <button type="button" className="btn" onClick={() => answer(true)}>{pending.action}</button>
          </div>
        </Modal>
      )}
    </ConfirmContext.Provider>
  )
}

export function LanguageSwitch() {
  const { lang, setLang, t } = useI18n()
  return (
    <div className="lang" role="group" aria-label={t('language')}>
      <button type="button" lang="en" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>English</button>
      <button type="button" lang="sv" aria-pressed={lang === 'sv'} onClick={() => setLang('sv')}>Svenska</button>
    </div>
  )
}

/** Number field that lets the user clear and retype, and reports only real numbers. */
export function NumberInput({ value, onChange, min = 0, max = 1_000_000, ...rest }: {
  value: number | null
  onChange: (value: number | null) => void
  min?: number
  max?: number
  id?: string
  placeholder?: string
  'aria-label'?: string
}) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <input
      {...rest}
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      value={draft ?? value ?? ''}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        setDraft(e.target.value)
        const n = e.target.valueAsNumber
        onChange(Number.isNaN(n) ? null : Math.min(max, Math.max(min, Math.round(n))))
      }}
      onBlur={() => setDraft(null)}
    />
  )
}
