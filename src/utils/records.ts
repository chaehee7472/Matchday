import { deletePhotos } from './photoStore'
import { toKoreanTeamName } from '../constants/teams'
import { LIMITS } from '../constants/limits'
import { CURRENT_SEASON } from '../constants/leagues'
import type { MatchRecord } from '../types'
import { loadData, saveData } from './storage'
import { clearDraftMatch } from './draftMatch'
import { isDawnKst } from './date'
import { markRecordDeleted } from './syncMeta'

const EPL_TOTAL_ROUNDS = 38

export type NewMatchRecord = Omit<
  MatchRecord,
  'id' | 'createdAt' | 'updatedAt'
>

export type MatchRecordUpdates = Partial<
  Omit<MatchRecord, 'id' | 'createdAt' | 'updatedAt'>
>

export interface EplProgress {
  /** 기록한 EPL 라운드 수(같은 라운드 여러 경기는 1번) */
  rounds: number
  /** 0~100, 100이 상한 */
  percentage: number
  /** 기록한 라운드 번호 (오름차순) */
  recordedRounds: number[]
  /** 진행도에 들어간 EPL 기록 수 */
  matchCount: number
  homeCount: number
  venueCount: number
}

function saveRecords(records: MatchRecord[]): void {
  if (!saveData({ schemaVersion: 1, records })) {
    throw new Error('Failed to save Matchday records.')
  }
}

function assertPhotoLimit(record: Pick<MatchRecord, 'photoIds'>): void {
  if (record.photoIds.length > LIMITS.photos) {
    throw new RangeError(`A match record can have at most ${LIMITS.photos} photos.`)
  }
}

export function getRecords(): MatchRecord[] {
  return loadData().records
}

export function getRecordById(id: string): MatchRecord | undefined {
  return getRecords().find((record) => record.id === id)
}

export function addRecord(
  record: NewMatchRecord,
): MatchRecord {
  assertPhotoLimit(record)

  const timestamp = new Date().toISOString()
  const newRecord: MatchRecord = {
    ...record,
    id: crypto.randomUUID(),
    createdAt: timestamp,
    updatedAt: timestamp,
  }

  saveRecords([...getRecords(), newRecord])
  if (!clearDraftMatch()) {
    console.error('The saved record left a Matchday draft in sessionStorage.')
  }
  return newRecord
}

export function updateRecord(
  id: string,
  updates: MatchRecordUpdates,
): MatchRecord | undefined {
  const records = getRecords()
  const index = records.findIndex((record) => record.id === id)
  if (index === -1) return undefined

  const updatedRecord: MatchRecord = {
    ...records[index],
    ...updates,
    id,
    createdAt: records[index].createdAt,
    updatedAt: new Date().toISOString(),
  }
  assertPhotoLimit(updatedRecord)

  const updatedRecords = [...records]
  updatedRecords[index] = updatedRecord
  saveRecords(updatedRecords)
  return updatedRecord
}

export async function deleteRecord(id: string): Promise<boolean> {
  const records = getRecords()
  const record = records.find((item) => item.id === id)
  if (!record) return false

  markRecordDeleted(id)
  saveRecords(records.filter((item) => item.id !== id))
  try {
    await deletePhotos(record.photoIds)
  } catch (error) {
    console.error(
      'Record deleted, but its photos could not be removed. They will be cleaned up on the next app start.',
      error,
    )
  }
  return true
}

/**
 * EPL 진행도: 이번 시즌 EPL 기록의 라운드(1~38) 개수 / 38.
 * 응원팀이 아닌 경기도, 집관·단관 모두 인정해요.
 * 예) R1, R1, R3 기록 → 2라운드 / 38 = 5%
 */
export function calculateEplProgress(
  records: MatchRecord[],
  season: string = CURRENT_SEASON,
): EplProgress {
  const eplRecords = records.filter(
    (record) =>
      record.competition === 'EPL' &&
      record.season === season &&
      record.round !== undefined &&
      Number.isInteger(record.round) &&
      record.round >= 1 &&
      record.round <= EPL_TOTAL_ROUNDS,
  )
  const recordedRounds = Array.from(
    new Set(eplRecords.map((record) => record.round as number)),
  ).sort((first, second) => first - second)
  const rounds = recordedRounds.length

  return {
    rounds,
    percentage: Math.min(100, Math.round((rounds / EPL_TOTAL_ROUNDS) * 100)),
    recordedRounds,
    matchCount: eplRecords.length,
    homeCount: eplRecords.filter((record) => record.watchType === 'home')
      .length,
    venueCount: eplRecords.filter((record) => record.watchType === 'venue')
      .length,
  }
}

export function getEplProgress(): EplProgress {
  return calculateEplProgress(getRecords())
}

/** 한국시간 0시~5시 59분에 시작한 경기면 true (킥오프 시간이 있을 때만) */
export function isDawnRecord(record: Pick<MatchRecord, 'kickoff'>): boolean {
  return Boolean(record.kickoff && isDawnKst(record.kickoff))
}

export function getDawnTag(watchType?: MatchRecord['watchType'] | ''): string {
  return watchType === 'venue' ? '🌙 새벽 단관' : '🌙 새벽 집관'
}

export function getAutoTags(
  record: Pick<MatchRecord, 'round' | 'homeTeam' | 'awayTeam'> &
    Partial<Pick<MatchRecord, 'kickoff' | 'watchType'>>,
): string[] {
  const tags: string[] = []
  if (record.round !== undefined) tags.push(`R${record.round}`)
  tags.push(
    `${toKoreanTeamName(record.homeTeam)} vs ${toKoreanTeamName(record.awayTeam)}`,
  )
  if (isDawnRecord(record)) tags.push(getDawnTag(record.watchType))
  return tags
}
