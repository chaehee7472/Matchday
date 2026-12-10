import { CURRENT_SEASON } from '../constants/leagues'
import type { CompetitionId, Fixture } from '../types'
import { ApiError } from './client'
import { getRoundFixtures } from './fixtures'

const CACHE_NAMESPACE = 'matchday:cache:'
const CACHE_PREFIX = `${CACHE_NAMESPACE}v2:`
const CACHE_MAX_ENTRIES = 40
const FINISHED_CACHE_TTL = 7 * 24 * 60 * 60 * 1000
const ACTIVE_CACHE_TTL = 30 * 60 * 1000
const pendingRequests = new Map<string, Promise<CachedFixtures>>()

interface FixtureCacheEntry {
  savedAt: string
  fixtures: Fixture[]
}

export interface CachedFixtures {
  fixtures: Fixture[]
  fromCache: boolean
  isStale: boolean
}

function getCacheKey(
  competition: CompetitionId,
  season: string,
  round: number,
): string {
  return `${CACHE_PREFIX}${competition}:${season}:${round}`
}

function isFixture(value: unknown): value is Fixture {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }

  const fixture = value as Record<string, unknown>
  return (
    !('homeTeamKo' in fixture) &&
    !('awayTeamKo' in fixture) &&
    typeof fixture.eventId === 'string' &&
    typeof fixture.competition === 'string' &&
    typeof fixture.season === 'string' &&
    typeof fixture.round === 'number' &&
    typeof fixture.homeTeam === 'string' &&
    typeof fixture.awayTeam === 'string' &&
    (fixture.homeScore === null || typeof fixture.homeScore === 'number') &&
    (fixture.awayScore === null || typeof fixture.awayScore === 'number') &&
    typeof fixture.matchDateKst === 'string' &&
    (fixture.status === 'scheduled' ||
      fixture.status === 'finished' ||
      fixture.status === 'postponed' ||
      fixture.status === 'unknown')
  )
}

function isCacheEntry(value: unknown): value is FixtureCacheEntry {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }

  const entry = value as Record<string, unknown>
  return (
    typeof entry.savedAt === 'string' &&
    Number.isFinite(Date.parse(entry.savedAt)) &&
    Array.isArray(entry.fixtures) &&
    entry.fixtures.every(isFixture)
  )
}

function readCacheEntry(key: string): FixtureCacheEntry | undefined {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return undefined

    const parsed: unknown = JSON.parse(raw)
    return isCacheEntry(parsed) ? parsed : undefined
  } catch {
    return undefined
  }
}

function getCacheKeys(): string[] {
  try {
    const keys: string[] = []
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index)
      if (key?.startsWith(CACHE_PREFIX)) keys.push(key)
    }
    return keys
  } catch {
    return []
  }
}

function clearLegacyFixtureCache(): void {
  try {
    const legacyKeys: string[] = []
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index)
      if (key?.startsWith(CACHE_NAMESPACE) && !key.startsWith(CACHE_PREFIX)) {
        legacyKeys.push(key)
      }
    }
    for (const key of legacyKeys) {
      try {
        localStorage.removeItem(key)
      } catch (error) {
        console.error(`Failed to remove legacy fixture cache: ${key}`, error)
      }
    }
  } catch (error) {
    console.error('Failed to remove legacy fixture cache entries.', error)
  }
}

clearLegacyFixtureCache()

export function clearFixtureCache(): void {
  for (const key of getCacheKeys()) {
    try {
      localStorage.removeItem(key)
    } catch {
      return
    }
  }
}

function pruneOldestCacheEntries(): void {
  const entries = getCacheKeys()
    .map((key) => {
      const entry = readCacheEntry(key)
      return { key, savedAt: entry ? Date.parse(entry.savedAt) : 0 }
    })
    .sort((left, right) => left.savedAt - right.savedAt)

  for (const { key } of entries.slice(0, Math.max(0, entries.length - CACHE_MAX_ENTRIES))) {
    try {
      localStorage.removeItem(key)
    } catch {
      return
    }
  }
}

function writeCacheEntry(key: string, fixtures: Fixture[]): void {
  try {
    localStorage.setItem(
      key,
      JSON.stringify({ savedAt: new Date().toISOString(), fixtures }),
    )
    pruneOldestCacheEntries()
  } catch {
    clearFixtureCache()
    try {
      localStorage.setItem(
        key,
        JSON.stringify({ savedAt: new Date().toISOString(), fixtures }),
      )
      pruneOldestCacheEntries()
    } catch {
      return
    }
  }
}

function isCacheExpired(entry: FixtureCacheEntry): boolean {
  const allFinished =
    entry.fixtures.length > 0 &&
    entry.fixtures.every((fixture) => fixture.status === 'finished')
  const ttl = allFinished ? FINISHED_CACHE_TTL : ACTIVE_CACHE_TTL
  return Date.now() - Date.parse(entry.savedAt) >= ttl
}

export async function getRoundFixturesCached(
  competition: CompetitionId,
  round: number,
  season = CURRENT_SEASON,
): Promise<CachedFixtures> {
  const key = getCacheKey(competition, season, round)
  const cached = readCacheEntry(key)
  if (cached && !isCacheExpired(cached)) {
    return { fixtures: cached.fixtures, fromCache: true, isStale: false }
  }

  const pendingRequest = pendingRequests.get(key)
  if (pendingRequest) return pendingRequest

  const request = (async (): Promise<CachedFixtures> => {
    try {
      const fixtures = await getRoundFixtures(competition, round, season)
      writeCacheEntry(key, fixtures)
      return { fixtures, fromCache: false, isStale: false }
    } catch (error) {
      if (cached && error instanceof ApiError) {
        return { fixtures: cached.fixtures, fromCache: true, isStale: true }
      }
      throw error
    }
  })()

  pendingRequests.set(key, request)
  try {
    return await request
  } finally {
    if (pendingRequests.get(key) === request) {
      pendingRequests.delete(key)
    }
  }
}
