import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ROUTES } from '../constants/routes'
import { toKoreanTeamName } from '../constants/teams'
import type { Fixture } from '../types'
import { formatKstDateTime } from '../utils/date'
import {
  ALERT_MINUTES_BEFORE,
  getAlertEventId,
  isNotificationSupported,
  requestAlertPermission,
  setAlertEventId,
  showMatchNotification,
} from '../utils/matchAlert'
import { fixtureToLineupMatch, lineupSearch } from '../utils/lineup'
import { findNextMatch, getKickoffTimestamp } from '../utils/nextMatch'
import { isFavoriteTeam } from '../utils/settings'

interface NextMatchCardProps {
  team: string
}

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'done'; fixture: Fixture | null }

function splitDuration(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000))
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  }
}

const pad = (value: number) => String(value).padStart(2, '0')

function NextMatchCard({ team }: NextMatchCardProps) {
  const [state, setState] = useState<LoadState>({ status: 'loading' })
  const [retry, setRetry] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const [alertId, setAlertId] = useState(getAlertEventId)
  const [alertMessage, setAlertMessage] = useState('')

  useEffect(() => {
    let active = true
    findNextMatch(team)
      .then((fixture) => {
        if (active) setState({ status: 'done', fixture })
      })
      .catch(() => {
        if (active) setState({ status: 'error' })
      })
    return () => {
      active = false
    }
  }, [team, retry])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const fixture = state.status === 'done' ? state.fixture : null
  const kickoff = fixture ? getKickoffTimestamp(fixture) : 0
  const alertOn = Boolean(fixture && alertId === fixture.eventId)

  // 알림 예약: 앱(탭)이 열려 있는 동안 킥오프 30분 전에 알려 줘요.
  useEffect(() => {
    if (!fixture || !alertOn) return
    const alertAt = kickoff - ALERT_MINUTES_BEFORE * 60 * 1000
    const delay = alertAt - Date.now()
    if (delay < -ALERT_MINUTES_BEFORE * 60 * 1000) return
    const timer = window.setTimeout(
      () => {
        void showMatchNotification(fixture, Math.max(0, Math.round((kickoff - Date.now()) / 60000)))
      },
      Math.max(0, Math.min(delay, 2_147_000_000)),
    )
    return () => window.clearTimeout(timer)
  }, [alertOn, fixture, kickoff])

  if (state.status === 'loading') {
    return (
      <section className="next-match next-match--quiet" aria-live="polite">
        <p>⏳ {team} 다음 경기를 찾고 있어요…</p>
      </section>
    )
  }

  if (state.status === 'error') {
    return (
      <section className="next-match next-match--quiet">
        <p>다음 경기 정보를 불러오지 못했어요.</p>
        <button className="next-match-link" onClick={() => {
          setState({ status: 'loading' })
          setRetry((value) => value + 1)
        }} type="button">
          다시 시도
        </button>
      </section>
    )
  }

  if (!fixture) {
    return (
      <section className="next-match next-match--quiet">
        <p>📅 {team}의 다음 리그 경기 일정이 아직 없어요.</p>
      </section>
    )
  }

  const left = splitDuration(kickoff - now)
  const started = kickoff <= now
  const isHome = isFavoriteTeam(fixture.homeTeam, team)
  const opponent = toKoreanTeamName(isHome ? fixture.awayTeam : fixture.homeTeam)

  async function toggleAlert() {
    if (!fixture) return
    if (alertOn) {
      setAlertEventId(null)
      setAlertId(null)
      setAlertMessage('알림을 껐어요.')
      return
    }
    const granted = await requestAlertPermission()
    if (!granted) {
      setAlertMessage('브라우저에서 알림이 막혀 있어요. 주소창 옆 설정에서 알림을 허용해 주세요.')
      return
    }
    setAlertEventId(fixture.eventId)
    setAlertId(fixture.eventId)
    setAlertMessage(`킥오프 ${ALERT_MINUTES_BEFORE}분 전에 알려 드릴게요. 매치데이가 열려 있어야 알림이 와요.`)
  }

  return (
    <section className="next-match" aria-label={`${team} 다음 경기`}>
      <div className="next-match-head">
        <span className="next-match-label">다음 경기 · R{fixture.round}</span>
        <span className="next-match-when">
          {fixture.kickoffUtc ? formatKstDateTime(fixture.kickoffUtc) : fixture.matchDateKst}
        </span>
      </div>
      <p className="next-match-teams">
        <span>⭐ {team}</span>
        <span className="next-match-vs">{isHome ? 'vs' : '@'}</span>
        <span>{opponent}</span>
        <span className="next-match-side">{isHome ? '홈' : '원정'}</span>
      </p>
      {started ? (
        <p className="next-match-live">⚽ 경기 중이에요! 끝나면 기록해요.</p>
      ) : (
        <ol className="next-match-countdown" aria-label="킥오프까지 남은 시간">
          <li><span>{left.days}</span><small>일</small></li>
          <li><span>{pad(left.hours)}</span><small>시간</small></li>
          <li><span>{pad(left.minutes)}</span><small>분</small></li>
          <li><span>{pad(left.seconds)}</span><small>초</small></li>
        </ol>
      )}
      <div className="next-match-actions">
        <Link className="next-match-link" to={`${ROUTES.lineup}${lineupSearch(fixtureToLineupMatch(fixture))}`}>
          📋 라인업 보기
        </Link>
        {isNotificationSupported() && !started && (
          <button
            aria-pressed={alertOn}
            className="next-match-alert"
            onClick={() => void toggleAlert()}
            type="button"
          >
            {alertOn ? `🔔 킥오프 ${ALERT_MINUTES_BEFORE}분 전 알림 켜짐` : `🔕 킥오프 ${ALERT_MINUTES_BEFORE}분 전 알림 받기`}
          </button>
        )}
      </div>
      {alertMessage && (
        <p className="next-match-note" role="status">
          {alertMessage}
        </p>
      )}
    </section>
  )
}

export default NextMatchCard
