import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { EmptyState, ErrorState, LoadingState } from '../components/common'
import { LEAGUES } from '../constants/leagues'
import { toKoreanPlayerName } from '../constants/players'
import { ROUTES } from '../constants/routes'
import { toKoreanTeamName } from '../constants/teams'
import { formatKstDateTime } from '../utils/date'
import {
  buildPitchRows,
  fetchLineup,
  fixtureToLineupMatch,
  LineupFetchError,
  lineupSearch,
  readLineupSearch,
  shortPlayerName,
  type LineupMatch,
  type LineupPlayer,
  type LineupResult,
  type LineupTeam,
} from '../utils/lineup'
import { findNextMatch } from '../utils/nextMatch'
import { isFavoriteTeam, useSettings } from '../utils/settings'
import './LineupPage.css'

type MatchState =
  | { status: 'loading' }
  | { status: 'none' }
  | { status: 'error' }
  | { status: 'ready'; match: LineupMatch }

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; reason: string }
  | { status: 'done'; result: LineupResult; loadedAt: number }

const HOUR = 60 * 60 * 1000

function PlayerDot({ player, color }: { player: LineupPlayer; color: string }) {
  const name = toKoreanPlayerName(player.name)
  return (
    <li className="lineup-dot">
      <span className="lineup-dot-shirt" style={{ background: color }}>
        {player.jersey ?? ''}
        {player.subbedOut && (
          <span aria-label="교체되어 나감" className="lineup-dot-out" role="img">
            ↓
          </span>
        )}
      </span>
      <span className="lineup-dot-name">{shortPlayerName(name)}</span>
    </li>
  )
}

function shirtColor(team: LineupTeam): string {
  const raw = (team.color ?? '').replace('#', '')
  if (/^[0-9a-f]{6}$/i.test(raw) && !/^f{6}$/i.test(raw)) return `#${raw}`
  return team.side === 'home' ? '#193047' : '#b8452f'
}

function TeamLineup({ team }: { team: LineupTeam }) {
  const rows = useMemo(() => buildPitchRows(team.starters, team.formation), [team])
  const color = shirtColor(team)

  return (
    <div className="lineup-team">
      <div className="lineup-pitch" aria-label={`${toKoreanTeamName(team.name)} 선발 ${team.formation ?? ''}`}>
        <span aria-hidden="true" className="lineup-pitch-box lineup-pitch-box--top" />
        <span aria-hidden="true" className="lineup-pitch-circle" />
        <span aria-hidden="true" className="lineup-pitch-box lineup-pitch-box--bottom" />
        {[...rows].reverse().map((row, index) => (
          <ol className="lineup-row" key={index}>
            {row.map((player) => (
              <PlayerDot color={color} key={`${player.name}-${player.jersey ?? ''}`} player={player} />
            ))}
          </ol>
        ))}
      </div>

      <h2 className="lineup-subtitle">선발</h2>
      <ul className="lineup-list">
        {rows.flat().map((player) => (
          <li key={`s-${player.name}`}>
            <span className="lineup-number">{player.jersey ?? '-'}</span>
            <span className="lineup-name">{toKoreanPlayerName(player.name)}</span>
            {player.subbedOut && <span className="lineup-tag lineup-tag--out">교체 아웃</span>}
            <span className="lineup-pos">{player.position ?? ''}</span>
          </li>
        ))}
      </ul>

      {team.subs.length > 0 && (
        <>
          <h2 className="lineup-subtitle">교체 명단</h2>
          <ul className="lineup-list lineup-list--subs">
            {team.subs.map((player) => (
              <li key={`b-${player.name}`}>
                <span className="lineup-number">{player.jersey ?? '-'}</span>
                <span className="lineup-name">{toKoreanPlayerName(player.name)}</span>
                {player.subbedIn && <span className="lineup-tag lineup-tag--in">투입</span>}
                <span className="lineup-pos">{player.position && player.position !== 'SUB' ? player.position : ''}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

function LineupView({ search }: { search: string }) {
  const { settings } = useSettings()
  const favoriteTeam = settings.favoriteTeam
  const fromUrl = useMemo(() => readLineupSearch(search), [search])

  const [found, setFound] = useState<MatchState>({ status: 'loading' })
  const [load, setLoad] = useState<LoadState>({ status: 'loading' })
  const [refresh, setRefresh] = useState(0)
  const [chosenSide, setChosenSide] = useState<'home' | 'away' | null>(null)

  // 주소에 경기가 없으면 응원팀 다음 경기를 찾아요.
  useEffect(() => {
    if (fromUrl || !favoriteTeam) return
    let active = true
    findNextMatch(favoriteTeam)
      .then((fixture) => {
        if (!active) return
        setFound(fixture ? { status: 'ready', match: fixtureToLineupMatch(fixture) } : { status: 'none' })
      })
      .catch(() => {
        if (active) setFound({ status: 'error' })
      })
    return () => {
      active = false
    }
  }, [favoriteTeam, fromUrl])

  const matchState: MatchState = fromUrl
    ? { status: 'ready', match: fromUrl }
    : favoriteTeam
      ? found
      : { status: 'none' }
  const match = matchState.status === 'ready' ? matchState.match : null
  const matchKey = match ? lineupSearch(match) : ''

  useEffect(() => {
    const target = readLineupSearch(matchKey)
    if (!target) return
    const controller = new AbortController()
    fetchLineup(target, controller.signal)
      .then((result) => setLoad({ status: 'done', result, loadedAt: Date.now() }))
      .catch((error: unknown) => {
        if ((error as Error).name === 'AbortError') return
        setLoad({ status: 'error', reason: error instanceof LineupFetchError ? error.reason : 'network' })
      })
    return () => controller.abort()
  }, [matchKey, refresh])

  function reload() {
    setLoad((previous) => (previous.status === 'error' ? { status: 'loading' } : previous))
    setRefresh((value) => value + 1)
  }

  const kickoffMs = match ? Date.parse(match.kickoff) : Number.NaN
  const result = load.status === 'done' ? load.result : null
  const finished = result?.state === 'post'

  // 킥오프 2시간 전부터 경기 끝날 때까지 화면을 열어 두면 2분마다 새로 받아요(발표·교체 반영).
  useEffect(() => {
    if (!Number.isFinite(kickoffMs) || finished) return
    const timer = window.setInterval(() => {
      const now = Date.now()
      if (now > kickoffMs - 2 * HOUR && now < kickoffMs + 3 * HOUR) setRefresh((value) => value + 1)
    }, 2 * 60 * 1000)
    return () => window.clearInterval(timer)
  }, [kickoffMs, finished])

  if (matchState.status === 'none') {
    return (
      <section className="lineup-page">
        <EmptyState
          icon="📋"
          title={favoriteTeam ? `${favoriteTeam}의 다음 리그 경기를 찾지 못했어요` : '응원팀을 정하면 다음 경기 라인업을 바로 보여 드려요'}
          description="홈의 다음 경기 카드나 기록 상세에서도 라인업을 열 수 있어요."
          action={favoriteTeam ? undefined : { label: '응원팀 정하기', to: ROUTES.teamSettings }}
        />
      </section>
    )
  }

  if (matchState.status === 'error') {
    return (
      <section className="lineup-page">
        <ErrorState
          description="인터넷 연결을 확인하고 다시 시도해 주세요."
          onRetry={() => window.location.reload()}
          title="다음 경기를 찾지 못했어요"
        />
      </section>
    )
  }

  if (!match) {
    return (
      <section className="lineup-page">
        <LoadingState message="다음 경기를 찾고 있어요" />
      </section>
    )
  }

  const homeKo = toKoreanTeamName(match.home)
  const awayKo = toKoreanTeamName(match.away)
  const leagueName = LEAGUES.find((league) => league.id === match.competition)?.name ?? ''
  const announceAt = Number.isFinite(kickoffMs) ? new Date(kickoffMs - HOUR).toISOString() : null

  const defaultSide: 'home' | 'away' = favoriteTeam && isFavoriteTeam(match.away, favoriteTeam) ? 'away' : 'home'
  const side = chosenSide ?? defaultSide
  const team = result?.teams.find((item) => item.side === side) ?? result?.teams[0]

  let statusText = '경기 전'
  if (result?.state === 'in') statusText = `경기 중 ${result.clock ?? ''}`.trim()
  if (result?.state === 'post') statusText = '경기 끝'
  const showScore = result?.score && result.state !== 'pre'

  return (
    <section className="lineup-page">
      <header className="lineup-head">
        <p className="lineup-head-meta">
          <span>{leagueName}</span>
          <span>{Number.isFinite(kickoffMs) ? formatKstDateTime(match.kickoff) : ''}</span>
        </p>
        <p className="lineup-head-teams">
          <span>{homeKo}</span>
          <span className="lineup-head-score">
            {showScore ? `${result.score?.home ?? '-'} : ${result.score?.away ?? '-'}` : 'vs'}
          </span>
          <span>{awayKo}</span>
        </p>
        {result && <span className={`lineup-head-state lineup-head-state--${result.state}`}>{statusText}</span>}
      </header>

      {load.status === 'loading' && <LoadingState message="라인업을 불러오고 있어요" />}

      {load.status === 'error' && load.reason === 'not-found' && (
        <EmptyState
          icon="🔎"
          title="이 경기를 라인업 정보에서 찾지 못했어요"
          description="경기 날짜가 바뀌었거나 아직 일정이 안 올라왔을 수 있어요. 조금 뒤에 다시 봐 주세요."
          action={{ label: '다시 보기', onClick: reload }}
        />
      )}

      {load.status === 'error' && load.reason !== 'not-found' && (
        <ErrorState
          description="라인업 정보를 주는 곳에서 답이 없어요. 잠시 뒤 다시 시도해 주세요."
          onRetry={reload}
          title="라인업을 불러오지 못했어요"
        />
      )}

      {result && !result.announced && (
        <EmptyState
          icon="⏳"
          title="아직 라인업이 안 나왔어요"
          description={
            announceAt
              ? `보통 킥오프 1시간 전(${formatKstDateTime(announceAt)})쯤 나와요. 이 화면을 열어 두면 2분마다 다시 확인해요.`
              : '보통 킥오프 1시간 전쯤 나와요.'
          }
          action={{ label: '지금 다시 보기', onClick: reload }}
        />
      )}

      {result?.announced && team && (
        <>
          <div className="lineup-tabs" role="tablist" aria-label="팀 고르기">
            {result.teams.map((item) => (
              <button
                aria-selected={item.side === team.side}
                className="lineup-tab"
                key={item.side}
                onClick={() => setChosenSide(item.side)}
                role="tab"
                type="button"
              >
                <span className="lineup-tab-name">
                  {favoriteTeam && isFavoriteTeam(item.side === 'home' ? match.home : match.away, favoriteTeam) ? '⭐ ' : ''}
                  {item.side === 'home' ? homeKo : awayKo}
                </span>
                {item.formation && <span className="lineup-tab-formation">{item.formation}</span>}
              </button>
            ))}
          </div>
          <TeamLineup key={team.side} team={team} />
        </>
      )}

      {load.status === 'done' && (
        <p className="lineup-source">
          라인업: ESPN · {new Date(load.loadedAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}에 받음
        </p>
      )}
    </section>
  )
}

/** 다른 경기로 옮기면 화면을 새로 그려요(앞 경기 라인업이 남지 않게). */
function LineupPage() {
  const location = useLocation()
  return <LineupView key={location.search} search={location.search} />
}

export default LineupPage
