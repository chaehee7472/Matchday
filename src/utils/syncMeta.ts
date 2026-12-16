/**
 * 계정 연동에 필요한 작은 메모들을 localStorage에 남겨요.
 * 로그인하지 않아도 남지만, 로그인했을 때만 쓰여요.
 */

const DELETED_RECORDS_KEY = 'matchday:sync:deleted'
const DELETED_PHOTOS_KEY = 'matchday:sync:deleted-photos'
const KV_TIMES_KEY = 'matchday:sync:kv'
const OWNER_KEY = 'matchday:sync:owner'
const LAST_SYNC_KEY = 'matchday:sync:last'
const MAX_TOMBSTONES = 1000

export type KvKey = 'settings' | 'awards'

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // 메모를 못 남겨도 기록 저장은 막지 않아요.
  }
}

/** 지운 기록 id → 지운 시각 */
export function loadDeletedRecords(): Record<string, string> {
  const value = readJson<Record<string, string>>(DELETED_RECORDS_KEY, {})
  return typeof value === 'object' && value !== null ? value : {}
}

export function markRecordDeleted(id: string): void {
  if (id.startsWith('demo-')) return
  const deleted = loadDeletedRecords()
  deleted[id] = new Date().toISOString()
  const entries = Object.entries(deleted)
  writeJson(
    DELETED_RECORDS_KEY,
    Object.fromEntries(entries.slice(Math.max(0, entries.length - MAX_TOMBSTONES))),
  )
}

export function forgetDeletedRecords(ids: string[]): void {
  if (ids.length === 0) return
  const deleted = loadDeletedRecords()
  for (const id of ids) delete deleted[id]
  writeJson(DELETED_RECORDS_KEY, deleted)
}

export function loadDeletedPhotos(): string[] {
  const value = readJson<unknown>(DELETED_PHOTOS_KEY, [])
  return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []
}

export function markPhotosDeleted(photoIds: string[]): void {
  if (photoIds.length === 0) return
  const next = [...new Set([...loadDeletedPhotos(), ...photoIds])]
  writeJson(DELETED_PHOTOS_KEY, next.slice(Math.max(0, next.length - MAX_TOMBSTONES)))
}

export function forgetDeletedPhotos(photoIds: string[]): void {
  if (photoIds.length === 0) return
  const remove = new Set(photoIds)
  writeJson(
    DELETED_PHOTOS_KEY,
    loadDeletedPhotos().filter((id) => !remove.has(id)),
  )
}

export function loadKvTimes(): Partial<Record<KvKey, string>> {
  return readJson<Partial<Record<KvKey, string>>>(KV_TIMES_KEY, {})
}

export function setKvTime(key: KvKey, time: string): void {
  writeJson(KV_TIMES_KEY, { ...loadKvTimes(), [key]: time })
}

export function markKvChanged(key: KvKey): void {
  setKvTime(key, new Date().toISOString())
}

/** 이 기기 기록이 마지막으로 맞춰진 계정 id */
export function loadSyncOwner(): string | null {
  try {
    return localStorage.getItem(OWNER_KEY)
  } catch {
    return null
  }
}

export function saveSyncOwner(userId: string | null): void {
  try {
    if (userId) localStorage.setItem(OWNER_KEY, userId)
    else localStorage.removeItem(OWNER_KEY)
  } catch {
    // 무시
  }
}

export function loadLastSync(): string | null {
  try {
    return localStorage.getItem(LAST_SYNC_KEY)
  } catch {
    return null
  }
}

export function saveLastSync(time: string | null): void {
  try {
    if (time) localStorage.setItem(LAST_SYNC_KEY, time)
    else localStorage.removeItem(LAST_SYNC_KEY)
  } catch {
    // 무시
  }
}

/** 로그아웃하며 이 기기 기록을 지울 때 연동 메모도 같이 지워요. */
export function clearSyncMeta(): void {
  for (const key of [DELETED_RECORDS_KEY, DELETED_PHOTOS_KEY, KV_TIMES_KEY, OWNER_KEY, LAST_SYNC_KEY]) {
    try {
      localStorage.removeItem(key)
    } catch {
      // 무시
    }
  }
}
