import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Calendar from '../components/Calendar'
import TicketCard from '../components/TicketCard'
import { EmptyState } from '../components/common'
import { ROUTES } from '../constants/routes'
import { useRecords } from '../hooks/useRecords'
import type { CompetitionId, MatchRecord, WatchType } from '../types'
import { toKoreanTeamName } from '../constants/teams'
import { VENUES } from '../data'
import { isFavoriteTeam, useSettings } from '../utils/settings'
import { getDawnTag, isDawnRecord } from '../utils/records'
import {
  getCompetitionName,
  groupRecordsByMonth,
  sortRecordsLatestFirst,
} from '../utils/recordList'
import './RecordsPage.css'

type View = 'calendar' | 'list'
type SortKey = 'latest' | 'oldest' | 'rating' | 'written'

const SORT_OPTIONS: Array<{ value: SortKey; label: string }> = [
  { value: 'latest', label: '최신 경기순' },
  { value: 'oldest', label: '오래된 경기순' },
  { value: 'rating', label: '별점 높은순' },
  { value: 'written', label: '최근 작성순' },
]

function matchesQuery(record: MatchRecord, query: string): boolean {
  if (!query) return true
  const venue = VENUES.find((item) => item.id === record.venueId)
  const haystack = [
    record.title,
    record.content ?? '',
    ...record.keywords,
    record.homeTeam,
    record.awayTeam,
    toKoreanTeamName(record.homeTeam),
    toKoreanTeamName(record.awayTeam),
    getCompetitionName(record.competition),
    record.round !== undefined ? `R${record.round}` : '',
    record.template?.oneLiner ?? '',
    record.template?.bestPlayer ?? '',
    record.template?.worstPlayer ?? '',
    venue?.name ?? '',
    isDawnRecord(record) ? getDawnTag(record.watchType) : '',
  ]
    .join(' ')
    .toLowerCase()
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word))
}

function sortRecords(records: MatchRecord[], sort: SortKey): MatchRecord[] {
  const latest = sortRecordsLatestFirst(records)
  if (sort === 'oldest') return latest.reverse()
  if (sort === 'rating')
    return [...latest].sort((first, second) => second.rating - first.rating)
  if (sort === 'written')
    return [...records].sort(
      (first, second) =>
        Date.parse(second.createdAt) - Date.parse(first.createdAt),
    )
  return latest
}
type WatchFilter = 'all' | WatchType

const WATCH_FILTERS: Array<{ value: WatchFilter; label: string }> = [
  { value: 'all', label: '전체' },
  { value: 'home', label: '📺 집관' },
  { value: 'venue', label: '🍻 단관' },
]

function RecordsPage() {
  const { records } = useRecords()
  const [searchParams, setSearchParams] = useSearchParams()
  const view: View = searchParams.get('view') === 'list' ? 'list' : 'calendar'
  const competitionFilter = searchParams.get('competition') ?? 'all'
  const watchFilter = (searchParams.get('watch') ?? 'all') as WatchFilter
  const sortParam = searchParams.get('sort')
  const sort: SortKey = SORT_OPTIONS.some((option) => option.value === sortParam)
    ? (sortParam as SortKey)
    : 'latest'
  const favoriteOnly = searchParams.get('fav') === '1'
  const dawnOnly = searchParams.get('dawn') === '1'
  const [query, setQuery] = useState('')
  const { settings } = useSettings()

  const competitions = useMemo(
    () =>
      Array.from(new Set(records.map((record) => record.competition))),
    [records],
  )

  const filteredRecords = records.filter(
    (record) =>
      (competitionFilter === 'all' ||
        record.competition === competitionFilter) &&
      (watchFilter === 'all' || record.watchType === watchFilter) &&
      (!favoriteOnly ||
        isFavoriteTeam(record.homeTeam, settings.favoriteTeam) ||
        isFavoriteTeam(record.awayTeam, settings.favoriteTeam)) &&
      (!dawnOnly || isDawnRecord(record)) &&
      matchesQuery(record, query.trim()),
  )
  const homeCount = records.filter((record) => record.watchType === 'home').length
  const groupByMonth = sort === 'latest' || sort === 'oldest'
  const monthGroups = groupByMonth
    ? sort === 'latest'
      ? groupRecordsByMonth(filteredRecords)
      : groupRecordsByMonth(filteredRecords).reverse().map((group) => ({
          ...group,
          records: [...group.records].reverse(),
        }))
    : []
  const sortedRecords = groupByMonth ? [] : sortRecords(filteredRecords, sort)

  function updateParam(key: string, value: string) {
    const next = new URLSearchParams(searchParams)
    if (
      value === 'all' ||
      (key === 'view' && value === 'calendar') ||
      (key === 'sort' && value === 'latest') ||
      ((key === 'fav' || key === 'dawn') && value === '0')
    ) {
      next.delete(key)
    } else {
      next.set(key, value)
    }
    setSearchParams(next, { replace: true })
  }

  return (
    <section className="page records-page">
      <div className="records-view-tabs" role="tablist" aria-label="보기 방식">
        <button
          aria-selected={view === 'calendar'}
          className="records-view-tab"
          onClick={() => updateParam('view', 'calendar')}
          role="tab"
          type="button"
        >
          📅 캘린더
        </button>
        <button
          aria-selected={view === 'list'}
          className="records-view-tab"
          onClick={() => updateParam('view', 'list')}
          role="tab"
          type="button"
        >
          🎟️ 티켓 목록
          <span className="records-view-count">{records.length}</span>
        </button>
      </div>

      {view === 'calendar' ? (
        <>
          <ul className="records-stats" aria-label="기록 요약">
            <li>
              <span aria-hidden="true">🎟️</span>
              <strong>{records.length}</strong>
              <small>전체 티켓</small>
            </li>
            <li>
              <span aria-hidden="true">📺</span>
              <strong>{homeCount}</strong>
              <small>집관</small>
            </li>
            <li>
              <span aria-hidden="true">🍻</span>
              <strong>{records.length - homeCount}</strong>
              <small>단관</small>
            </li>
          </ul>
          <Calendar records={records} />
          <Link className="records-stats-more" to={ROUTES.stats}>
            📊 달마다 본 경기·시즌 진행도 보기 →
          </Link>
        </>
      ) : records.length === 0 ? (
        <EmptyState
          action={{ label: '첫 기록 남기기', to: ROUTES.matches }}
          description="경기를 기록하면 여기에 티켓으로 모여요."
          title="아직 기록이 없어요"
          variant="note"
        />
      ) : (
        <>
          <div className="records-search-row">
            <label className="records-search">
              <span aria-hidden="true">🔍</span>
              <input
                aria-label="기록 검색"
                onChange={(event) => setQuery(event.currentTarget.value)}
                placeholder="제목, 팀, 키워드, 선수로 찾기"
                type="search"
                value={query}
              />
            </label>
            <select
              aria-label="정렬"
              className="records-sort"
              onChange={(event) => updateParam('sort', event.currentTarget.value)}
              value={sort}
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div className="records-filters">
            <div className="records-chips" aria-label="대회 필터">
              <button
                aria-pressed={competitionFilter === 'all'}
                className="records-chip"
                onClick={() => updateParam('competition', 'all')}
                type="button"
              >
                전체 대회
              </button>
              {competitions.map((id: CompetitionId) => (
                <button
                  aria-pressed={competitionFilter === id}
                  className="records-chip"
                  key={id}
                  onClick={() => updateParam('competition', id)}
                  type="button"
                >
                  {getCompetitionName(id)}
                </button>
              ))}
            </div>
            <div className="records-chips" aria-label="관람 유형 필터">
              {WATCH_FILTERS.map(({ value, label }) => (
                <button
                  aria-pressed={watchFilter === value}
                  className="records-chip records-chip--small"
                  key={value}
                  onClick={() => updateParam('watch', value)}
                  type="button"
                >
                  {label}
                </button>
              ))}
              <button
                aria-pressed={dawnOnly}
                className="records-chip records-chip--small"
                onClick={() => updateParam('dawn', dawnOnly ? '0' : '1')}
                type="button"
              >
                🌙 새벽
              </button>
              {settings.favoriteTeam && (
                <button
                  aria-pressed={favoriteOnly}
                  className="records-chip records-chip--small"
                  onClick={() => updateParam('fav', favoriteOnly ? '0' : '1')}
                  type="button"
                >
                  ⭐ {settings.favoriteTeam}
                </button>
              )}
            </div>
          </div>

          {filteredRecords.length === 0 ? (
            <p className="records-no-result">
              {query.trim()
                ? `'${query.trim()}'에 맞는 기록이 없어요.`
                : '조건에 맞는 기록이 없어요. 필터를 바꿔 보세요.'}
            </p>
          ) : !groupByMonth ? (
            <ul className="ticket-list">
              {sortedRecords.map((record) => (
                <li key={record.id}>
                  <TicketCard record={record} />
                </li>
              ))}
            </ul>
          ) : (
            monthGroups.map(({ month, records: monthRecords }) => (
              <section className="records-month" key={month}>
                <h2 className="records-month-heading">
                  {Number(month.slice(0, 4))}년 {Number(month.slice(5, 7))}월
                  <span>{monthRecords.length}경기</span>
                </h2>
                <ul className="ticket-list">
                  {monthRecords.map((record) => (
                    <li key={record.id}>
                      <TicketCard record={record} />
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </>
      )}
    </section>
  )
}

export default RecordsPage
