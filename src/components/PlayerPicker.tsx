import { useEffect, useState } from 'react'
import {
  getTeamPlayers,
  searchPlayer,
  smallPhoto,
  type PlayerCardData,
} from '../api/players'
import { EPL_TEAM_IDS, normalizeName, toKoreanPlayerName, toSearchablePlayerName } from '../constants/players'
import { toKoreanTeamName } from '../constants/teams'
import './PlayerPicker.css'

const EPL_TEAMS = Object.keys(EPL_TEAM_IDS)
const AVATAR_COLORS = ['#ffe08a', '#c9ecff', '#d4f5e7', '#ffd6d6', '#e6dcff', '#ffe3c2']

interface PlayerPickerProps {
  /** 먼저 보여 줄 팀(영어 이름). 응원팀·그 라운드 내 경기 팀 */
  suggestedTeams: { team: string; label: string }[]
  /** 지금 입력칸에 적힌 이름 */
  value: string
  onPick: (name: string, photo?: string) => void
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/)
  if (/[가-힣]/.test(name)) return name.trim().slice(0, 1)
  return parts.length > 1
    ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
    : name.slice(0, 2).toUpperCase()
}

export function PlayerFace({
  name,
  photo,
  size = 64,
}: {
  name: string
  photo?: string
  size?: number
}) {
  const [failed, setFailed] = useState<{ photo?: string; step: number }>({ step: 0 })
  const step = failed.photo === photo ? failed.step : 0
  const color = AVATAR_COLORS[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % AVATAR_COLORS.length]
  const src = photo ? (step === 0 ? smallPhoto(photo) : step === 1 ? photo : undefined) : undefined
  return (
    <span
      aria-hidden="true"
      className="player-face"
      style={{ width: size, height: size, background: color, fontSize: size * 0.34 }}
    >
      {src ? (
        <img alt="" loading="lazy" onError={() => setFailed({ photo, step: step + 1 })} src={src} />
      ) : (
        initials(name)
      )}
    </span>
  )
}

function isSame(player: PlayerCardData, value: string): boolean {
  const target = normalizeName(value)
  if (!target) return false
  return normalizeName(player.name) === target || normalizeName(toKoreanPlayerName(player.name)) === target
}

function PlayerPicker({ suggestedTeams, value, onPick }: PlayerPickerProps) {
  const [chosenTeam, setTeam] = useState<string | null>(null)
  const team = chosenTeam ?? suggestedTeams[0]?.team ?? null
  const [result, setResult] = useState<{
    team: string
    players: PlayerCardData[]
    failed: boolean
  } | null>(null)
  const [found, setFound] = useState<PlayerCardData | null>(null)
  const [searching, setSearching] = useState<{ query: string; state: 'loading' | 'none' } | null>(null)

  useEffect(() => {
    if (!team) return
    let active = true
    getTeamPlayers(team)
      .then((list) => {
        if (active) setResult({ team, players: list, failed: false })
      })
      .catch(() => {
        if (active) setResult({ team, players: [], failed: true })
      })
    return () => {
      active = false
    }
  }, [team])

  const loaded = result && result.team === team ? result : null
  const status: 'loading' | 'error' | 'idle' = !loaded ? 'loading' : loaded.failed ? 'error' : 'idle'
  const players = loaded?.players ?? []

  const suggestedSet = new Set(suggestedTeams.map((item) => item.team))
  const teamChips = [
    ...suggestedTeams,
    ...EPL_TEAMS.filter((name) => !suggestedSet.has(name)).map((name) => ({ team: name, label: '' })),
  ]
  const typed = value.trim()
  const matchesList = players.some((player) => isSame(player, typed)) || (found ? isSame(found, typed) : false)

  const searchState = searching && searching.query === typed ? searching.state : 'idle'

  async function findTyped() {
    const query = typed
    setSearching({ query, state: 'loading' })
    try {
      const player = await searchPlayer(toSearchablePlayerName(query))
      if (player) {
        setFound(player)
        setSearching(null)
        onPick(toKoreanPlayerName(player.name), player.photo)
      } else setSearching({ query, state: 'none' })
    } catch {
      setSearching({ query, state: 'none' })
    }
  }

  function renderCard(player: PlayerCardData) {
    const korean = toKoreanPlayerName(player.name)
    const selected = isSame(player, typed)
    return (
      <li key={player.id}>
        <button
          aria-pressed={selected}
          className="player-card"
          onClick={() => onPick(korean, player.photo)}
          type="button"
        >
          <PlayerFace name={player.name} photo={player.photo} size={52} />
          <span className="player-card-name">{korean}</span>
          {(player.number || player.position) && (
            <small>{player.number ? `${player.number}번` : player.position}</small>
          )}
        </button>
      </li>
    )
  }

  return (
    <div className="player-picker">
      <p className="player-picker-hint">얼굴을 누르면 골라져요</p>
      <div className="player-teams" role="tablist" aria-label="팀 고르기">
        {teamChips.map((chip) => (
          <button
            aria-selected={team === chip.team}
            className="player-team"
            key={chip.team}
            onClick={() => setTeam(chip.team)}
            role="tab"
            type="button"
          >
            {chip.label && <span className="player-team-tag">{chip.label}</span>}
            {toKoreanTeamName(chip.team)}
          </button>
        ))}
      </div>

      {found && !players.some((player) => player.id === found.id) && (
        <ul className="player-grid player-grid--found" aria-label="찾은 선수">
          {renderCard(found)}
        </ul>
      )}

      {team && status === 'loading' && <p className="player-picker-note">선수 얼굴 불러오는 중…</p>}
      {team && status === 'error' && (
        <p className="player-picker-note">선수 목록을 못 불러왔어요. 이름은 위에 직접 적을 수 있어요.</p>
      )}
      {team && status === 'idle' && players.length === 0 && (
        <p className="player-picker-note">이 팀 선수 사진이 아직 없어요.</p>
      )}
      {players.length > 0 && status === 'idle' && (
        <ul className="player-grid" aria-label={`${toKoreanTeamName(team ?? '')} 선수`}>
          {players.map(renderCard)}
        </ul>
      )}

      <div className="player-picker-more">
        {typed && !matchesList ? (
          <button disabled={searchState === 'loading'} onClick={findTyped} type="button">
            {searchState === 'loading' ? '찾는 중…' : `🔍 '${typed}' 얼굴 찾기`}
          </button>
        ) : null}
        <small>
          {searchState === 'none'
            ? '사진을 못 찾았어요. 영어 이름(예: Bukayo Saka)으로 적어 보거나 그대로 적어 두세요.'
            : '무료 자료라 팀마다 10명만 나와요. 없는 선수는 위에 이름을 적고 얼굴 찾기를 눌러요.'}
        </small>
      </div>
    </div>
  )
}

export default PlayerPicker
