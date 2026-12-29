import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ClueEditor } from '../components/ClueEditor'
import { Icon, IconButton, NumberInput, useConfirm } from '../components/ui'
import { useI18n } from '../i18n'
import {
  clueStatus, clueValue, columnColor, doubledRound, MAX_CATEGORIES, MAX_ROWS, newCategory, newClue, newRound, sideFilled,
} from '../model/game'
import type { Game, Round } from '../model/types'
import { getGame, saveGame } from '../storage/db'
import { exportGame } from '../storage/transfer'

type SaveState = 'saved' | 'saving' | 'failed'

/** Loads a game and saves every change shortly after it is made. */
function useGame(id: string) {
  const [game, setGame] = useState<Game | null>()
  const [state, setState] = useState<SaveState>('saved')
  // Always the newest version, so that slow work such as an upload never edits an old copy.
  const latest = useRef<Game>(undefined)
  const pending = useRef<Game>(undefined)

  useEffect(() => {
    getGame(id)
      .then((g) => {
        latest.current = g
        setGame(g ?? null)
      })
      .catch(() => setGame(null))
  }, [id])

  const flush = useCallback(async () => {
    const unsaved = pending.current
    if (!unsaved) return
    pending.current = undefined
    try {
      await saveGame(unsaved)
      if (!pending.current) setState('saved')
    } catch {
      pending.current ??= unsaved
      setState('failed')
    }
  }, [])

  useEffect(() => {
    if (!pending.current) return
    const timer = setTimeout(flush, 250)
    return () => clearTimeout(timer)
  }, [game, flush])

  useEffect(() => {
    const save = () => void flush()
    addEventListener('pagehide', save)
    return () => {
      removeEventListener('pagehide', save)
      save()
    }
  }, [flush])

  const apply = useCallback((edit: (draft: Game) => void) => {
    if (!latest.current) return
    const draft = structuredClone(latest.current)
    edit(draft)
    latest.current = draft
    pending.current = draft
    setState('saving')
    setGame(draft)
  }, [])

  const change = useCallback(
    (edit: (draft: Game) => void) =>
      apply((draft) => {
        edit(draft)
        draft.updatedAt = Date.now()
      }),
    [apply],
  )

  const backup = async () => {
    await flush()
    if (!latest.current) return
    try {
      const { lastExportedAt } = await exportGame(latest.current)
      apply((draft) => void (draft.lastExportedAt = lastExportedAt))
    } catch {
      setState('failed')
    }
  }
  return { game, change, state, backup }
}

export function Editor() {
  const { id = '' } = useParams()
  const { t } = useI18n()
  const confirm = useConfirm()
  const { game, change, state, backup } = useGame(id)
  const [roundId, setRoundId] = useState<string>()
  const [open, setOpen] = useState<{ category: number; row: number }>()

  useEffect(() => {
    if (game) document.title = game.title || t('untitled')
  }, [game, t])

  if (game === undefined) return <main className="page">{t('loading')}</main>
  if (game === null) {
    return (
      <main className="page">
        <p className="message error">{t('notFound')}</p>
        <Link className="btn" to="/">{t('toStart')}</Link>
      </main>
    )
  }

  const index = Math.max(0, game.rounds.findIndex((r) => r.id === roundId))
  const round = game.rounds[index]!
  const editRound = (edit: (r: Round) => void) => change((g) => edit(g.rounds[index]!))
  const hasContent = (clues: Round['categories'][number]['clues']) => clues.some((c) => clueStatus(c) !== 'empty')

  const addRound = (made: Round) => {
    change((g) => void g.rounds.splice(index + 1, 0, made))
    setRoundId(made.id)
  }
  const moveRound = (by: number) => {
    setRoundId(round.id)
    change((g) => {
      const [moved] = g.rounds.splice(index, 1)
      g.rounds.splice(index + by, 0, moved!)
    })
  }
  const deleteRound = async () => {
    const dirty = round.categories.some((c) => c.name || hasContent(c.clues))
    if (dirty && !(await confirm({ title: t('deleteRoundTitle', { name: round.name }), text: t('deleteRoundText'), action: t('delete') }))) return
    setRoundId(game.rounds[index === 0 ? 1 : index - 1]!.id)
    change((g) => void (g.rounds = g.rounds.filter((r) => r.id !== round.id)))
  }
  const deleteCategory = async (column: number) => {
    const c = round.categories[column]!
    const name = c.name || t('categoryN', { n: column + 1 })
    if (hasContent(c.clues) && !(await confirm({ title: t('deleteCategoryTitle', { name }), text: t('deleteCategoryText'), action: t('delete') }))) return
    editRound((r) => void r.categories.splice(column, 1))
  }
  const moveCategory = (column: number, by: number) =>
    editRound((r) => {
      const [moved] = r.categories.splice(column, 1)
      r.categories.splice(column + by, 0, moved!)
    })
  const addRow = () =>
    editRound((r) => {
      const last = r.values.at(-1) ?? 0
      r.values.push(last + (last - (r.values.at(-2) ?? 0)))
      r.categories.forEach((c) => c.clues.push(newClue()))
    })
  const deleteRow = async (row: number) => {
    if (hasContent(round.categories.map((c) => c.clues[row]!)) &&
      !(await confirm({ title: t('deleteRowTitle', { value: round.values[row]! }), text: t('deleteRowText'), action: t('delete') }))) return
    editRound((r) => {
      r.values.splice(row, 1)
      r.categories.forEach((c) => c.clues.splice(row, 1))
    })
  }

  const editing = open && round.categories[open.category]?.clues[open.row]
  return (
    <main className="page editor">
      <header className="editor-head">
        <Link className="link" to="/">{t('toStart')}</Link>
        <span role="status" className={state === 'failed' ? 'message error' : 'save-state'}>
          {t(state === 'failed' ? 'storageFailed' : state)}
        </span>
        <button type="button" className="btn quiet" onClick={() => void backup()}>{t('export')}</button>
        <Link className="btn" to={`/play/${game.id}`}>{t('play')}</Link>
      </header>

      <div className="settings">
        <label className="grow">
          {t('gameTitle')}
          <input className="title-input" value={game.title} placeholder={t('untitled')} autoFocus={!game.title}
            onChange={(e) => change((g) => void (g.title = e.target.value))} />
        </label>
        <label>
          {t('timer')}
          <NumberInput value={game.settings.timerSeconds} max={600}
            onChange={(v) => change((g) => void (g.settings.timerSeconds = v ?? 0))} />
          <small>{t('timerHint')}</small>
        </label>
        <label className="check">
          <input type="checkbox" checked={game.settings.sound}
            onChange={(e) => change((g) => void (g.settings.sound = e.target.checked))} />
          {t('soundEffects')}
        </label>
      </div>

      <nav className="rounds">
        {game.rounds.map((r) => (
          <button type="button" key={r.id} aria-current={r.id === round.id || undefined} onClick={() => setRoundId(r.id)}>
            {r.name || '…'}
          </button>
        ))}
        <button type="button" className="link" onClick={() => addRound(newRound(t('roundName', { n: game.rounds.length + 1 }), (index + 2) * 100))}>
          {t('addRound')}
        </button>
      </nav>

      <div className="round-tools">
        <input aria-label={t('roundNameLabel')} value={round.name} onChange={(e) => editRound((r) => void (r.name = e.target.value))} />
        <IconButton icon="left" label={t('moveLeft')} disabled={index === 0} onClick={() => moveRound(-1)} />
        <IconButton icon="right" label={t('moveRight')} disabled={index === game.rounds.length - 1} onClick={() => moveRound(1)} />
        <button type="button" className="link" onClick={() => addRound(doubledRound(round, t('roundName', { n: game.rounds.length + 1 })))}>
          {t('doubleRound')}
        </button>
        {game.rounds.length > 1 && (
          <button type="button" className="link" onClick={() => void deleteRound()}>{t('deleteRound')}</button>
        )}
      </div>

      <div className="grid-scroll">
        <div className="edit-grid" style={{ '--columns': round.categories.length } as CSSProperties}>
          <span />
          {round.categories.map((c, column) => (
            <div key={c.id} className="edit-category" style={{ '--tile': columnColor(column) } as CSSProperties}>
              <textarea rows={2} aria-label={t('category')} placeholder={t('categoryN', { n: column + 1 })} value={c.name}
                onChange={(e) => editRound((r) => void (r.categories[column]!.name = e.target.value.replace(/\n/g, ' ')))} />
              <div>
                <IconButton icon="left" label={t('moveLeft')} disabled={column === 0} onClick={() => moveCategory(column, -1)} />
                <IconButton icon="trash" label={t('deleteCategory')} disabled={round.categories.length === 1} onClick={() => void deleteCategory(column)} />
                <IconButton icon="right" label={t('moveRight')} disabled={column === round.categories.length - 1} onClick={() => moveCategory(column, 1)} />
              </div>
            </div>
          ))}
          {round.values.map((value, row) => (
            <div key={row} className="edit-row">
              <div className="row-tools">
                <NumberInput aria-label={t('rowValue')} value={value} onChange={(v) => editRound((r) => void (r.values[row] = v ?? 0))} />
                <IconButton icon="trash" label={t('deleteRow')} disabled={round.values.length === 1} onClick={() => void deleteRow(row)} />
              </div>
              {round.categories.map((c, column) => {
                const clue = c.clues[row]!
                const status = clueStatus(clue)
                const points = clueValue(round, clue, row)
                const media = [clue.question, clue.answer]
                return (
                  <button type="button" key={clue.id} className={`edit-tile ${status}`} style={{ '--tile': columnColor(column) } as CSSProperties}
                    aria-label={t('editBox', { category: c.name || t('categoryN', { n: column + 1 }), value: points })}
                    onClick={() => setOpen({ category: column, row })}>
                    <strong>
                      {points}
                      <span>
                        {clue.dailyDouble && <Icon name="star" />}
                        {media.some((s) => s.imageId) && <Icon name="image" />}
                        {media.some((s) => s.audioId) && <Icon name="audio" />}
                      </span>
                    </strong>
                    <span className="excerpt">
                      {status === 'empty' ? t('boxEmpty') : !sideFilled(clue.question) ? t('boxNoQuestion') : clue.question.text}
                    </span>
                    {status === 'partial' && sideFilled(clue.question) && <em>{t('boxNoAnswer')}</em>}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="row">
        <button type="button" className="btn quiet" disabled={round.categories.length >= MAX_CATEGORIES}
          onClick={() => editRound((r) => void r.categories.push(newCategory(r.values.length)))}>{t('addCategory')}</button>
        <button type="button" className="btn quiet" disabled={round.values.length >= MAX_ROWS} onClick={addRow}>{t('addRow')}</button>
      </div>

      {open && editing && (
        <ClueEditor
          clue={editing}
          rowValue={round.values[open.row]!}
          category={round.categories[open.category]!.name || t('categoryN', { n: open.category + 1 })}
          color={columnColor(open.category)}
          onChange={(edit) => editRound((r) => edit(r.categories[open.category]!.clues[open.row]!))}
          onClose={() => setOpen(undefined)}
        />
      )}
    </main>
  )
}
