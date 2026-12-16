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
import { isFavoriteTeam, useSettings } from '../utils/settings'
import './TicketCard.css'

interface TicketCardProps {
  record: MatchRecord
}

function Score({ value }: { value?: number }) {
  return <span className="ticket-score">{value ?? '-'}</span>
}

function TicketCard({ record }: TicketCardProps) {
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

  return (
    <Link
      aria-label={`${homeName} 대 ${awayName}, ${record.title}, 별점 ${record.rating}점`}
      className="ticket-card"
      style={style}
      to={ROUTES.recordDetail.replace(':id', record.id)}
    >
      <span className="ticket-body">
        <span className="ticket-meta">
          <span className="ticket-competition">
            {getCompetitionName(record.competition)}
          </span>
          {isDemoRecord(record) && <span className="ticket-demo-label">예시</span>}
          <span className="ticket-watch-label">
            {dawn && '새벽 '}
            {record.watchType === 'home' ? '집관' : '단관'}
          </span>
        </span>

        <span className="ticket-title-row">
          <strong className="ticket-title">{record.title}</strong>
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
          <span className="ticket-team ticket-team--home">
            {favHome && <span className="ticket-fav" aria-label="응원팀">⭐</span>}
            {homeName}
          </span>
          {hasScore ? (
            <span className="ticket-scoreline">
              <Score value={record.homeScore} />
              <span aria-hidden="true">:</span>
              <Score value={record.awayScore} />
            </span>
          ) : (
            <span className="ticket-scoreline ticket-scoreline--vs">VS</span>
          )}
          <span className="ticket-team ticket-team--away">
            {awayName}
            {favAway && <span className="ticket-fav" aria-label="응원팀">⭐</span>}
          </span>
        </span>

        <span className="ticket-info">
          <span className="ticket-info-item">
            <span className="ticket-info-label">DATE</span>
            {formatRecordDateTime(record)}
          </span>
          <span className="ticket-rating" aria-hidden="true">
            {'★'.repeat(record.rating)}
            <span>{'★'.repeat(5 - record.rating)}</span>
          </span>
        </span>

        {record.keywords.length > 0 && (
          <span className="ticket-keywords">
            {record.keywords.slice(0, 3).map((keyword) => (
              <span key={keyword}>#{keyword}</span>
            ))}
            {record.keywords.length > 3 && (
              <span>+{record.keywords.length - 3}</span>
            )}
          </span>
        )}
      </span>

      <span className="ticket-stub" aria-hidden="true">
        <span className="ticket-stub-competition">
          {getCompetitionShortName(record.competition)}
        </span>
        {record.round !== undefined ? (
          <span className="ticket-stub-round">
            <span>ROUND</span>
            {record.round}
          </span>
        ) : (
          <span className="ticket-stub-round ticket-stub-round--cup">
            <span>MATCH</span>
            DAY
          </span>
        )}
        <span className="ticket-stub-watch">
          {record.watchType === 'home' ? '📺' : '🍻'}
          {dawn && ' 🌙'}
        </span>
      </span>
    </Link>
  )
}

export default TicketCard
