import { deletePhotos } from './photoStore'
import { toKoreanTeamName } from '../constants/teams'
import { LIMITS } from '../constants/limits'
import type { MatchRecord } from '../types'
import { loadData, saveData } from './storage'
import { clearDraftMatch } from './draftMatch'

const EPL_TOTAL_ROUNDS = 38

export type NewMatchRecord = Omit<
  MatchRecord,
  'id' | 'createdAt' | 'updatedAt'
>

export type MatchRecordUpdates = Partial<
  Omit<MatchRecord, 'id' | 'createdAt' | 'updatedAt'>
>

export interface EplProgress {
  rounds: number
  percentage: number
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

export function getEplProgress(): EplProgress {
  const rounds = new Set(
    getRecords()
      .filter(
        (record) =>
          record.competition === 'EPL' &&
          record.round !== undefined &&
          Number.isInteger(record.round) &&
          record.round >= 1 &&
          record.round <= EPL_TOTAL_ROUNDS,
      )
      .map((record) => record.round),
  ).size

  return {
    rounds,
    percentage: Math.round((rounds / EPL_TOTAL_ROUNDS) * 100),
  }
}

export function getAutoTags(
  record: Pick<MatchRecord, 'round' | 'homeTeam' | 'awayTeam'>,
): string[] {
  const tags: string[] = []
  if (record.round !== undefined) tags.push(`R${record.round}`)
  tags.push(
    `${toKoreanTeamName(record.homeTeam)} vs ${toKoreanTeamName(record.awayTeam)}`,
  )
  return tags
}
