import type { MatchRecord } from '../types'
import { loadAwards } from './awards'
import { loadSettings } from './settings'
import { loadData, saveData } from './storage'

const LOCAL_STORAGE_BUDGET = 5 * 1024 * 1024 // 브라우저 대부분 5MB
export const STORAGE_WARNING_RATIO = 0.8

export interface StorageUsage {
  /** 매치데이가 localStorage에 쓴 바이트 */
  textBytes: number
  textRatio: number
  /** 사진 포함 브라우저 저장소 사용량(지원하는 브라우저만) */
  totalBytes?: number
  quotaBytes?: number
  warning: boolean
}

export async function getStorageUsage(): Promise<StorageUsage> {
  let textBytes = 0
  try {
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index)
      if (!key?.startsWith('matchday:')) continue
      textBytes += (key.length + (localStorage.getItem(key)?.length ?? 0)) * 2
    }
  } catch {
    textBytes = 0
  }
  const textRatio = textBytes / LOCAL_STORAGE_BUDGET
  let totalBytes: number | undefined
  let quotaBytes: number | undefined
  try {
    const estimate = await navigator.storage?.estimate?.()
    totalBytes = estimate?.usage
    quotaBytes = estimate?.quota
  } catch {
    // 지원하지 않는 브라우저
  }
  const photoRatio =
    totalBytes !== undefined && quotaBytes ? totalBytes / quotaBytes : 0
  return {
    textBytes,
    textRatio,
    totalBytes,
    quotaBytes,
    warning:
      textRatio >= STORAGE_WARNING_RATIO || photoRatio >= STORAGE_WARNING_RATIO,
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)}MB`
  return `${(bytes / 1024 / 1024 / 1024).toFixed(1)}GB`
}

interface BackupFile {
  app: 'matchday'
  version: 1
  exportedAt: string
  data: { schemaVersion: 1; records: MatchRecord[] }
  settings: unknown
  awards: unknown
}

export function createBackupJson(): string {
  const backup: BackupFile = {
    app: 'matchday',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: loadData(),
    settings: loadSettings(),
    awards: loadAwards(),
  }
  return JSON.stringify(backup, null, 2)
}

export interface ImportResult {
  added: number
  updated: number
  skipped: number
}

/**
 * 병합 규칙: 같은 id면 updatedAt이 더 최근인 쪽을 남기고, 새 기록은 추가해요.
 * 사진은 백업에 들어 있지 않아서, 이 기기에 없는 새 기록은 사진 없이 가져와요.
 */
export function importBackupJson(text: string): ImportResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('JSON 형식이 아니에요.')
  }
  const backup = parsed as Partial<BackupFile>
  if (
    !backup ||
    backup.app !== 'matchday' ||
    !backup.data ||
    !Array.isArray(backup.data.records)
  ) {
    throw new Error('매치데이 백업 파일이 아니에요.')
  }

  const current = loadData().records
  const byId = new Map(current.map((record) => [record.id, record]))
  const result: ImportResult = { added: 0, updated: 0, skipped: 0 }

  for (const incoming of backup.data.records) {
    const existing = byId.get(incoming.id)
    if (!existing) {
      byId.set(incoming.id, { ...incoming, photoIds: [] })
      result.added += 1
    } else if (Date.parse(incoming.updatedAt) > Date.parse(existing.updatedAt)) {
      byId.set(incoming.id, { ...incoming, photoIds: existing.photoIds })
      result.updated += 1
    } else {
      result.skipped += 1
    }
  }

  if (!saveData({ schemaVersion: 1, records: [...byId.values()] })) {
    throw new Error('기록 형식이 올바르지 않거나 저장 공간이 부족해요.')
  }

  try {
    if (backup.settings && typeof backup.settings === 'object' && !localStorage.getItem('matchday:settings')) {
      localStorage.setItem('matchday:settings', JSON.stringify(backup.settings))
    }
    if (backup.awards && typeof backup.awards === 'object' && !localStorage.getItem('matchday:awards')) {
      localStorage.setItem('matchday:awards', JSON.stringify(backup.awards))
    }
  } catch {
    // 기록은 이미 저장됨
  }
  return result
}
