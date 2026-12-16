import { LIMITS } from '../constants/limits'
import type {
  CompetitionId,
  MatchRecord,
  MatchSource,
  WatchType,
} from '../types'

const STORAGE_KEY = 'matchday:data'
const SCHEMA_VERSION = 1
export const DATA_SAVED_EVENT = 'matchday:data-saved'

export interface StoredData {
  schemaVersion: 1
  records: MatchRecord[]
}

function isString(value: unknown): value is string {
  return typeof value === 'string'
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isString)
}

function isOptionalString(value: unknown): boolean {
  return value === undefined || isString(value)
}

function isCompetitionId(value: unknown): value is CompetitionId {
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

function isRecordTemplate(value: unknown): boolean {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }

  const template = value as Record<string, unknown>
  return (
    isOptionalString(template.oneLiner) &&
    isOptionalString(template.bestPlayer) &&
    isOptionalString(template.worstPlayer)
  )
}

export function isMatchRecord(value: unknown): value is MatchRecord {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }

  const record = value as Record<string, unknown>
  const isMatchSource = (source: unknown): source is MatchSource =>
    source === 'api' || source === 'manual'
  const isWatchType = (watchType: unknown): watchType is WatchType =>
    watchType === 'home' || watchType === 'venue'
  const isOptionalNumber = (number: unknown): boolean =>
    number === undefined ||
    (typeof number === 'number' && Number.isFinite(number))
  const hasValidDate = (date: string): boolean =>
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    !Number.isNaN(Date.parse(`${date}T00:00:00Z`)) &&
    new Date(`${date}T00:00:00Z`).toISOString().startsWith(date)
  const hasValidTimestamp = (timestamp: string): boolean =>
    !Number.isNaN(Date.parse(timestamp))

  return (
    isString(record.id) &&
    isString(record.createdAt) &&
    hasValidTimestamp(record.createdAt) &&
    isString(record.updatedAt) &&
    hasValidTimestamp(record.updatedAt) &&
    isCompetitionId(record.competition) &&
    isMatchSource(record.source) &&
    isOptionalString(record.externalEventId) &&
    isString(record.season) &&
    (record.round === undefined ||
      (typeof record.round === 'number' && Number.isInteger(record.round))) &&
    isString(record.matchDate) &&
    hasValidDate(record.matchDate) &&
    (record.kickoff === undefined ||
      (isString(record.kickoff) && hasValidTimestamp(record.kickoff))) &&
    isString(record.homeTeam) &&
    isString(record.awayTeam) &&
    isOptionalString(record.homeBadge) &&
    isOptionalString(record.awayBadge) &&
    isOptionalNumber(record.homeScore) &&
    isOptionalNumber(record.awayScore) &&
    isWatchType(record.watchType) &&
    isOptionalString(record.venueId) &&
    isString(record.title) &&
    Number.isInteger(record.rating) &&
    (record.rating as number) >= 1 &&
    (record.rating as number) <= 5 &&
    isOptionalString(record.content) &&
    isStringArray(record.keywords) &&
    isStringArray(record.photoIds) &&
    record.photoIds.length <= LIMITS.photos &&
    (record.template === undefined || isRecordTemplate(record.template))
  )
}

function isStoredData(value: unknown): value is StoredData {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }

  const data = value as Record<string, unknown>
  return (
    data.schemaVersion === SCHEMA_VERSION &&
    Array.isArray(data.records) &&
    data.records.every(isMatchRecord)
  )
}

function emptyData(): StoredData {
  return { schemaVersion: SCHEMA_VERSION, records: [] }
}

function backupInvalidData(raw: string): void {
  try {
    localStorage.setItem(`matchday:backup:${Date.now()}`, raw)
  } catch (error) {
    console.error('Failed to back up invalid Matchday data.', error)
  }
}

export function isStorageAvailable(): boolean {
  try {
    const testKey = `matchday:storage-test:${Date.now()}:${Math.random()}`
    localStorage.setItem(testKey, testKey)
    localStorage.removeItem(testKey)
    return true
  } catch {
    return false
  }
}

export function loadData(): StoredData {
  let raw: string | null

  try {
    raw = localStorage.getItem(STORAGE_KEY)
  } catch (error) {
    console.error('Failed to read Matchday data from localStorage.', error)
    return emptyData()
  }

  if (raw === null) return emptyData()

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    backupInvalidData(raw)
    return emptyData()
  }

  if (!isStoredData(parsed)) {
    backupInvalidData(raw)
    return emptyData()
  }

  return parsed
}

export function saveData(data: StoredData): boolean {
  try {
    if (!isStoredData(data)) return false
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    // 계정 연동이 켜져 있으면 이 신호를 듣고 잠시 뒤 서버와 맞춰요.
    window.dispatchEvent(new Event(DATA_SAVED_EVENT))
    return true
  } catch {
    return false
  }
}
