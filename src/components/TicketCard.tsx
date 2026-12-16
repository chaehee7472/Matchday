import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { ROUTES } from '../constants/routes'
import { getCompetitionColor } from '../constants/competitionColors'
import { toKoreanTeamName } from '../constants/teams'
import { usePhotoUrls } from '../hooks/usePhotoUrls'
import type { MatchRecord } from '../types'
import {
  formatRecordDateTime,
  getCompetitionName,
  getCompetitionShortName,
} from '../utils/recordList'
import { isDawnRecord } from '../utils/records'
import { isDemoRecord } from '../utils/demoData'
import { VENUES } from '../data'
import type { CompetitionId } from '../types'
import { isFavoriteTeam, useSettings } from '../utils/settings'
import './TicketCard.css'

interface TicketCardProps {
  record: MatchRecord
  /** 홈처럼 작게 보여 줄 때 */
  compact?: boolean
}

/** 티켓 윗줄에 쓰는 영어 대회 이름 */
const COMPETITION_EN: Record<CompetitionId, string> = {
  EPL: 'PREMIER LEAGUE',
  LALIGA: 'LA LIGA',
  SERIEA: 'SERIE A',
  BUNDESLIGA: 'BUNDESLIGA',
  UCL: 'CHAMPIONS LEAGUE',
  UEL: 'EUROPA LEAGUE',
  FACUP: 'FA CUP',
  EFLCUP: 'EFL CUP',
}

function seasonLabel(season: string): string {
  const match = season.match(/^20(\d\d)-20(\d\d)$/)
  return match ? `${match[1]}/${match[2]} 시즌` : season
}

function TicketCard({ record, compact = false }: TicketCardProps) {
  const color = getCompetitionColor(record.competition)
  const { settings } = useSettings()
  const favHome = isFavoriteTeam(record.homeTeam, settings.favoriteTeam)
  const favAway = isFavoriteTeam(record.awayTeam, settings.favoriteTeam)
  const dawn = isDawnRecord(record)
  const coverId = record.photoIds[0]
  const photoUrls = usePhotoUrls(coverId ? [coverId] : [])
  const coverUrl = coverId ? photoUrls[coverId] : undefined
  const homeName = toKoreanTeamName(record.homeTeam)
  const awayName = toKoreanTeamName(record.awayTeam)
  const hasScore =
    record.homeScore !== undefined || record.awayScore !== undefined
  const style = {
    '--ticket-color': color.background,
    '--ticket-color-text': color.text,
  } as CSSProperties

  const venue = record.venueId
    ? VENUES.find((item) => item.id === record.venueId)
    : undefined
  const watchLabel = `${dawn ? '새벽 ' : ''}${record.watchType === 'home' ? '집관' : '단관'}`
  const place = venue ? `${venue.name} · ${watchLabel}` : watchLabel
  const day = record.matchDate.slice(8, 10)

  return (
    <Link
      aria-label={`${homeName} 대 ${awayName}, ${record.title}, 별점 ${record.rating}점`}
      className={compact ? 'ticket-card ticket-card--compact' : 'ticket-card'}
      style={style}
      to={ROUTES.recordDetail.replace(':id', record.id)}
    >
      <span className="ticket-body">
        <span className="ticket-head">
          <span className="ticket-head-text">
            <span className="ticket-league">
              <span className="ticket-league-dot" aria-hidden="true" />
              {COMPETITION_EN[record.competition] ?? getCompetitionShortName(record.competition)}
            </span>
            <span className="ticket-sub">
              {getCompetitionName(record.competition)}
              {record.season ? ` · ${seasonLabel(record.season)}` : ''}
              {isDemoRecord(record) && <span className="ticket-demo-label">예시</span>}
            </span>
          </span>
          {coverId && (
            <span className="ticket-photo" aria-hidden="true">
              {coverUrl ? <img alt="" src={coverUrl} /> : <span />}
              {record.photoIds.length > 1 && (
                <span className="ticket-photo-count">
                  {record.photoIds.length}
                </span>
              )}
            </span>
          )}
        </span>

        <span className="ticket-matchup">
          {favHome && <span className="ticket-fav" aria-label="응원팀">⭐</span>}
          <span className="ticket-team">{homeName}</span>
          <em>VS</em>
          <span className="ticket-team">{awayName}</span>
          {favAway && <span className="ticket-fav" aria-label="응원팀">⭐</span>}
        </span>

        <span className="ticket-info">
          <span className="ticket-info-item">
            <span className="ticket-info-label">DATE</span>
            <span className="ticket-info-value">{formatRecordDateTime(record)}</span>
          </span>
          <span className="ticket-info-item ticket-info-item--place">
            <span className="ticket-info-label">PLACE</span>
            <span className="ticket-info-value">{place}</span>
          </span>
        </span>

        <span className="ticket-band">
          <span className="ticket-band-label">TITLE</span>
          <strong className="ticket-title">{record.title}</strong>
          <span className="ticket-rating" aria-hidden="true">
            {'★'.repeat(record.rating)}
            <span>{'★'.repeat(5 - record.rating)}</span>
          </span>
        </span>
      </span>

      <span className="ticket-stub" aria-hidden="true">
        <span className="ticket-barcode" />
        <span className="ticket-stub-block">
          <span className="ticket-stub-label">
            {record.round !== undefined ? 'ROUND' : 'DAY'}
          </span>
          <span className="ticket-stub-big">{record.round ?? day}</span>
        </span>
        <span className="ticket-stub-block">
          <span className="ticket-stub-label">SCORE</span>
          <span className="ticket-stub-score">
            {hasScore
              ? `${record.homeScore ?? '-'} : ${record.awayScore ?? '-'}`
              : 'VS'}
          </span>
        </span>
      </span>
    </Link>
  )
}

export default TicketCard
