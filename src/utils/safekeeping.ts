import { useEffect, useState } from 'react'
import type { MatchRecord } from '../types'
import { isDemoRecord } from './demoData'

/* ── 영구 저장 요청 ──────────────────────────────
 * 브라우저는 저장 공간이 모자라면 오래 안 쓴 사이트 데이터를 지울 수 있어요.
 * navigator.storage.persist()로 "이 사이트 데이터는 지우지 마세요"라고 요청하면
 * 브라우저가 허락한 경우 자동 정리 대상에서 빠져요.
 * (사용자가 직접 '사이트 데이터 삭제'를 하거나 앱을 지우면 그래도 사라져요.)
 */

export type PersistState = 'granted' | 'not-granted' | 'unsupported' | 'checking'

export function isPersistSupported(): boolean {
  return typeof navigator !== 'undefined' && Boolean(navigator.storage?.persist)
}

export async function checkPersisted(): Promise<PersistState> {
  if (!isPersistSupported() || !navigator.storage.persisted) return 'unsupported'
  try {
    return (await navigator.storage.persisted()) ? 'granted' : 'not-granted'
  } catch {
    return 'unsupported'
  }
}

export async function requestPersistence(): Promise<PersistState> {
  if (!isPersistSupported()) return 'unsupported'
  try {
    return (await navigator.storage.persist()) ? 'granted' : 'not-granted'
  } catch {
    return 'not-granted'
  }
}

export function usePersistState(): [PersistState, () => Promise<PersistState>] {
  const [state, setState] = useState<PersistState>('checking')
  useEffect(() => {
    let active = true
    void checkPersisted().then((result) => {
      if (active) setState(result)
    })
    return () => {
      active = false
    }
  }, [])
  async function request() {
    const result = await requestPersistence()
    setState(result)
    return result
  }
  return [state, request]
}

/** 기록이 생기면 조용히 한 번 요청해요(크롬은 설치·자주 방문한 사이트면 바로 허락). */
export async function requestPersistenceQuietly() {
  if ((await checkPersisted()) === 'not-granted') await requestPersistence()
}

/* ── 백업 알림 ────────────────────────────────── */

const LAST_BACKUP_KEY = 'matchday:lastBackup'
const SNOOZE_KEY = 'matchday:backupSnooze'
const REMIND_AFTER_DAYS = 14
const REMIND_AFTER_NEW_RECORDS = 10
const MIN_RECORDS = 3
const SNOOZE_DAYS = 3
const DAY = 24 * 60 * 60 * 1000

interface LastBackup {
  at: string
  /** 백업할 때의 내 기록 수(예시 제외) */
  count: number
}

export function loadLastBackup(): LastBackup | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(LAST_BACKUP_KEY) ?? 'null') as LastBackup | null
    return parsed && typeof parsed.at === 'string' && typeof parsed.count === 'number' ? parsed : null
  } catch {
    return null
  }
}

export function markBackedUp(records: MatchRecord[]) {
  try {
    localStorage.setItem(
      LAST_BACKUP_KEY,
      JSON.stringify({ at: new Date().toISOString(), count: records.filter((record) => !isDemoRecord(record)).length }),
    )
    localStorage.removeItem(SNOOZE_KEY)
  } catch {
    // 무시
  }
}

export function snoozeBackupReminder() {
  try {
    localStorage.setItem(SNOOZE_KEY, new Date(Date.now() + SNOOZE_DAYS * DAY).toISOString())
  } catch {
    // 무시
  }
}

export interface BackupReminder {
  /** 지금 안내를 보여 줄지 */
  due: boolean
  /** 마지막 백업 뒤 며칠 지났는지 (백업한 적 없으면 null) */
  daysSince: number | null
  /** 마지막 백업 뒤 늘어난 내 기록 수 */
  newRecords: number
  myRecords: number
}

export function getBackupReminder(records: MatchRecord[], now = Date.now()): BackupReminder {
  const myRecords = records.filter((record) => !isDemoRecord(record)).length
  const last = loadLastBackup()
  const daysSince = last ? Math.floor((now - Date.parse(last.at)) / DAY) : null
  const newRecords = last ? Math.max(0, myRecords - last.count) : myRecords
  let snoozed = false
  try {
    const until = localStorage.getItem(SNOOZE_KEY)
    snoozed = Boolean(until && Date.parse(until) > now)
  } catch {
    snoozed = false
  }
  const due =
    !snoozed &&
    myRecords >= MIN_RECORDS &&
    newRecords > 0 &&
    (last === null || (daysSince ?? 0) >= REMIND_AFTER_DAYS || newRecords >= REMIND_AFTER_NEW_RECORDS)
  return { due, daysSince, newRecords, myRecords }
}
