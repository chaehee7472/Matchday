import { useState, type FormEvent } from 'react'
import {
  clearFixtureCache,
  getRoundFixturesCached,
  type CachedFixtures,
} from '../api/cache'
import { ApiError, getErrorMessage } from '../api/client'
import { CURRENT_SEASON, LEAGUES } from '../constants/leagues'
import { toKoreanTeamName } from '../constants/teams'
import { EmptyState, ErrorState, LoadingState } from '../components/common'
import type { CompetitionId, Fixture, League } from '../types'
import { toKstDayjs } from '../utils/date'
import './DevApiPage.css'

const API_LEAGUES = LEAGUES.filter(
  (league) => league.apiLeagueId !== undefined,
)

function formatFixtureDate(fixture: Fixture): string {
  const date = fixture.kickoffUtc
    ? toKstDayjs(fixture.kickoffUtc)
    : toKstDayjs(`${fixture.matchDateKst}T00:00:00+09:00`)
  const day = date.locale('ko').format('MM/DD(dd)')
  return fixture.kickoffTimeKst
    ? `${day} ${fixture.kickoffTimeKst}`
    : day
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

function formatFixture(fixture: Fixture): string {
  const matchup =
    fixture.homeScore === null && fixture.awayScore === null
      ? `${toKoreanTeamName(fixture.homeTeam)} vs ${toKoreanTeamName(fixture.awayTeam)}`
      : `${toKoreanTeamName(fixture.homeTeam)} ${fixture.homeScore ?? '-'} - ${fixture.awayScore ?? '-'} ${toKoreanTeamName(fixture.awayTeam)}`

  return `R${fixture.round} · ${formatFixtureDate(fixture)} · ${matchup} · ${getStatusLabel(fixture)}`
}

function DevApiPage() {
  const [competition, setCompetition] = useState<CompetitionId>('EPL')
  const [round, setRound] = useState(13)
  const [result, setResult] = useState<CachedFixtures | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [cacheNotice, setCacheNotice] = useState('')

  const selectedLeague: League | undefined = API_LEAGUES.find(
    (league) => league.id === competition,
  )

  async function loadFixtures() {
    if (
      !Number.isInteger(round) ||
      round < 1 ||
      (selectedLeague?.totalRounds !== undefined &&
        round > selectedLeague.totalRounds)
    ) {
      setResult(null)
      setErrorMessage('해당 대회의 유효한 라운드 번호를 입력해 주세요.')
      return
    }

    setLoading(true)
    setErrorMessage(null)
    setResult(null)
    setCacheNotice('')

    try {
      const fixtures = await getRoundFixturesCached(competition, round)
      setResult(fixtures)
    } catch (error) {
      if (error instanceof ApiError && error.kind === 'empty') {
        setResult({ fixtures: [], fromCache: false, isStale: false })
      } else {
        setErrorMessage(getErrorMessage(error))
      }
    } finally {
      setLoading(false)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void loadFixtures()
  }

  function handleClearCache() {
    clearFixtureCache()
    setResult(null)
    setCacheNotice('경기 목록 캐시를 비웠어요.')
  }

  return (
    <section className="dev-api-page">
      <h1>경기 데이터 확인</h1>
      <p className="dev-api-season">시즌 {CURRENT_SEASON}</p>
      <form className="dev-api-controls" onSubmit={handleSubmit}>
        <label className="dev-api-field">
          <span>대회</span>
          <select
            onChange={(event) => {
              const nextLeague = API_LEAGUES.find(
                (league) => league.id === event.currentTarget.value,
              )
              if (nextLeague) setCompetition(nextLeague.id)
            }}
            value={competition}
          >
            {API_LEAGUES.map((league) => (
              <option key={league.id} value={league.id}>
                {league.name}
              </option>
            ))}
          </select>
        </label>
        <label className="dev-api-field">
          <span>라운드</span>
          <input
            max={selectedLeague?.totalRounds}
            min="1"
            onChange={(event) => setRound(Number(event.currentTarget.value))}
            type="number"
            value={round}
          />
        </label>
        <button className="dev-api-button" disabled={loading} type="submit">
          불러오기
        </button>
      </form>

      <button
        className="dev-api-clear-button"
        onClick={handleClearCache}
        type="button"
      >
        캐시 비우기
      </button>
      {cacheNotice && (
        <p className="dev-api-notice" role="status">
          {cacheNotice}
        </p>
      )}

      {loading && <LoadingState message="경기 목록을 불러오는 중이에요" />}
      {!loading && errorMessage && (
        <ErrorState
          description={errorMessage}
          onRetry={() => void loadFixtures()}
          title="경기를 불러오지 못했어요"
        />
      )}
      {!loading && result && result.fixtures.length === 0 && (
        <EmptyState
          description={`${round}라운드 경기 일정을 확인해 주세요.`}
          title="이 라운드 경기 정보가 아직 없어요"
        />
      )}
      {!loading && result && result.fixtures.length > 0 && (
        <div className="dev-api-results">
          <p className="dev-api-result-summary">
            {result.fixtures.length}경기 ·{' '}
            {result.fromCache ? '캐시 사용' : '새로 조회'}
            {result.isStale ? ' · 만료된 캐시' : ''}
          </p>
          <ul className="dev-api-fixture-list">
            {result.fixtures.map((fixture) => (
              <li key={fixture.eventId}>{formatFixture(fixture)}</li>
            ))}
          </ul>
        </div>
      )}
      {!loading && !errorMessage && !result && (
        <p className="dev-api-hint">대회와 라운드를 선택하고 불러오세요.</p>
      )}
    </section>
  )
}

export default DevApiPage
