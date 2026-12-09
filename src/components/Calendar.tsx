import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Dayjs } from 'dayjs'
import { ROUTES } from '../constants/routes'
import { formatKstDate } from '../utils/date'
import {
  getCalendarDays,
  getCurrentKstDate,
  shiftCalendarMonth,
} from '../utils/calendar'

const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'] as const

function Calendar() {
  const [today] = useState(getCurrentKstDate)
  const [displayedMonth, setDisplayedMonth] = useState<Dayjs>(() =>
    today.startOf('month'),
  )
  const [selectedDate, setSelectedDate] = useState<Dayjs>(() =>
    today.startOf('day'),
  )
  const days = getCalendarDays(displayedMonth, today)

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
          aria-label="이번 달로 이동"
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
          const classNames = [
            'calendar-day',
            isCurrentMonth ? '' : 'calendar-day--outside',
            isToday ? 'calendar-day--today' : '',
            isSelected ? 'calendar-day--selected' : '',
          ]
            .filter(Boolean)
            .join(' ')

          return (
            <button
              aria-label={date.locale('ko').format('YYYY년 M월 D일')}
              aria-pressed={isSelected}
              className={classNames}
              key={date.format('YYYY-MM-DD')}
              onClick={() => selectDate(date)}
              type="button"
            >
              <span className="calendar-day-number">{date.date()}</span>
              <span className="calendar-day-space" aria-hidden="true" />
            </button>
          )
        })}
      </div>

      <div className="calendar-summary">이번 달 기록 0경기</div>

      <section className="calendar-selected-day" aria-live="polite">
        <h2>{formatKstDate(selectedDate.toISOString())}</h2>
        <p>이날의 기록이 없어요</p>
        <Link className="calendar-record-link" to={ROUTES.matches}>
          기록하기
        </Link>
      </section>
    </div>
  )
}

export default Calendar
