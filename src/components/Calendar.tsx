import { useMemo, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import type { Dayjs } from 'dayjs'
import { ROUTES } from '../constants/routes'
import { getCompetitionColor } from '../constants/competitionColors'
import type { MatchRecord } from '../types'
import { formatKstDate } from '../utils/date'
import { groupRecordsByDate } from '../utils/recordList'
import TicketCard from './TicketCard'
import {
  getCalendarDays,
  getCurrentKstDate,
  shiftCalendarMonth,
} from '../utils/calendar'

const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'] as const

interface CalendarProps {
  records: MatchRecord[]
}

function Calendar({ records }: CalendarProps) {
  const [today] = useState(getCurrentKstDate)
  const recordsByDate = useMemo(() => groupRecordsByDate(records), [records])
  const [displayedMonth, setDisplayedMonth] = useState<Dayjs>(() =>
    today.startOf('month'),
  )
  const [selectedDate, setSelectedDate] = useState<Dayjs>(() =>
    today.startOf('day'),
  )
  const days = getCalendarDays(displayedMonth, today)
  const monthKey = displayedMonth.format('YYYY-MM')
  const monthRecords = records.filter((record) =>
    record.matchDate.startsWith(monthKey),
  )
  const monthHomeCount = monthRecords.filter(
    (record) => record.watchType === 'home',
  ).length
  const selectedRecords =
    recordsByDate.get(selectedDate.format('YYYY-MM-DD')) ?? []

  function selectDate(date: Dayjs): void {
    setSelectedDate(date.startOf('day'))
    if (!date.isSame(displayedMonth, 'month')) {
      setDisplayedMonth(date.startOf('month'))
    }
  }

  return (
    <div className="calendar">
      <div className="calendar-month-control">
        <button
          aria-label="이전 달"
          className="calendar-month-arrow"
          onClick={() =>
            setDisplayedMonth((month) => shiftCalendarMonth(month, -1))
          }
          type="button"
        >
          ◀
        </button>
        <button
          aria-label={`${displayedMonth.format('YYYY.MM.')} 이번 달로 이동`}
          className="calendar-month-title"
          onClick={() =>
            setDisplayedMonth(getCurrentKstDate().startOf('month'))
          }
          type="button"
        >
          {displayedMonth.format('YYYY.MM.')}
        </button>
        <button
          aria-label="다음 달"
          className="calendar-month-arrow"
          onClick={() =>
            setDisplayedMonth((month) => shiftCalendarMonth(month, 1))
          }
          type="button"
        >
          ▶
        </button>
      </div>

      <div className="calendar-weekdays" aria-hidden="true">
        {WEEKDAYS.map((weekday, index) => (
          <span
            className={[
              'calendar-weekday',
              index === 5 ? 'calendar-weekday--saturday' : '',
              index === 6 ? 'calendar-weekday--sunday' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            key={weekday}
          >
            {weekday}
          </span>
        ))}
      </div>

      <div className="calendar-grid" role="group" aria-label="날짜 선택">
        {days.map(({ date, isCurrentMonth, isToday }) => {
          const isSelected = date.isSame(selectedDate, 'day')
          const dayRecords = recordsByDate.get(date.format('YYYY-MM-DD')) ?? []
          const firstRecord = dayRecords[0]
          const color = firstRecord
            ? getCompetitionColor(firstRecord.competition)
            : undefined
          const classNames = [
            'calendar-day',
            dayRecords.length > 0 ? 'calendar-day--recorded' : '',
            isCurrentMonth ? '' : 'calendar-day--outside',
            isToday ? 'calendar-day--today' : '',
            isSelected ? 'calendar-day--selected' : '',
          ]
            .filter(Boolean)
            .join(' ')

          return (
            <button
              aria-label={`${date.locale('ko').format('YYYY년 M월 D일')}${
                dayRecords.length > 0 ? `, 기록 ${dayRecords.length}개` : ''
              }`}
              aria-pressed={isSelected}
              className={classNames}
              key={date.format('YYYY-MM-DD')}
              onClick={() => selectDate(date)}
              type="button"
            >
              <span className="calendar-day-number">{date.date()}</span>
              <span className="calendar-day-space" aria-hidden="true" />
              {firstRecord && color && (
                <span
                  aria-hidden="true"
                  className="calendar-day-ticket"
                  style={
                    {
                      '--ticket-color': color.background,
                      '--ticket-color-text': color.text,
                    } as CSSProperties
                  }
                >
                  <span className="calendar-day-ticket-icon">
                    {firstRecord.watchType === 'home' ? '📺' : '🍻'}
                  </span>
                  <span className="calendar-day-ticket-text">
                    ★{firstRecord.rating}
                  </span>
                  {dayRecords.length > 1 && (
                    <span className="calendar-day-ticket-more">
                      +{dayRecords.length - 1}
                    </span>
                  )}
                </span>
              )}
            </button>
          )
        })}
      </div>

      <div className="calendar-summary">
        <span>
          {displayedMonth.format('M')}월 기록{' '}
          <strong>{monthRecords.length}경기</strong>
        </span>
        {monthRecords.length > 0 && (
          <span className="calendar-summary-split">
            📺 집관 {monthHomeCount} · 🍻 단관{' '}
            {monthRecords.length - monthHomeCount}
          </span>
        )}
      </div>

      <section
        className={`calendar-selected-day${
          selectedRecords.length > 0 ? ' calendar-selected-day--filled' : ''
        }`}
        aria-live="polite"
      >
        <h2>{formatKstDate(selectedDate.toISOString())}</h2>
        {selectedRecords.length > 0 ? (
          <ul className="ticket-list">
            {selectedRecords.map((record) => (
              <li key={record.id}>
                <TicketCard record={record} />
              </li>
            ))}
          </ul>
        ) : (
          <>
            <p>이날의 기록이 없어요</p>
            <Link className="calendar-record-link" to={ROUTES.matches}>
              기록하기
            </Link>
          </>
        )}
      </section>
    </div>
  )
}

export default Calendar
