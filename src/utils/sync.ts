import type { SupabaseClient } from '@supabase/supabase-js'
import type { MatchRecord } from '../types'
import { isDemoRecord } from './demoData'
import { getPhotoBlob, hasPhoto, putPhotoBlob } from './photoStore'
import { isMatchRecord, loadData, saveData } from './storage'
import {
  forgetDeletedPhotos,
  forgetDeletedRecords,
  loadDeletedPhotos,
  loadDeletedRecords,
  loadKvTimes,
  saveLastSync,
  saveSyncOwner,
  setKvTime,
  type KvKey,
} from './syncMeta'
import { SETTINGS_EVENT } from './settings'
import { AWARDS_EVENT } from './awards'

const PHOTO_BUCKET = 'photos'
const PAGE = 1000
const CHUNK = 200

const KV_STORAGE_KEYS: Record<KvKey, string> = {
  settings: 'matchday:settings',
  awards: 'matchday:awards',
}
const KV_EVENTS: Record<KvKey, string> = {
  settings: SETTINGS_EVENT,
  awards: AWARDS_EVENT,
}

interface RemoteRecordRow {
  id: string
  data: unknown
  updated_at: string
  deleted: boolean
}

interface RemoteKvRow {
  key: string
  value: unknown
  updated_at: string
}

export interface SyncSummary {
  pulled: number
  pushed: number
  removedHere: number
  photosUp: number
  photosDown: number
}

/** 서버에서 받은 값을 이 기기에 쓰는 동안에는 “바뀌었으니 다시 동기화” 신호를 무시해요. */
let applyingRemote = false
export function isApplyingRemote(): boolean {
  return applyingRemote
}

function time(value: string | undefined | null): number {
  const parsed = value ? Date.parse(value) : Number.NaN
  return Number.isNaN(parsed) ? 0 : parsed
}

function chunks<T>(items: T[], size = CHUNK): T[][] {
  const result: T[][] = []
  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size))
  }
  return result
}

function photoPath(userId: string, photoId: string): string {
  return `${userId}/${photoId}.jpg`
}

async function fetchRemoteRecords(client: SupabaseClient): Promise<RemoteRecordRow[]> {
  const rows: RemoteRecordRow[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await client
      .from('records')
      .select('id, data, updated_at, deleted')
      .order('id')
      .range(from, from + PAGE - 1)
    if (error) throw error
    rows.push(...((data ?? []) as RemoteRecordRow[]))
    if (!data || data.length < PAGE) break
  }
  return rows
}

export async function countRemoteRecords(client: SupabaseClient): Promise<number> {
  const { count, error } = await client
    .from('records')
    .select('id', { count: 'exact', head: true })
    .eq('deleted', false)
  if (error) throw error
  return count ?? 0
}

async function listRemotePhotos(client: SupabaseClient, userId: string): Promise<Set<string>> {
  const names = new Set<string>()
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await client.storage
      .from(PHOTO_BUCKET)
      .list(userId, { limit: PAGE, offset })
    if (error) throw error
    for (const file of data ?? []) {
      if (file.name.endsWith('.jpg')) names.add(file.name.slice(0, -4))
    }
    if (!data || data.length < PAGE) break
  }
  return names
}

function announceRecords(): void {
  window.dispatchEvent(new StorageEvent('storage', { key: 'matchday:data' }))
}

function mergeKv(key: KvKey, remote: unknown, local: unknown): unknown {
  if (typeof remote !== 'object' || remote === null) return local
  if (typeof local !== 'object' || local === null) return remote
  if (key === 'settings') return { ...remote, ...local }
  const r = remote as { weekly?: object; monthly?: object }
  const l = local as { weekly?: object; monthly?: object }
  return {
    weekly: { ...(r.weekly ?? {}), ...(l.weekly ?? {}) },
    monthly: { ...(r.monthly ?? {}), ...(l.monthly ?? {}) },
  }
}

async function syncKv(
  client: SupabaseClient,
  userId: string,
  firstMerge: boolean,
): Promise<void> {
  const { data, error } = await client.from('user_kv').select('key, value, updated_at')
  if (error) throw error
  const remoteRows = new Map(((data ?? []) as RemoteKvRow[]).map((row) => [row.key, row]))
  const localTimes = loadKvTimes()
  const upserts: Array<{ user_id: string; key: string; value: unknown; updated_at: string }> = []

  for (const key of Object.keys(KV_STORAGE_KEYS) as KvKey[]) {
    const storageKey = KV_STORAGE_KEYS[key]
    let localValue: unknown = null
    try {
      const raw = localStorage.getItem(storageKey)
      localValue = raw ? JSON.parse(raw) : null
    } catch {
      localValue = null
    }
    const remote = remoteRows.get(key)
    const localTime = localTimes[key]

    if (firstMerge && remote && localValue !== null) {
      const merged = mergeKv(key, remote.value, localValue)
      const now = new Date().toISOString()
      writeLocalKv(key, merged, now)
      upserts.push({ user_id: userId, key, value: merged, updated_at: now })
    } else if (remote && (!localTime || localValue === null || time(remote.updated_at) > time(localTime))) {
      writeLocalKv(key, remote.value, remote.updated_at)
    } else if (localValue !== null && (!remote || time(localTime) > time(remote.updated_at))) {
      const stamp = localTime ?? new Date().toISOString()
      if (!localTime) setKvTime(key, stamp)
      upserts.push({ user_id: userId, key, value: localValue, updated_at: stamp })
    }
  }

  if (upserts.length > 0) {
    const { error: upsertError } = await client
      .from('user_kv')
      .upsert(upserts, { onConflict: 'user_id,key' })
    if (upsertError) throw upsertError
  }
}

function writeLocalKv(key: KvKey, value: unknown, stamp: string): void {
  applyingRemote = true
  try {
    localStorage.setItem(KV_STORAGE_KEYS[key], JSON.stringify(value))
    setKvTime(key, stamp)
    window.dispatchEvent(new Event(KV_EVENTS[key]))
  } catch (error) {
    console.error(`Failed to apply synced ${key}.`, error)
  } finally {
    applyingRemote = false
  }
}

/**
 * 이 기기와 계정의 기록을 맞춰요.
 * 같은 기록이 양쪽에 있으면 나중에 고친 쪽(updatedAt)이 이겨요.
 * 지운 기록은 “지움 표시”를 남겨서 다른 기기에서도 지워지게 해요.
 * 예시(데모) 기록은 올리지 않아요.
 */
export async function runSync(
  client: SupabaseClient,
  userId: string,
  options: { firstMerge?: boolean } = {},
): Promise<SyncSummary> {
  const summary: SyncSummary = { pulled: 0, pushed: 0, removedHere: 0, photosUp: 0, photosDown: 0 }
  const remoteRows = await fetchRemoteRecords(client)
  const remoteById = new Map(remoteRows.map((row) => [row.id, row]))

  const localData = loadData()
  const demoRecords = localData.records.filter(isDemoRecord)
  const localById = new Map(
    localData.records.filter((record) => !isDemoRecord(record)).map((record) => [record.id, record]),
  )
  const tombstones = loadDeletedRecords()

  const ids = new Set([...remoteById.keys(), ...localById.keys(), ...Object.keys(tombstones)])
  const nextLocal = new Map(localById)
  const upserts: Array<{
    user_id: string
    id: string
    data: MatchRecord | null
    updated_at: string
    deleted: boolean
  }> = []
  const settledTombstones: string[] = []
  let localChanged = false

  for (const id of ids) {
    if (id.startsWith('demo-')) continue
    const local = localById.get(id)
    const remote = remoteById.get(id)
    const deletedAt = tombstones[id]

    if (local) {
      if (!remote) {
        upserts.push({ user_id: userId, id, data: local, updated_at: local.updatedAt, deleted: false })
      } else if (remote.deleted) {
        if (time(local.updatedAt) > time(remote.updated_at)) {
          upserts.push({ user_id: userId, id, data: local, updated_at: local.updatedAt, deleted: false })
        } else {
          nextLocal.delete(id)
          localChanged = true
          summary.removedHere += 1
        }
      } else if (time(local.updatedAt) > time(remote.updated_at)) {
        upserts.push({ user_id: userId, id, data: local, updated_at: local.updatedAt, deleted: false })
      } else if (time(remote.updated_at) > time(local.updatedAt) && isMatchRecord(remote.data)) {
        nextLocal.set(id, remote.data)
        localChanged = true
        summary.pulled += 1
      }
      if (deletedAt) settledTombstones.push(id)
      continue
    }

    if (deletedAt) {
      if (remote && !remote.deleted && time(remote.updated_at) > time(deletedAt)) {
        // 다른 기기에서 지운 뒤에 다시 고친 기록이면 살려요.
        if (isMatchRecord(remote.data)) {
          nextLocal.set(id, remote.data)
          localChanged = true
          summary.pulled += 1
        }
      } else if (remote && !remote.deleted) {
        upserts.push({ user_id: userId, id, data: null, updated_at: deletedAt, deleted: true })
      }
      settledTombstones.push(id)
      continue
    }

    if (remote && !remote.deleted && isMatchRecord(remote.data)) {
      nextLocal.set(id, remote.data)
      localChanged = true
      summary.pulled += 1
    }
  }

  // 1) 이 기기에서 바뀐 기록 올리기
  for (const batch of chunks(upserts)) {
    const { error } = await client.from('records').upsert(batch, { onConflict: 'user_id,id' })
    if (error) throw error
  }
  summary.pushed = upserts.filter((row) => !row.deleted).length

  // 2) 계정에서 받은 기록을 이 기기에 쓰기
  if (localChanged) {
    applyingRemote = true
    try {
      const records = [...demoRecords, ...nextLocal.values()]
      if (!saveData({ schemaVersion: 1, records })) {
        throw new Error('받은 기록을 이 기기에 저장하지 못했어요. 저장 공간을 확인해 주세요.')
      }
      announceRecords()
    } finally {
      applyingRemote = false
    }
  }
  forgetDeletedRecords(settledTombstones)

  // 3) 사진 맞추기
  const referenced = new Set([...nextLocal.values()].flatMap((record) => record.photoIds))
  const remotePhotos = await listRemotePhotos(client, userId)

  const deletedPhotos = loadDeletedPhotos().filter((id) => !referenced.has(id))
  const toRemove = deletedPhotos.filter((id) => remotePhotos.has(id))
  for (const batch of chunks(toRemove, 100)) {
    const { error } = await client.storage
      .from(PHOTO_BUCKET)
      .remove(batch.map((id) => photoPath(userId, id)))
    if (error) throw error
  }
  forgetDeletedPhotos(loadDeletedPhotos())

  let photosChanged = false
  for (const photoId of referenced) {
    if (!remotePhotos.has(photoId)) {
      const blob = await getPhotoBlob(photoId)
      if (!blob) continue
      const { error } = await client.storage
        .from(PHOTO_BUCKET)
        .upload(photoPath(userId, photoId), blob, { contentType: 'image/jpeg', upsert: true })
      if (error) throw error
      summary.photosUp += 1
    } else if (!(await hasPhoto(photoId))) {
      const { data, error } = await client.storage
        .from(PHOTO_BUCKET)
        .download(photoPath(userId, photoId))
      if (error) throw error
      await putPhotoBlob(photoId, data)
      summary.photosDown += 1
      photosChanged = true
    }
  }
  if (photosChanged) announceRecords()

  // 4) 응원팀·내가 뽑은 선수
  await syncKv(client, userId, Boolean(options.firstMerge))

  saveSyncOwner(userId)
  saveLastSync(new Date().toISOString())
  return summary
}
