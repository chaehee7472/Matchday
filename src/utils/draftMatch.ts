import { LIMITS } from '../constants/limits'
import { toKstDayjs } from './date'
import type { DraftMatch, Fixture, ManualMatchDraft } from '../types'

export const DRAFT_MATCH_STORAGE_KEY = 'matchday:draftMatch'

function isCompetitionId(value: unknown): value is ManualMatchDraft['competition'] {
  return (
    value === 'EPL' ||
    value === 'LALIGA' ||
    value === 'BUNDESLIGA' ||
    value === 'SERIEA' ||
    value === 'UCL' ||
    value === 'UEL' ||
    value === 'FACUP' ||
    value === 'EFLCUP'
  )
}

function isOptionalScore(value: unknown): boolean {
  return (
    value === undefined ||
    (typeof value === 'number' && Number.isInteger(value) && value >= 0)
  )
}

function isMatchDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }
  const date = toKstDayjs(`${value}T00:00:00+09:00`)
  return date.isValid() && date.format('YYYY-MM-DD') === value
}

function isMatchTime(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const match = /^(\d{2}):(\d{2})$/.exec(value)
  return Boolean(
    match &&
      Number(match[1]) <= 23 &&
      Number(match[2]) <= 59,
  )
}

function isFixture(value: unknown): value is Fixture {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }
  const fixture = value as Record<string, unknown>
  return (
    typeof fixture.eventId === 'string' &&
    isCompetitionId(fixture.competition) &&
    typeof fixture.season === 'string' &&
    typeof fixture.round === 'number' &&
    typeof fixture.homeTeam === 'string' &&
    typeof fixture.awayTeam === 'string' &&
    (fixture.homeScore === null ||
      (typeof fixture.homeScore === 'number' &&
        Number.isInteger(fixture.homeScore))) &&
    (fixture.awayScore === null ||
      (typeof fixture.awayScore === 'number' &&
        Number.isInteger(fixture.awayScore))) &&
    isMatchDate(fixture.matchDateKst) &&
    (fixture.status === 'scheduled' ||
      fixture.status === 'finished' ||
      fixture.status === 'postponed' ||
      fixture.status === 'unknown')
  )
}

function isManualMatchDraft(value: unknown): value is ManualMatchDraft {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }
  const draft = value as Record<string, unknown>
  return (
    draft.source === 'manual' &&
    isCompetitionId(draft.competition) &&
    typeof draft.season === 'string' &&
    (draft.round === undefined ||
      (typeof draft.round === 'number' &&
        Number.isInteger(draft.round) &&
        draft.round >= 1)) &&
    (draft.roundStage === undefined || typeof draft.roundStage === 'string') &&
    isMatchDate(draft.matchDateKst) &&
    typeof draft.homeTeam === 'string' &&
    draft.homeTeam.trim().length > 0 &&
    draft.homeTeam.trim().length <= LIMITS.playerNameCharacters &&
    typeof draft.awayTeam === 'string' &&
    draft.awayTeam.trim().length > 0 &&
    draft.awayTeam.trim().length <= LIMITS.playerNameCharacters &&
    draft.homeTeam.trim().replace(/\s+/g, '').toLowerCase() !==
      draft.awayTeam.trim().replace(/\s+/g, '').toLowerCase() &&
    (draft.kickoffTimeKst === undefined ||
      isMatchTime(draft.kickoffTimeKst)) &&
    isOptionalScore(draft.homeScore) &&
    isOptionalScore(draft.awayScore) &&
    ((draft.homeScore === undefined) === (draft.awayScore === undefined))
  )
}

function isDraftMatch(value: unknown): value is DraftMatch {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }
  const draft = value as Record<string, unknown>
  if (draft.source === 'api') return isFixture(draft.fixture)
  return isManualMatchDraft(value)
}

export function loadDraftMatch(): DraftMatch | null {
  try {
    const raw = sessionStorage.getItem(DRAFT_MATCH_STORAGE_KEY)
    if (!raw) return null
    const value: unknown = JSON.parse(raw)
    if (isDraftMatch(value)) return value

    console.error('Stored Matchday draft has an invalid shape.')
    return null
  } catch (error) {
    console.error('Failed to read Matchday draft from sessionStorage.', error)
    return null
  }
}

export function saveDraftMatch(draft: DraftMatch): boolean {
  try {
    sessionStorage.setItem(DRAFT_MATCH_STORAGE_KEY, JSON.stringify(draft))
    return true
  } catch (error) {
    console.error('Failed to save Matchday draft to sessionStorage.', error)
    return false
  }
}

export function clearDraftMatch(): boolean {
  try {
    sessionStorage.removeItem(DRAFT_MATCH_STORAGE_KEY)
    return true
  } catch (error) {
    console.error('Failed to clear Matchday draft from sessionStorage.', error)
    return false
  }
}

export function toDraftFixture(draft: ManualMatchDraft): Fixture {
  const todayKst = toKstDayjs(new Date().toISOString()).format('YYYY-MM-DD')
  const hasScore =
    draft.homeScore !== undefined && draft.awayScore !== undefined
  const kickoffUtc =
    draft.kickoffTimeKst !== undefined
      ? toKstDayjs(
          `${draft.matchDateKst}T${draft.kickoffTimeKst}:00+09:00`,
        ).toISOString()
      : undefined

  return {
    eventId: 'manual-draft',
    competition: draft.competition,
    season: draft.season,
    round: draft.round ?? 0,
    homeTeam: draft.homeTeam,
    awayTeam: draft.awayTeam,
    homeScore: draft.homeScore ?? null,
    awayScore: draft.awayScore ?? null,
    matchDateKst: draft.matchDateKst,
    ...(draft.kickoffTimeKst ? { kickoffTimeKst: draft.kickoffTimeKst } : {}),
    ...(kickoffUtc ? { kickoffUtc } : {}),
    status:
      draft.matchDateKst > todayKst
        ? 'scheduled'
        : hasScore
          ? 'finished'
          : 'unknown',
  }
}
