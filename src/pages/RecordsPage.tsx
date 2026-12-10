import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import Calendar from '../components/Calendar'
import TicketCard from '../components/TicketCard'
import { EmptyState } from '../components/common'
import { ROUTES } from '../constants/routes'
import { useRecords } from '../hooks/useRecords'
import type { CompetitionId, WatchType } from '../types'
import {
  getCompetitionName,
  groupRecordsByMonth,
} from '../utils/recordList'
import './RecordsPage.css'

type View = 'calendar' | 'list'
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

  const competitions = useMemo(
    () =>
      Array.from(new Set(records.map((record) => record.competition))),
    [records],
  )

  const filteredRecords = records.filter(
    (record) =>
      (competitionFilter === 'all' ||
        record.competition === competitionFilter) &&
      (watchFilter === 'all' || record.watchType === watchFilter),
  )
  const monthGroups = groupRecordsByMonth(filteredRecords)

  function updateParam(key: string, value: string) {
    const next = new URLSearchParams(searchParams)
    if (value === 'all' || (key === 'view' && value === 'calendar')) {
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
        <Calendar records={records} />
      ) : records.length === 0 ? (
        <EmptyState
          action={{ label: '첫 기록 남기기', to: ROUTES.matches }}
          description="경기를 기록하면 여기에 티켓으로 모여요."
          title="아직 기록이 없어요"
          variant="note"
        />
      ) : (
        <>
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
            </div>
          </div>

          {monthGroups.length === 0 ? (
            <p className="records-no-result">
              조건에 맞는 기록이 없어요. 필터를 바꿔 보세요.
            </p>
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
