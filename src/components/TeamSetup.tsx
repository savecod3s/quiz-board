import { useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { useI18n } from '../i18n'
import { columnColor, COLUMN_COLORS, isPlayable, newId, roundClues } from '../model/game'
import type { Game, Session, Team } from '../model/types'
import { IconButton } from './ui'

const MAX_TEAMS = 8

export function TeamSetup({ game, saved, onResume, onStart }: {
  game: Game
  saved: Session | undefined
  onResume: () => void
  onStart: (teams: Team[]) => void
}) {
  const { t } = useI18n()
  const [teams, setTeams] = useState<Team[]>(() => {
    if (saved?.teams.length) return saved.teams.map((x) => ({ ...x, score: 0 }))
    return [0, 1].map((i) => ({ id: newId(), name: '', color: columnColor(i), score: 0 }))
  })
  const playable = game.rounds.flatMap(roundClues).some(isPlayable)
  const unfinished = saved && !saved.finished
  const edit = (id: string, patch: Partial<Team>) => setTeams(teams.map((x) => (x.id === id ? { ...x, ...patch } : x)))
  const nextColor = (color: string) => columnColor(COLUMN_COLORS.indexOf(color) + 1)
  const freeColor = () => COLUMN_COLORS.find((c) => !teams.some((x) => x.color === c)) ?? COLUMN_COLORS[0]!

  return (
    <main className="page setup">
      <Link className="link" to="/">{t('toStart')}</Link>
      <h1>{game.title || t('untitled')}</h1>
      {!playable ? (
        <>
          <p>{t('noPlayable')}</p>
          <Link className="btn" to={`/edit/${game.id}`}>{t('edit')}</Link>
        </>
      ) : (
        <>
          {unfinished && (
            <section className="resume">
              <p>{t('resumeText', { teams: saved.teams.map((x) => `${x.name} ${x.score}`).join(', ') })}</p>
              <button type="button" className="btn" onClick={onResume}>{t('resume')}</button>
            </section>
          )}
          <form onSubmit={(e) => {
            e.preventDefault()
            onStart(teams.map((x, i) => ({ ...x, name: x.name.trim() || t('teamN', { n: i + 1 }) })))
          }}>
            <h2>{unfinished ? t('startOver') : t('whoPlays')}</h2>
            <ul>
              {teams.map((team, i) => (
                <li key={team.id}>
                  <button type="button" className="swatch" style={{ '--tile': team.color } as CSSProperties} aria-label={t('teamColor')} title={t('teamColor')}
                    onClick={() => edit(team.id, { color: nextColor(team.color) })} />
                  <input aria-label={t('teamName')} placeholder={t('teamN', { n: i + 1 })} value={team.name} maxLength={30}
                    onChange={(e) => edit(team.id, { name: e.target.value })} />
                  <IconButton icon="cross" label={t('removeTeam', { name: team.name || t('teamN', { n: i + 1 }) })} disabled={teams.length === 1}
                    onClick={() => setTeams(teams.filter((x) => x.id !== team.id))} />
                </li>
              ))}
            </ul>
            <div className="row">
              <button type="submit" className={unfinished ? 'btn quiet' : 'btn'}>{t('start')}</button>
              <button type="button" className="link" disabled={teams.length >= MAX_TEAMS}
                onClick={() => setTeams([...teams, { id: newId(), name: '', color: freeColor(), score: 0 }])}>{t('addTeam')}</button>
            </div>
          </form>
          <p className="note">{t('keysHint')}</p>
        </>
      )}
    </main>
  )
}
