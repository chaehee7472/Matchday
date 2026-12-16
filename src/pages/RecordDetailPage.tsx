import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { fixtureToLineupMatch, lineupSearch } from '../utils/lineup'
import MatchSummaryCard from '../components/MatchSummaryCard'
import SaveCelebration from '../components/SaveCelebration'
import { ConfirmDialog, ErrorState } from '../components/common'
import { ROUTES } from '../constants/routes'
import type { Fixture } from '../types'
import { toKstDayjs } from '../utils/date'
import { getAutoTags } from '../utils/records'
import { getCompetitionName } from '../utils/recordList'
import { VENUES } from '../data'
import { usePhotoUrls } from '../hooks/usePhotoUrls'
import { getPhotoUrl } from '../utils/photoStore'
import { renderTicketImage, saveTicketImage } from '../utils/ticketImage'
import { useRecords } from '../hooks/useRecords'
import './RecordDetailPage.css'

function RecordDetailPage() {
  const { id = '' } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { getRecordById, deleteRecord } = useRecords()
  const record = getRecordById(id)
  const photoIds = record?.photoIds ?? []
  const photoUrls = usePhotoUrls(photoIds)
  const [ticketStatus, setTicketStatus] = useState<
    'idle' | 'saving' | 'done' | 'error'
  >('idle')

  async function handleSaveTicket() {
    if (!record) return
    setTicketStatus('saving')
    try {
      const coverId = record.photoIds[0]
      const coverUrl = coverId
        ? (photoUrls[coverId] ?? (await getPhotoUrl(coverId)))
        : undefined
      const blob = await renderTicketImage(record, coverUrl)
      await saveTicketImage(
        blob,
        `matchday-${record.matchDate}-${record.homeTeam}-${record.awayTeam}.png`
          .replace(/\s+/g, '_'),
      )
      setTicketStatus('done')
    } catch (error) {
      console.error('Ticket image could not be saved.', error)
      setTicketStatus('error')
    }
  }
  const galleryRef = useRef<HTMLDivElement>(null)
  const [activePhoto, setActivePhoto] = useState({ recordId: id, index: 0 })
  const activePhotoIndex = activePhoto.recordId === id ? activePhoto.index : 0
  const toastFromLocation = (location.state as { toast?: string } | null)
    ?.toast
  const [dismissedToastKey, setDismissedToastKey] = useState('')
  const toastMessage =
    (toastFromLocation === '기록했어요' ||
      toastFromLocation === '수정했어요') &&
    dismissedToastKey !== location.key
      ? toastFromLocation
      : null
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deleteError, setDeleteError] = useState(false)

  useEffect(() => {
    if (!toastMessage) return
    const timer = window.setTimeout(
      () => {
        setDismissedToastKey(location.key)
        navigate(location.pathname, { replace: true, state: null })
      },
      2500,
    )
    return () => window.clearTimeout(timer)
  }, [location.key, location.pathname, navigate, toastMessage])

  useEffect(() => {
    function handleDeleteRequest() {
      setDeleteError(false)
      setDeleteDialogOpen(true)
    }
    window.addEventListener('matchday:delete-record', handleDeleteRequest)
    return () =>
      window.removeEventListener('matchday:delete-record', handleDeleteRequest)
  }, [])

  if (!record) {
    return (
      <ErrorState
        description="기록이 삭제되었거나 찾을 수 없어요."
        secondaryAction={{
          label: '내 기록으로',
          onClick: () => navigate(ROUTES.my),
        }}
        title="기록을 찾을 수 없어요"
      />
    )
  }

  async function handleDeleteRecord() {
    if (!record) return
    const deleted = await deleteRecord(record.id)
    if (!deleted) {
      setDeleteDialogOpen(false)
      setDeleteError(true)
      return
    }
    setDeleteDialogOpen(false)
    const historyIndex = (window.history.state as { idx?: number } | null)?.idx
    window.dispatchEvent(
      new CustomEvent('matchday:toast', {
        detail: '기록을 삭제했어요',
      }),
    )
    if (historyIndex && historyIndex > 0) navigate(-1)
    else navigate(ROUTES.home)
  }

  const editPath = ROUTES.recordEdit.replace(':id', record.id)

  const fixture: Fixture = {
    eventId: record.externalEventId ?? `record-${record.id}`,
    competition: record.competition,
    season: record.season,
    round: record.round ?? 0,
    homeTeam: record.homeTeam,
    awayTeam: record.awayTeam,
    ...(record.homeBadge ? { homeBadge: record.homeBadge } : {}),
    ...(record.awayBadge ? { awayBadge: record.awayBadge } : {}),
    homeScore: record.homeScore ?? null,
    awayScore: record.awayScore ?? null,
    matchDateKst: record.matchDate,
    ...(record.kickoff ? { kickoffUtc: record.kickoff } : {}),
    ...(record.kickoff
      ? { kickoffTimeKst: toKstDayjs(record.kickoff).format('HH:mm') }
      : {}),
    status:
      record.homeScore !== undefined && record.awayScore !== undefined
        ? 'finished'
        : 'unknown',
  }

  return (
    <section className="record-detail-page">
      {toastMessage === '기록했어요' && record && (
        <SaveCelebration feedsFarm={record.competition === 'EPL'} />
      )}
      {toastMessage && (
        <div className="record-detail-toast" role="status">
          <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
            <path d="m5 12 4.5 4.5L19 7" />
          </svg>
          <strong>
            {toastMessage === '기록했어요'
              ? '기록했어요!'
              : toastMessage}
          </strong>
        </div>
      )}
      {deleteError && (
        <p className="record-detail-delete-error" role="alert">
          기록을 삭제하지 못했어요. 잠시 후 다시 시도해 주세요.
        </p>
      )}
      {photoIds.length > 0 && (
        <section aria-label="기록 사진" className="record-detail-gallery">
          <div
            className="record-detail-gallery-track"
            onScroll={(event) => {
              const track = event.currentTarget
              setActivePhoto({
                recordId: id,
                index: Math.min(
                  photoIds.length - 1,
                  Math.round(track.scrollLeft / track.clientWidth),
                ),
              })
            }}
            ref={galleryRef}
          >
            {photoIds.map((photoId, index) => (
              <div className="record-detail-gallery-slide" key={photoId}>
                {photoUrls[photoId] ? (
                  <img
                    alt={`기록 사진 ${index + 1}`}
                    src={photoUrls[photoId]}
                  />
                ) : photoUrls[photoId] === null ? (
                  <p className="record-detail-gallery-error">
                    사진을 불러오지 못했어요.
                  </p>
                ) : (
                  <span
                    aria-label="사진 불러오는 중"
                    className="record-detail-gallery-loading"
                  />
                )}
              </div>
            ))}
          </div>
          {photoIds.length > 1 && (
            <div aria-label="사진 선택" className="record-detail-gallery-dots">
              {photoIds.map((photoId, index) => (
                <button
                  aria-current={activePhotoIndex === index ? 'true' : undefined}
                  aria-label={`${index + 1}번째 사진 보기`}
                  className={
                    activePhotoIndex === index
                      ? 'record-detail-gallery-dot record-detail-gallery-dot--active'
                      : 'record-detail-gallery-dot'
                  }
                  key={photoId}
                  onClick={() =>
                    galleryRef.current?.scrollTo({
                      left: index * (galleryRef.current?.clientWidth ?? 0),
                      behavior: 'smooth',
                    })
                  }
                  type="button"
                />
              ))}
            </div>
          )}
        </section>
      )}
      <h1 className="record-detail-title">{record.title}</h1>
      <div
        aria-label={`별점 ${record.rating}점`}
        className="record-detail-rating"
      >
        {'★'.repeat(record.rating)}
        <span>{'★'.repeat(5 - record.rating)}</span>
      </div>
      <div className="record-detail-chips">
        <span className="record-detail-chip record-detail-chip--watch">
          {record.watchType === 'home' ? '📺 집관' : '🍻 단관·펍'}
        </span>
        {record.venueId &&
          (() => {
            const venue = VENUES.find((item) => item.id === record.venueId)
            return venue ? (
              <Link
                className="record-detail-chip record-detail-chip--venue"
                to={`${ROUTES.venues}?region=${encodeURIComponent(venue.region)}`}
              >
                📍 {venue.name}
              </Link>
            ) : null
          })()}
        <span className="record-detail-chip">
          {getCompetitionName(record.competition)}
        </span>
        {getAutoTags(record).map((tag) => (
          <span className="record-detail-chip" key={tag}>
            {tag}
          </span>
        ))}
      </div>
      <MatchSummaryCard fixture={fixture} />
      {record.content && (
        <p className="record-detail-content">{record.content}</p>
      )}
      {record.template &&
        (record.template.oneLiner ||
          record.template.bestPlayer ||
          record.template.worstPlayer) && (
          <dl className="record-detail-template">
            {record.template.oneLiner && (
              <div>
                <dt>💬 한줄평</dt>
                <dd>{record.template.oneLiner}</dd>
              </div>
            )}
            {record.template.bestPlayer && (
              <div>
                <dt>👍 베스트</dt>
                <dd>{record.template.bestPlayer}</dd>
              </div>
            )}
            {record.template.worstPlayer && (
              <div>
                <dt>👎 워스트</dt>
                <dd>{record.template.worstPlayer}</dd>
              </div>
            )}
          </dl>
        )}
      {record.keywords.length > 0 && (
        <div className="record-detail-keywords">
          {record.keywords.map((keyword) => (
            <span key={keyword}>#{keyword}</span>
          ))}
        </div>
      )}
      <button
        className="record-detail-ticket-button"
        disabled={ticketStatus === 'saving'}
        onClick={() => void handleSaveTicket()}
        type="button"
      >
        {ticketStatus === 'saving'
          ? '티켓 그리는 중…'
          : ticketStatus === 'done'
            ? '✅ 티켓 이미지를 저장했어요'
            : ticketStatus === 'error'
              ? '저장하지 못했어요. 다시 눌러 주세요'
              : '🎟️ 티켓 이미지로 저장'}
      </button>
      <Link
        className="record-detail-lineup-link"
        to={`${ROUTES.lineup}${lineupSearch(fixtureToLineupMatch(fixture))}`}
      >
        📋 이 경기 라인업 보기
      </Link>
      <div className="record-detail-actions">
        <button
          onClick={() => navigate(editPath, { replace: true })}
          type="button"
        >
          수정
        </button>
        <button
          className="record-detail-delete-button"
          onClick={() => setDeleteDialogOpen(true)}
          type="button"
        >
          삭제
        </button>
      </div>
      <ConfirmDialog
        cancelLabel="취소"
        confirmLabel="삭제"
        description={
          record.photoIds.length > 0
            ? `'${record.title}' 기록과 사진 ${record.photoIds.length}장이 함께 지워지고 되돌릴 수 없어요.`
            : `'${record.title}' 기록이 지워지고 되돌릴 수 없어요.`
        }
        onCancel={() => setDeleteDialogOpen(false)}
        onClose={() => setDeleteDialogOpen(false)}
        onConfirm={() => void handleDeleteRecord()}
        open={deleteDialogOpen}
        title="이 기록을 삭제할까요?"
        tone="danger"
      />
    </section>
  )
}

export default RecordDetailPage
