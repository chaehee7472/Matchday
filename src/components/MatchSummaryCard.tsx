import { useState } from 'react'
import { toKoreanTeamName } from '../constants/teams'
import type { Fixture } from '../types'
import { toKstDayjs } from '../utils/date'
import './MatchSummaryCard.css'

interface MatchSummaryCardProps {
  fixture: Fixture
  recorded?: boolean
  onSelect?: () => void
}

interface TeamBadgeProps {
  name: string
  badge?: string
}

function TeamBadge({ name, badge }: TeamBadgeProps) {
  const [failed, setFailed] = useState(false)

  if (!badge || failed) {
    return (
      <span aria-hidden="true" className="match-summary-team-initial">
        {name.trim().charAt(0)}
      </span>
    )
  }

  return (
    <img
      alt=""
      aria-hidden="true"
      className="match-summary-team-badge"
      loading="lazy"
      onError={() => setFailed(true)}
      src={badge}
    />
  )
}

function getStatusLabel(fixture: Fixture): string {
  switch (fixture.status) {
    case 'finished':
      return '종료'
    case 'postponed':
      return '연기'
    case 'scheduled':
      return '예정'
    case 'unknown':
      return '상태 확인'
  }
}

function getMatchDateTime(fixture: Fixture): string {
  const date = fixture.kickoffUtc
    ? toKstDayjs(fixture.kickoffUtc)
    : toKstDayjs(`${fixture.matchDateKst}T00:00:00+09:00`)
  const dateLabel = date.locale('ko').format('MM/DD(dd)')
  return fixture.kickoffTimeKst
    ? `${dateLabel} ${fixture.kickoffTimeKst}`
    : dateLabel
}

function getCenterText(fixture: Fixture): string {
  if (fixture.homeScore !== null || fixture.awayScore !== null) {
    return `${fixture.homeScore ?? '-'} - ${fixture.awayScore ?? '-'}`
  }
  if (fixture.status === 'postponed') return '연기'
  if (fixture.status === 'finished') return '- -'
  return 'VS'
}

function MatchSummaryCard({
  fixture,
  recorded = false,
  onSelect,
}: MatchSummaryCardProps) {
  const homeTeamKo = toKoreanTeamName(fixture.homeTeam)
  const awayTeamKo = toKoreanTeamName(fixture.awayTeam)
  const content = (
    <>
      <span className="match-summary-meta">
        <span>
          {getMatchDateTime(fixture)} · {getStatusLabel(fixture)}
        </span>
        {recorded && <span className="match-summary-recorded">기록함</span>}
      </span>
      <span className="match-summary-scoreboard">
        <span className="match-summary-team match-summary-team--home">
          <TeamBadge
            badge={fixture.homeBadge}
            name={homeTeamKo}
          />
          <span
            aria-label="홈"
            className="match-summary-side-indicator"
            role="img"
          >
            🏟️
          </span>
          <span className="match-summary-team-name">{homeTeamKo}</span>
        </span>
        <strong className="match-summary-center">
          {getCenterText(fixture)}
        </strong>
        <span className="match-summary-team match-summary-team--away">
          <span className="match-summary-team-name">{awayTeamKo}</span>
          <span
            aria-label="원정"
            className="match-summary-side-indicator"
            role="img"
          >
            ✈️
          </span>
          <TeamBadge
            badge={fixture.awayBadge}
            name={awayTeamKo}
          />
        </span>
      </span>
    </>
  )

  if (onSelect) {
    return (
      <button
        aria-label={`${homeTeamKo} 대 ${awayTeamKo}, ${getCenterText(fixture)}`}
        className="match-summary-card match-summary-card--button"
        onClick={onSelect}
        type="button"
      >
        {content}
      </button>
    )
  }

  return <article className="match-summary-card">{content}</article>
}

export default MatchSummaryCard
