import { getRoundFixturesCached } from '../api/cache'
import { ApiError } from '../api/client'
import { FAVORITE_TEAM_GROUPS } from '../constants/favoriteTeams'
import { CURRENT_SEASON, LEAGUES } from '../constants/leagues'
import type { CompetitionId, Fixture } from '../types'
import { isFavoriteTeam } from './settings'

const NEXT_MATCH_KEY = 'matchday:nextMatch'
const NEXT_MATCH_TTL = 30 * 60 * 1000
const MAX_REQUESTS = 8

const LEAGUE_TO_COMPETITION: Record<string, CompetitionId> = {
  프리미어리그: 'EPL',
  라리가: 'LALIGA',
  분데스리가: 'BUNDESLIGA',
  '세리에 A': 'SERIEA',
}

export function getFavoriteCompetition(team: string): CompetitionId | undefined {
  const group = FAVORITE_TEAM_GROUPS.find((item) => item.teams.includes(team))
  return group ? LEAGUE_TO_COMPETITION[group.league] : undefined
}

function getKickoffTime(fixture: Fixture): number {
  if (fixture.kickoffUtc) return Date.parse(fixture.kickoffUtc)
  return Date.parse(`${fixture.matchDateKst}T23:59:00+09:00`)
}

function isUpcoming(fixture: Fixture, now: number): boolean {
  return fixture.status !== 'finished' && getKickoffTime(fixture) > now
}

/** 시즌 시작(8월 중순)부터 지난 주 수로 지금 라운드를 어림해요. */
function guessRound(totalRounds: number, now: number): number {
  const seasonStart = Date.parse(`${CURRENT_SEASON.slice(0, 4)}-08-15T00:00:00+09:00`)
  const weeks = Math.floor((now - seasonStart) / (7 * 24 * 60 * 60 * 1000))
  return Math.min(totalRounds, Math.max(1, Math.round(weeks * 0.8) + 1))
}

interface CachedNextMatch {
  team: string
  savedAt: number
  fixture: Fixture | null
}

function readCache(team: string, now: number): Fixture | null | undefined {
  try {
    const cached = JSON.parse(localStorage.getItem(NEXT_MATCH_KEY) ?? 'null') as CachedNextMatch | null
    if (!cached || cached.team !== team || now - cached.savedAt > NEXT_MATCH_TTL) return undefined
    if (cached.fixture && getKickoffTime(cached.fixture) <= now) return undefined
    return cached.fixture
  } catch {
    return undefined
  }
}

function writeCache(team: string, fixture: Fixture | null, now: number) {
  try {
    localStorage.setItem(NEXT_MATCH_KEY, JSON.stringify({ team, fixture, savedAt: now }))
  } catch {
    // 캐시는 못 써도 괜찮아요.
  }
}

/**
 * 응원팀의 다음 리그 경기를 찾아요.
 * 라운드별 경기 목록(eventsround)을 어림한 라운드부터 앞뒤로 살펴봐요.
 * 찾지 못하면 null (시즌 종료·휴식기 등).
 */
export async function findNextMatch(team: string, now = Date.now()): Promise<Fixture | null> {
  const competition = getFavoriteCompetition(team)
  const totalRounds = LEAGUES.find((league) => league.id === competition)?.totalRounds
  if (!competition || !totalRounds) return null

  const cached = readCache(team, now)
  if (cached !== undefined) return cached

  const fixtureCache = new Map<number, Fixture | undefined>()
  let requests = 0
  async function teamFixture(round: number): Promise<Fixture | undefined> {
    if (fixtureCache.has(round)) return fixtureCache.get(round)
    requests += 1
    let found: Fixture | undefined
    try {
      const { fixtures } = await getRoundFixturesCached(competition as CompetitionId, round)
      found = fixtures.find(
        (fixture) => isFavoriteTeam(fixture.homeTeam, team) || isFavoriteTeam(fixture.awayTeam, team),
      )
    } catch (error) {
      if (!(error instanceof ApiError) || error.kind !== 'empty') throw error
    }
    fixtureCache.set(round, found)
    return found
  }

  let round = guessRound(totalRounds, now)
  let result: Fixture | null = null
  while (round >= 1 && round <= totalRounds && requests < MAX_REQUESTS) {
    const fixture = await teamFixture(round)
    if (fixture && isUpcoming(fixture, now)) {
      result = fixture
      // 한 라운드 앞에도 아직 안 한 경기가 있는지 확인해요.
      const previous = round > 1 ? await teamFixture(round - 1) : undefined
      if (previous && isUpcoming(previous, now) && requests < MAX_REQUESTS) {
        round -= 1
        continue
      }
      break
    }
    round += 1
  }

  writeCache(team, result, now)
  return result
}

export function getKickoffTimestamp(fixture: Fixture): number {
  return getKickoffTime(fixture)
}
