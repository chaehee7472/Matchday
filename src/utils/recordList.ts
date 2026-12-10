import { LEAGUES } from '../constants/leagues'
import type { CompetitionId, MatchRecord } from '../types'
import { toKstDayjs } from './date'

const SHORT_COMPETITION_NAMES: Record<CompetitionId, string> = {
  EPL: 'EPL',
  LALIGA: 'LALIGA',
  BUNDESLIGA: 'BUNDES',
  SERIEA: 'SERIE A',
  UCL: 'UCL',
  UEL: 'UEL',
  FACUP: 'FA CUP',
  EFLCUP: 'EFL CUP',
}

export function getCompetitionName(id: CompetitionId): string {
  return LEAGUES.find((league) => league.id === id)?.name ?? id
}

export function getCompetitionShortName(id: CompetitionId): string {
  return SHORT_COMPETITION_NAMES[id]
}

/** 경기 시각(없으면 경기 날짜 0시) 기준 밀리초. 정렬에 써요. */
function getMatchTime(record: MatchRecord): number {
  if (record.kickoff) {
    const time = Date.parse(record.kickoff)
    if (!Number.isNaN(time)) return time
  }
  return Date.parse(`${record.matchDate}T00:00:00+09:00`)
}

/** 최신 경기 → 오래된 경기 순. 같은 경기 시각이면 나중에 쓴 기록이 먼저. */
export function sortRecordsLatestFirst(records: MatchRecord[]): MatchRecord[] {
  return [...records].sort(
    (first, second) =>
      getMatchTime(second) - getMatchTime(first) ||
      Date.parse(second.createdAt) - Date.parse(first.createdAt),
  )
}

/** 'YYYY-MM-DD'(한국 날짜) → 그날 기록 목록 */
export function groupRecordsByDate(
  records: MatchRecord[],
): Map<string, MatchRecord[]> {
  const groups = new Map<string, MatchRecord[]>()
  for (const record of sortRecordsLatestFirst(records)) {
    const list = groups.get(record.matchDate) ?? []
    list.push(record)
    groups.set(record.matchDate, list)
  }
  return groups
}

/** 'YYYY-MM' → 그 달 기록 목록(최신순) */
export function groupRecordsByMonth(
  records: MatchRecord[],
): Array<{ month: string; records: MatchRecord[] }> {
  const groups: Array<{ month: string; records: MatchRecord[] }> = []
  for (const record of sortRecordsLatestFirst(records)) {
    const month = record.matchDate.slice(0, 7)
    const last = groups.at(-1)
    if (last && last.month === month) last.records.push(record)
    else groups.push({ month, records: [record] })
  }
  return groups
}

/** 티켓에 쓰는 'MM.DD (요일) HH:mm' */
export function formatRecordDateTime(record: MatchRecord): string {
  if (record.kickoff) {
    const kickoff = toKstDayjs(record.kickoff)
    if (kickoff.isValid()) return kickoff.locale('ko').format('MM.DD (dd) HH:mm')
  }
  return toKstDayjs(`${record.matchDate}T00:00:00+09:00`)
    .locale('ko')
    .format('MM.DD (dd)')
}

export function getWatchTypeLabel(record: MatchRecord): string {
  return record.watchType === 'home' ? '📺 집관' : '🍻 단관'
}
