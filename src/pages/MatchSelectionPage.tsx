import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ApiError, getErrorMessage } from '../api/client'
import {
  getRoundFixturesCached,
  type CachedFixtures,
} from '../api/cache'
import { toKoreanTeamName } from '../constants/teams'
import MatchSummaryCard from '../components/MatchSummaryCard'
import { EmptyState, ErrorState } from '../components/common'
import MatchListSkeleton from '../components/MatchListSkeleton'
import { MATCH_DATA_ATTRIBUTION } from '../constants/api'
import { CURRENT_SEASON, LEAGUES } from '../constants/leagues'
import { ROUTES } from '../constants/routes'
import type { CompetitionId, DraftMatch } from '../types'
import { getRecords } from '../utils/records'
import { toKstDayjs } from '../utils/date'
import {
  clearDraftMatch,
  loadDraftMatch,
} from '../utils/draftMatch'
import './MatchSelectionPage.css'

const LAST_ROUND_KEY_PREFIX = 'matchday:lastRound:'

function estimateCurrentRound(totalRounds: number): number {
  const startYear = Number.parseInt(CURRENT_SEASON.slice(0, 4), 10)
  if (!Number.isInteger(startYear)) return 1

  const seasonStart = toKstDayjs(`${startYear}-08-15T00:00:00+09:00`)
  const seasonEnd = toKstDayjs(
    `${startYear + 1}-05-31T23:59:59+09:00`,
  )
  const today = toKstDayjs(new Date().toISOString())

  if (today.isBefore(seasonStart)) return 1
  if (today.isAfter(seasonEnd)) return totalRounds

  const progress = today.diff(seasonStart) / seasonEnd.diff(seasonStart)
  return Math.max(
    1,
    Math.min(totalRounds, Math.round(progress * (totalRounds - 1)) + 1),
  )
}

function getRememberedRound(
  competition: CompetitionId,
  totalRounds: number,
): number {
  try {
    const savedRound = Number(
      localStorage.getItem(`${LAST_ROUND_KEY_PREFIX}${competition}`),
    )
    if (
      Number.isInteger(savedRound) &&
      savedRound >= 1 &&
      savedRound <= totalRounds
    ) {
      return savedRound
    }
  } catch {
    return estimateCurrentRound(totalRounds)
  }

  return estimateCurrentRound(totalRounds)
}

function MatchSelectionPage() {
  const navigate = useNavigate()
  const [competition, setCompetition] = useState<CompetitionId>('EPL')
  const [round, setRound] = useState(() =>
    getRememberedRound('EPL', 38),
  )
  const [search, setSearch] = useState('')
  const [result, setResult] = useState<CachedFixtures | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [retryToken, setRetryToken] = useState(0)
  const [draftMatch, setDraftMatch] = useState<DraftMatch | null>(
    loadDraftMatch,
  )
  const [draftMessage, setDraftMessage] = useState('')
  const competitionTabRefs = useRef<Array<HTMLButtonElement | null>>([])

  const selectedLeague = LEAGUES.find((league) => league.id === competition)
  const isApiSupported =
    selectedLeague?.apiLeagueId !== undefined &&
    selectedLeague.totalRounds !== undefined
  const totalRounds = selectedLeague?.totalRounds ?? 1

  const recordedEventIds = useMemo(
    () =>
      new Set(
        getRecords()
          .map((record) => record.externalEventId)
          .filter((eventId): eventId is string => Boolean(eventId)),
      ),
    [],
  )

  useEffect(() => {
    if (!selectedLeague?.totalRounds) return

    try {
      localStorage.setItem(
        `${LAST_ROUND_KEY_PREFIX}${competition}`,
        String(round),
      )
    } catch {
      return
    }
  }, [competition, round, selectedLeague?.totalRounds])

  useEffect(() => {
    if (!isApiSupported) {
      return
    }

    let active = true

    getRoundFixturesCached(competition, round)
      .then((response) => {
        if (active) setResult(response)
      })
      .catch((error: unknown) => {
        if (!active) return
        if (error instanceof ApiError && error.kind === 'empty') {
          setResult({ fixtures: [], fromCache: false, isStale: false })
        } else {
          setErrorMessage(getErrorMessage(error))
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [competition, isApiSupported, retryToken, round])

  function selectCompetition(nextCompetition: CompetitionId) {
    if (nextCompetition === competition) {
      setSearch('')
      return
    }

    const nextLeague = LEAGUES.find((league) => league.id === nextCompetition)
    setCompetition(nextCompetition)
    setResult(null)
    setErrorMessage(null)
    setLoading(
      nextLeague?.apiLeagueId !== undefined &&
        nextLeague.totalRounds !== undefined,
    )
    setRound(
      nextLeague?.totalRounds
        ? getRememberedRound(nextCompetition, nextLeague.totalRounds)
        : 1,
    )
    setSearch('')
  }

  function handleCompetitionKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    currentIndex: number,
  ) {
    let nextIndex: number
    switch (event.key) {
      case 'ArrowRight':
        nextIndex = (currentIndex + 1) % LEAGUES.length
        break
      case 'ArrowLeft':
        nextIndex = (currentIndex - 1 + LEAGUES.length) % LEAGUES.length
        break
      case 'Home':
        nextIndex = 0
        break
      case 'End':
        nextIndex = LEAGUES.length - 1
        break
      default:
        return
    }

    event.preventDefault()
    competitionTabRefs.current[nextIndex]?.focus()
    selectCompetition(LEAGUES[nextIndex].id)
  }

  function selectRound(nextRound: number) {
    const clampedRound = Math.max(1, Math.min(totalRounds, nextRound))
    if (clampedRound === round) return

    setRound(clampedRound)
    setResult(null)
    setErrorMessage(null)
    setLoading(true)
  }

  function retryFixtures() {
    setResult(null)
    setErrorMessage(null)
    setLoading(true)
    setRetryToken((token) => token + 1)
  }

  function openManualEntry() {
    const query = new URLSearchParams({ competition })
    if (isApiSupported) query.set('round', String(round))
    navigate(`${ROUTES.manualMatch}?${query.toString()}`)
  }

  function getDraftTeams(draft: DraftMatch): [string, string] {
    if (draft.source === 'api') {
      return [
        toKoreanTeamName(draft.fixture.homeTeam),
        toKoreanTeamName(draft.fixture.awayTeam),
      ]
    }
    return [
      toKoreanTeamName(draft.homeTeam),
      toKoreanTeamName(draft.awayTeam),
    ]
  }

  function continueDraft() {
    if (!draftMatch) return
    if (draftMatch.source === 'manual') {
      navigate(`${ROUTES.newRecord}?source=manual`)
      return
    }

    const { fixture } = draftMatch
    const query = new URLSearchParams({
      competition: fixture.competition,
      season: fixture.season,
      round: String(fixture.round),
      eventId: fixture.eventId,
    })
    navigate(`${ROUTES.newRecord}?${query.toString()}`)
  }

  function dismissDraft() {
    if (clearDraftMatch()) {
      setDraftMatch(null)
      setDraftMessage('')
    } else {
      setDraftMessage('작성 중이던 경기를 지우지 못했어요.')
    }
  }

  function openFixture(fixture: CachedFixtures['fixtures'][number]) {
    const query = new URLSearchParams({
      competition: fixture.competition,
      season: fixture.season,
      round: String(fixture.round),
      eventId: fixture.eventId,
    })
    navigate(`${ROUTES.newRecord}?${query.toString()}`)
  }

  const normalizedSearch = search.trim().toLocaleLowerCase()
  const filteredFixtures =
    result?.fixtures.filter((fixture) => {
      if (!normalizedSearch) return true
      return [
        fixture.homeTeam,
        fixture.awayTeam,
        toKoreanTeamName(fixture.homeTeam),
        toKoreanTeamName(fixture.awayTeam),
      ].some((teamName) => teamName.toLocaleLowerCase().includes(normalizedSearch))
    }) ?? []

  return (
    <section className="match-selection-page">
      <h1 className="match-selection-heading">경기 선택</h1>

      {draftMatch && (
        <aside className="match-draft-banner">
          <span className="match-draft-copy">
            작성 중이던 경기: {getDraftTeams(draftMatch).join(' vs ')}
          </span>
          <button onClick={continueDraft} type="button">
            이어서 쓰기
          </button>
          <button
            aria-label="작성 중이던 경기 지우기"
            className="match-draft-dismiss"
            onClick={dismissDraft}
            type="button"
          >
            ×
          </button>
        </aside>
      )}
      {draftMessage && (
        <p className="match-draft-error" role="alert">
          {draftMessage}
        </p>
      )}

      <div
        aria-label="대회 선택"
        className="match-competition-tabs"
        role="tablist"
      >
        {LEAGUES.map((league, index) => (
          <button
            aria-selected={competition === league.id}
            className={`match-competition-tab${competition === league.id ? ' match-competition-tab--selected' : ''}`}
            onKeyDown={(event) => handleCompetitionKeyDown(event, index)}
            key={league.id}
            ref={(element) => {
              competitionTabRefs.current[index] = element
            }}
            onClick={() => selectCompetition(league.id)}
            role="tab"
            tabIndex={competition === league.id ? 0 : -1}
            type="button"
          >
            {league.name}
          </button>
        ))}
      </div>

      {isApiSupported && (
        <>
          <div className="match-round-control">
            <button
              aria-label="이전 라운드"
              className="match-round-arrow"
              disabled={round <= 1}
              onClick={() => selectRound(round - 1)}
              type="button"
            >
              ◀
            </button>
            <label className="match-round-picker">
              <span className="visually-hidden">라운드 선택</span>
              <select
                onChange={(event) =>
                  selectRound(Number(event.currentTarget.value))
                }
                value={round}
              >
                {Array.from({ length: totalRounds }, (_, index) => index + 1).map(
                  (roundNumber) => (
                    <option key={roundNumber} value={roundNumber}>
                      R{roundNumber}
                    </option>
                  ),
                )}
              </select>
            </label>
            <button
              aria-label="다음 라운드"
              className="match-round-arrow"
              disabled={round >= totalRounds}
              onClick={() => selectRound(round + 1)}
              type="button"
            >
              ▶
            </button>
          </div>

          <label className="match-team-search">
            <span aria-hidden="true">⌕</span>
            <input
              aria-label="팀 이름 검색"
              onChange={(event) => setSearch(event.currentTarget.value)}
              placeholder="팀 이름 검색"
              type="search"
              value={search}
            />
          </label>
        </>
      )}

      <div aria-live="polite" className="match-fixture-list" id="match-fixtures">
        {!isApiSupported && (
          <EmptyState
            action={{ label: '직접 입력하기', onClick: openManualEntry }}
            description="이 대회는 경기 목록을 불러오지 않아요."
            title="이 대회는 직접 입력으로 기록해요"
          />
        )}
        {isApiSupported && loading && <MatchListSkeleton />}
        {isApiSupported && !loading && errorMessage && (
          <ErrorState
            description={errorMessage}
            onRetry={retryFixtures}
            secondaryAction={{
              label: '직접 입력하기',
              onClick: openManualEntry,
            }}
            title="경기를 불러오지 못했어요"
          />
        )}
        {isApiSupported && !loading && !errorMessage && result?.isStale && (
          <p className="match-stale-notice" role="status">
            저장된 정보를 보여주고 있어요
          </p>
        )}
        {isApiSupported &&
          !loading &&
          !errorMessage &&
          result &&
          filteredFixtures.length === 0 && (
            <EmptyState
              title={
                normalizedSearch
                  ? `'${search.trim()}' 경기가 이 라운드에 없어요`
                  : '이 라운드 경기 정보가 아직 없어요'
              }
            />
          )}
        {isApiSupported &&
          !loading &&
          !errorMessage &&
          filteredFixtures.map((fixture) => (
            <MatchSummaryCard
              fixture={fixture}
              key={fixture.eventId}
              onSelect={() => openFixture(fixture)}
              recorded={recordedEventIds.has(fixture.eventId)}
            />
          ))}
      </div>

      <footer className="match-selection-footer">
        <button
          className="match-manual-entry-link"
          onClick={openManualEntry}
          type="button"
        >
          찾는 경기가 없나요? <strong>직접 입력하기</strong>
        </button>
        <p>{MATCH_DATA_ATTRIBUTION}</p>
      </footer>
    </section>
  )
}

export default MatchSelectionPage
