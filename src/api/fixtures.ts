import { getRoundEventsUrl } from '../constants/api'
import { CURRENT_SEASON, LEAGUES } from '../constants/leagues'
import type { CompetitionId, Fixture } from '../types'
import { toKstDayjs } from '../utils/date'
import { ApiError, fetchJson } from './client'

export interface TheSportsDbEvent {
  idEvent?: string | null
  intRound?: string | number | null
  strSeason?: string | null
  strTimestamp?: string | null
  dateEvent?: string | null
  strTime?: string | null
  strHomeTeam?: string | null
  strAwayTeam?: string | null
  strHomeTeamBadge?: string | null
  strAwayTeamBadge?: string | null
  intHomeScore?: string | number | null
  intAwayScore?: string | number | null
  strStatus?: string | null
  strPostponed?: string | null
  strVenue?: string | null
}

interface TheSportsDbRoundResponse {
  events?: unknown
}

interface KickoffParts {
  kickoffUtc: string
  matchDateKst: string
  kickoffTimeKst: string
}

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

function asUtcIso(value: string): string {
  const normalized = value.trim().replace(' ', 'T')
  return /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized)
    ? normalized
    : `${normalized}Z`
}

function getKickoffParts(value: string): KickoffParts | undefined {
  const utcValue = asUtcIso(value)
  const kst = toKstDayjs(utcValue)
  if (!kst.isValid()) return undefined

  return {
    kickoffUtc: kst.toISOString(),
    matchDateKst: kst.format('YYYY-MM-DD'),
    kickoffTimeKst: kst.format('HH:mm'),
  }
}

function isValidDate(value: string): boolean {
  return toKstDayjs(`${value}T00:00:00Z`).isValid()
}

function parseScore(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null
  const score = Number(value)
  return Number.isFinite(score) ? score : null
}

function parseStatus(
  statusValue: string | null | undefined,
  postponedValue: string | null | undefined,
): Fixture['status'] {
  const status = statusValue?.trim().toUpperCase() ?? ''
  if (['FT', 'AET', 'PEN'].includes(status)) return 'finished'
  if (
    postponedValue?.trim().toLowerCase() === 'yes' ||
    status.includes('POSTPONED')
  ) {
    return 'postponed'
  }
  if (status === '' || status === 'NS') return 'scheduled'
  return 'unknown'
}

export function toFixture(
  rawEvent: TheSportsDbEvent,
  competition: CompetitionId,
): Fixture | null {
  const eventId = nonEmptyString(rawEvent.idEvent)
  const homeTeam = nonEmptyString(rawEvent.strHomeTeam)
  const awayTeam = nonEmptyString(rawEvent.strAwayTeam)
  if (!eventId || !homeTeam || !awayTeam) return null

  const timestamp = nonEmptyString(rawEvent.strTimestamp)
  const dateEvent = nonEmptyString(rawEvent.dateEvent)
  const timeEvent = nonEmptyString(rawEvent.strTime)
  let kickoff = timestamp ? getKickoffParts(timestamp) : undefined

  if (!kickoff && dateEvent && timeEvent) {
    kickoff = getKickoffParts(`${dateEvent}T${timeEvent}`)
  }

  const matchDateKst =
    kickoff?.matchDateKst ??
    (dateEvent && isValidDate(dateEvent) ? dateEvent : undefined)
  if (!matchDateKst) return null

  const parsedRound = Number.parseInt(String(rawEvent.intRound ?? ''), 10)
  const season = nonEmptyString(rawEvent.strSeason) ?? CURRENT_SEASON
  const homeBadge = nonEmptyString(rawEvent.strHomeTeamBadge)
  const awayBadge = nonEmptyString(rawEvent.strAwayTeamBadge)
  const venue = nonEmptyString(rawEvent.strVenue)

  return {
    eventId,
    competition,
    season,
    round: Number.isInteger(parsedRound) ? parsedRound : 0,
    homeTeam,
    awayTeam,
    ...(homeBadge ? { homeBadge } : {}),
    ...(awayBadge ? { awayBadge } : {}),
    homeScore: parseScore(rawEvent.intHomeScore),
    awayScore: parseScore(rawEvent.intAwayScore),
    ...(kickoff ? { kickoffUtc: kickoff.kickoffUtc } : {}),
    matchDateKst,
    ...(kickoff ? { kickoffTimeKst: kickoff.kickoffTimeKst } : {}),
    status: parseStatus(rawEvent.strStatus, rawEvent.strPostponed),
    ...(venue ? { venue } : {}),
  }
}

function getSortTimestamp(fixture: Fixture): number {
  if (fixture.kickoffUtc) return Date.parse(fixture.kickoffUtc)
  return toKstDayjs(`${fixture.matchDateKst}T00:00:00+09:00`).valueOf()
}

export async function getRoundFixtures(
  competition: CompetitionId,
  round: number,
  season = CURRENT_SEASON,
): Promise<Fixture[]> {
  const league = LEAGUES.find((item) => item.id === competition)
  if (!league?.apiLeagueId) throw new ApiError('empty')

  const response = await fetchJson<TheSportsDbRoundResponse>(
    getRoundEventsUrl(league.apiLeagueId, round, season),
  )
  if (!Array.isArray(response.events)) throw new ApiError('parse')

  return response.events
    .map((rawEvent: unknown) =>
      rawEvent && typeof rawEvent === 'object'
        ? toFixture(rawEvent as TheSportsDbEvent, competition)
        : null,
    )
    .filter((fixture): fixture is Fixture => fixture !== null)
    .map((fixture) => ({ ...fixture, round, season }))
    .sort((left, right) => getSortTimestamp(left) - getSortTimestamp(right))
}
