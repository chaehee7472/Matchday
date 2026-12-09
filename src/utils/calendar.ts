import type { Dayjs } from 'dayjs'
import { toKstDayjs } from './date'

export interface CalendarDay {
  date: Dayjs
  isCurrentMonth: boolean
  isToday: boolean
}

export function getCurrentKstDate(): Dayjs {
  return toKstDayjs(new Date().toISOString())
}

export function getCalendarDays(
  displayedMonth: Dayjs,
  today: Dayjs,
): CalendarDay[] {
  const monthStart = displayedMonth.startOf('month')
  const mondayOffset = (monthStart.day() + 6) % 7
  const firstDay = monthStart.subtract(mondayOffset, 'day')

  return Array.from({ length: 42 }, (_, index): CalendarDay => {
    const date = firstDay.add(index, 'day')

    return {
      date,
      isCurrentMonth:
        date.month() === monthStart.month() &&
        date.year() === monthStart.year(),
      isToday: date.isSame(today, 'day'),
    }
  })
}

export function shiftCalendarMonth(month: Dayjs, amount: number): Dayjs {
  return month.add(amount, 'month').startOf('month')
}
