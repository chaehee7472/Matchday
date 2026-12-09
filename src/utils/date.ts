import dayjs from 'dayjs'
import type { Dayjs } from 'dayjs'
import 'dayjs/locale/ko'
import timezone from 'dayjs/plugin/timezone'
import utc from 'dayjs/plugin/utc'

dayjs.extend(utc)
dayjs.extend(timezone)

const KST_TIMEZONE = 'Asia/Seoul'

/**
 * Example: '2026-12-08T19:30:00Z' -> 2026-12-09 04:30 in Asia/Seoul.
 */
export function toKstDayjs(iso: string): Dayjs {
  try {
    return dayjs(iso).tz(KST_TIMEZONE)
  } catch {
    return dayjs(Number.NaN).tz(KST_TIMEZONE)
  }
}

/**
 * Example: '2026-12-08T19:30:00Z' -> '2026.12.09 (수)'.
 */
export function formatKstDate(iso: string): string {
  const date = toKstDayjs(iso)
  return date.isValid() ? date.locale('ko').format('YYYY.MM.DD (dd)') : '-'
}

/**
 * Example: '2026-12-08T19:30:00Z' -> '2026.12.09 (수) 04:30'.
 */
export function formatKstDateTime(iso: string): string {
  const date = toKstDayjs(iso)
  return date.isValid()
    ? date.locale('ko').format('YYYY.MM.DD (dd) HH:mm')
    : '-'
}

/**
 * Example: '2026-12-08T19:30:00Z' -> true; '2026-12-09T01:00:00Z' -> false.
 */
export function isDawnKst(iso: string): boolean {
  const date = toKstDayjs(iso)
  return date.isValid() && date.hour() < 6
}
