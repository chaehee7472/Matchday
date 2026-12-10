import dayjs from 'dayjs'
import { toKoreanTeamName } from '../constants/teams'
import type { CompetitionId, MatchRecord } from '../types'
import { calculateEplProgress, isDawnRecord, type EplProgress } from './records'

export interface MonthStats {
  /** 'YYYY-MM' */
  month: string
  total: number
  homeCount: number
  venueCount: number
  dawnCount: number
  /** 소수 첫째 자리, 기록이 없으면 0 */
  averageRating: number
  byCompetition: Array<{ competition: CompetitionId; count: number }>
  /** 가장 많이 본 팀(한글명)과 횟수 */
  topTeam?: { name: string; count: number }
  /** 별점이 가장 높은 기록(같으면 최근 경기) */
  bestRecord?: MatchRecord
}

export function getMonthKey(record: MatchRecord): string {
  return record.matchDate.slice(0, 7)
}

export function calculateMonthStats(
  records: MatchRecord[],
  month: string,
): MonthStats {
  const list = records.filter((record) => getMonthKey(record) === month)
  const competitionCounts = new Map<CompetitionId, number>()
  const teamCounts = new Map<string, number>()
  for (const record of list) {
    competitionCounts.set(
      record.competition,
      (competitionCounts.get(record.competition) ?? 0) + 1,
    )
    for (const team of [record.homeTeam, record.awayTeam]) {
      const name = toKoreanTeamName(team)
      teamCounts.set(name, (teamCounts.get(name) ?? 0) + 1)
    }
  }
  const topTeamEntry = [...teamCounts.entries()].sort(
    (first, second) => second[1] - first[1],
  )[0]
  const bestRecord = [...list].sort(
    (first, second) =>
      second.rating - first.rating ||
      second.matchDate.localeCompare(first.matchDate),
  )[0]
  const ratingSum = list.reduce((sum, record) => sum + record.rating, 0)

  return {
    month,
    total: list.length,
    homeCount: list.filter((record) => record.watchType === 'home').length,
    venueCount: list.filter((record) => record.watchType === 'venue').length,
    dawnCount: list.filter(isDawnRecord).length,
    averageRating: list.length
      ? Math.round((ratingSum / list.length) * 10) / 10
      : 0,
    byCompetition: [...competitionCounts.entries()]
      .map(([competition, count]) => ({ competition, count }))
      .sort((first, second) => second.count - first.count),
    topTeam:
      topTeamEntry && topTeamEntry[1] > 1
        ? { name: topTeamEntry[0], count: topTeamEntry[1] }
        : undefined,
    bestRecord,
  }
}

/**
 * 시즌(예: '2026-2027') 안의 달 목록: 8월 ~ 다음 해 5월.
 */
export function getSeasonMonths(season: string): string[] {
  const startYear = Number(season.slice(0, 4))
  const start = dayjs(`${startYear}-08-01`)
  return Array.from({ length: 10 }, (_, index) =>
    start.add(index, 'month').format('YYYY-MM'),
  )
}

export function countByMonth(
  records: MatchRecord[],
  months: string[],
): Array<{ month: string; count: number }> {
  return months.map((month) => ({
    month,
    count: records.filter((record) => getMonthKey(record) === month).length,
  }))
}

export interface SeasonProgress extends EplProgress {
  season: string
}

/** EPL 기록이 있는 시즌 + 이번 시즌, 최신 시즌이 먼저 */
export function calculateSeasonProgressList(
  records: MatchRecord[],
  currentSeason: string,
): SeasonProgress[] {
  const seasons = new Set<string>([currentSeason])
  for (const record of records) {
    if (record.competition === 'EPL' && /^\d{4}-\d{4}$/.test(record.season)) {
      seasons.add(record.season)
    }
  }
  return [...seasons]
    .sort((first, second) => second.localeCompare(first))
    .map((season) => ({
      season,
      ...calculateEplProgress(records, season),
    }))
}

export function formatSeasonLabel(season: string): string {
  const [start, end] = season.split('-')
  return end ? `${start.slice(2)}/${end.slice(2)} 시즌` : season
}
