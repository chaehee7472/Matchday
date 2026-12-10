import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { getRoundFixturesCached } from '../api/cache'
import { getErrorMessage } from '../api/client'
import MatchSummaryCard from '../components/MatchSummaryCard'
import PagePlaceholder from '../components/PagePlaceholder'
import { ErrorState, LoadingState } from '../components/common'
import { CURRENT_SEASON } from '../constants/leagues'
import { ROUTES } from '../constants/routes'
import type {
  CompetitionId,
  Fixture,
  ManualMatchDraft,
} from '../types'
import {
  loadDraftMatch,
  saveDraftMatch,
  toDraftFixture,
} from '../utils/draftMatch'
import './NewRecordPage.css'

const COMPETITION_IDS: CompetitionId[] = [
  'EPL',
  'LALIGA',
  'BUNDESLIGA',
  'SERIEA',
  'UCL',
  'UEL',
  'FACUP',
  'EFLCUP',
]

type FixtureLoadState =
  | { requestKey: string; status: 'success'; fixture: Fixture }
  | { requestKey: string; status: 'error'; message: string }

function NewRecordPage() {
  const [searchParams] = useSearchParams()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [loadState, setLoadState] = useState<FixtureLoadState | null>(null)
  const [retryToken, setRetryToken] = useState(0)
  const [manualDraft] = useState<ManualMatchDraft | null>(() => {
    const draft = loadDraftMatch()
    return draft?.source === 'manual' ? draft : null
  })

  const isManual = searchParams.get('source') === 'manual'
  const competitionValue = searchParams.get('competition')
  const competition = COMPETITION_IDS.find(
    (id) => id === competitionValue,
  )
  const season = searchParams.get('season') ?? CURRENT_SEASON
  const roundValue = searchParams.get('round')
  const round = roundValue ? Number(roundValue) : Number.NaN
  const eventId = searchParams.get('eventId')
  const requestKey = [
    competition ?? '',
    season,
    String(round),
    eventId ?? '',
  ].join('|')

  useEffect(() => {
    let active = true

    if (
      pathname !== ROUTES.newRecord ||
      isManual ||
      !competition ||
      !eventId ||
      !season ||
      !Number.isInteger(round) ||
      round < 1
    ) {
      return () => {
        active = false
      }
    }

    getRoundFixturesCached(competition, round, season)
      .then(({ fixtures }) => {
        if (!active) return
        const selectedFixture = fixtures.find(
          (item) => item.eventId === eventId,
        )
        if (!selectedFixture) {
          setLoadState({
            requestKey,
            status: 'error',
            message:
              '선택한 경기를 찾을 수 없어요. 경기 목록에서 다시 선택해 주세요.',
          })
          return
        }

        if (!saveDraftMatch({ source: 'api', fixture: selectedFixture })) {
          setLoadState({
            requestKey,
            status: 'error',
            message: '작성 중인 경기 정보를 저장하지 못했어요.',
          })
          return
        }
        setLoadState({
          requestKey,
          status: 'success',
          fixture: selectedFixture,
        })
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadState({
            requestKey,
            status: 'error',
            message: getErrorMessage(error),
          })
        }
      })

    return () => {
      active = false
    }
  }, [
    competition,
    eventId,
    isManual,
    pathname,
    requestKey,
    retryToken,
    round,
    season,
  ])

  function retry() {
    setLoadState(null)
    setRetryToken((token) => token + 1)
  }

  function pickAnotherMatch() {
    navigate(ROUTES.matches)
  }

  function editManualMatch() {
    if (!manualDraft) return
    const query = new URLSearchParams({
      competition: manualDraft.competition,
    })
    if (manualDraft.round !== undefined) {
      query.set('round', String(manualDraft.round))
    }
    navigate(`${ROUTES.manualMatch}?${query.toString()}`)
  }

  if (pathname !== ROUTES.newRecord) return <PagePlaceholder />

  if (isManual) {
    if (!manualDraft) {
      return (
        <ErrorState
          description="직접 입력한 경기 정보를 찾지 못했어요. 경기 정보를 다시 입력해 주세요."
          secondaryAction={{
            label: '경기 다시 입력하기',
            onClick: () => navigate(ROUTES.manualMatch),
          }}
          title="직접 입력한 경기를 찾을 수 없어요"
        />
      )
    }

    return (
      <section className="new-record-page">
        <span className="new-record-source-badge">직접 입력한 경기</span>
        <MatchSummaryCard fixture={toDraftFixture(manualDraft)} />
        <button
          className="new-record-pick-again"
          onClick={editManualMatch}
          type="button"
        >
          경기 수정
        </button>
      </section>
    )
  }

  const hasValidSelection =
    Boolean(competition) &&
    Boolean(eventId) &&
    Boolean(season) &&
    Number.isInteger(round) &&
    round >= 1

  if (!hasValidSelection) {
    return (
      <ErrorState
        description="선택한 경기 정보가 없어요. 경기 목록에서 다시 선택해 주세요."
        secondaryAction={{
          label: '경기 다시 고르기',
          onClick: pickAnotherMatch,
        }}
        title="선택한 경기를 찾을 수 없어요"
      />
    )
  }

  const currentLoadState =
    loadState?.requestKey === requestKey ? loadState : null

  return (
    <section className="new-record-page">
      {!currentLoadState && (
        <LoadingState message="선택한 경기를 불러오는 중이에요" />
      )}
      {currentLoadState?.status === 'error' && (
        <ErrorState
          description={currentLoadState.message}
          onRetry={retry}
          secondaryAction={{
            label: '경기 다시 고르기',
            onClick: pickAnotherMatch,
          }}
          title="선택한 경기를 찾을 수 없어요"
        />
      )}
      {currentLoadState?.status === 'success' && (
        <>
          <h1 className="new-record-page-heading">기록 작성</h1>
          <MatchSummaryCard fixture={currentLoadState.fixture} />
          <button
            className="new-record-pick-again"
            onClick={pickAnotherMatch}
            type="button"
          >
            경기 다시 고르기
          </button>
        </>
      )}
    </section>
  )
}

export default NewRecordPage
