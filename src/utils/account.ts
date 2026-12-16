import { useSyncExternalStore } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabase, hasAuthHint, isAccountConfigured } from '../lib/supabase'
import { createBackupJson } from './backup'
import { isDemoRecord } from './demoData'
import { cleanupOrphanPhotos } from './photoStore'
import { DATA_SAVED_EVENT, loadData, saveData } from './storage'
import { AWARDS_EVENT } from './awards'
import { SETTINGS_EVENT } from './settings'
import { clearSyncMeta, loadLastSync, loadSyncOwner } from './syncMeta'
import { countRemoteRecords, isApplyingRemote, runSync, type SyncSummary } from './sync'

export interface AccountUser {
  id: string
  email: string
}

export type SyncPhase = 'idle' | 'syncing' | 'ok' | 'error'

export interface AccountState {
  configured: boolean
  /** 로그인 여부를 확인했으면 true */
  ready: boolean
  user: AccountUser | null
  /** 비밀번호 재설정 메일 링크로 들어왔을 때 */
  recovery: boolean
  /** 처음 로그인한 기기에 기록이 있으면 합칠지 물어봐요. */
  choice: { localCount: number; remoteCount: number } | null
  sync: {
    phase: SyncPhase
    lastSyncedAt: string | null
    message?: string
    summary?: SyncSummary
  }
}

let state: AccountState = {
  configured: isAccountConfigured,
  ready: !isAccountConfigured,
  user: null,
  recovery: false,
  choice: null,
  sync: { phase: 'idle', lastSyncedAt: loadLastSync() },
}
const listeners = new Set<() => void>()

function setState(patch: Partial<AccountState>): void {
  state = { ...state, ...patch }
  for (const listener of listeners) listener()
}

function setSync(patch: Partial<AccountState['sync']>): void {
  setState({ sync: { ...state.sync, ...patch } })
}

export function useAccount(): AccountState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state,
    () => state,
  )
}

/* ---------- 오류 문구 ---------- */

export function toFriendlyError(error: unknown): string {
  const raw =
    error && typeof error === 'object' && 'message' in error
      ? String((error as { message: unknown }).message)
      : String(error ?? '')
  const text = raw.toLowerCase()
  if (text.includes('invalid login credentials')) return '이메일 또는 비밀번호가 맞지 않아요.'
  if (text.includes('email not confirmed')) return '메일함에서 인증 링크를 먼저 눌러 주세요.'
  if (text.includes('user already registered')) return '이미 가입된 이메일이에요. 로그인해 주세요.'
  if (text.includes('password should be') || text.includes('weak password'))
    return '비밀번호는 6자 이상으로 정해 주세요.'
  if (text.includes('rate limit') || text.includes('too many'))
    return '잠시 너무 많이 시도했어요. 몇 분 뒤에 다시 해 주세요.'
  if (text.includes('invalid email') || text.includes('unable to validate email'))
    return '이메일 주소를 다시 확인해 주세요.'
  if (text.includes('same password') || text.includes('different from the old'))
    return '지금 비밀번호와 다른 비밀번호를 정해 주세요.'
  if (text.includes('failed to fetch') || text.includes('network'))
    return '인터넷 연결을 확인하고 다시 해 주세요.'
  if (text.includes('row-level security') || text.includes('permission denied') || text.includes('does not exist'))
    return '서버 준비가 덜 됐어요. Supabase에 표 만들기(SQL)를 실행했는지 확인해 주세요.'
  return raw ? `문제가 생겼어요: ${raw}` : '문제가 생겼어요. 잠시 뒤에 다시 해 주세요.'
}

/* ---------- 시작 ---------- */

let initPromise: Promise<SupabaseClient | null> | null = null

function toUser(user: { id: string; email?: string | null } | null | undefined): AccountUser | null {
  return user ? { id: user.id, email: user.email ?? '' } : null
}

/** 계정 기능을 켜요. 여러 번 불러도 한 번만 실행돼요. */
export function initAccount(): Promise<SupabaseClient | null> {
  initPromise ??= (async () => {
    const client = await getSupabase()
    if (!client) {
      setState({ ready: true })
      return null
    }
    client.auth.onAuthStateChange((event, session) => {
      const user = toUser(session?.user)
      const previous = state.user?.id
      setState({
        user,
        ready: true,
        ...(event === 'PASSWORD_RECOVERY' ? { recovery: true } : {}),
        ...(user ? {} : { choice: null }),
      })
      // Supabase 안내대로, 이 콜백 안에서는 바로 다른 요청을 하지 않고 한 박자 뒤에 해요.
      if (user && user.id !== previous) setTimeout(() => void afterSignIn(user), 0)
    })
    const { data } = await client.auth.getSession()
    if (!state.ready) setState({ ready: true, user: toUser(data.session?.user) })
    return client
  })()
  return initPromise
}

/** 앱을 열 때: 로그인했던 기기거나 메일 링크로 돌아온 경우에만 Supabase를 불러요. */
export function startAccountOnLaunch(): void {
  if (!isAccountConfigured) return
  attachAutoSync()
  if (hasAuthHint()) void initAccount()
  else setState({ ready: true })
}

/* ---------- 로그인 흐름 ---------- */

function redirectUrl(): string {
  return `${window.location.origin}/account`
}

function localRecordCount(): number {
  return loadData().records.filter((record) => !isDemoRecord(record)).length
}

async function afterSignIn(user: AccountUser): Promise<void> {
  const owner = loadSyncOwner()
  if (owner === user.id) {
    void requestSync()
    return
  }
  const localCount = localRecordCount()
  if (localCount === 0) {
    void requestSync({ firstMerge: true })
    return
  }
  const client = await initAccount()
  if (!client) return
  try {
    const remoteCount = await countRemoteRecords(client)
    setState({ choice: { localCount, remoteCount } })
  } catch (error) {
    setSync({ phase: 'error', message: toFriendlyError(error) })
  }
}

export interface ActionResult {
  ok: boolean
  message?: string
  /** 가입은 됐지만 메일 인증이 필요할 때 */
  needsEmailCheck?: boolean
}

export async function signUp(email: string, password: string): Promise<ActionResult> {
  const client = await initAccount()
  if (!client) return { ok: false, message: '계정 기능이 아직 준비되지 않았어요.' }
  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: redirectUrl() },
  })
  if (error) return { ok: false, message: toFriendlyError(error) }
  if (!data.session) {
    // 이미 가입된 이메일이면 Supabase가 빈 사용자 정보를 돌려줘요.
    if (data.user && data.user.identities?.length === 0) {
      return { ok: false, message: '이미 가입된 이메일이에요. 로그인해 주세요.' }
    }
    return { ok: true, needsEmailCheck: true }
  }
  return { ok: true }
}

export async function signIn(email: string, password: string): Promise<ActionResult> {
  const client = await initAccount()
  if (!client) return { ok: false, message: '계정 기능이 아직 준비되지 않았어요.' }
  const { error } = await client.auth.signInWithPassword({ email, password })
  if (error) return { ok: false, message: toFriendlyError(error) }
  return { ok: true }
}

export async function sendPasswordReset(email: string): Promise<ActionResult> {
  const client = await initAccount()
  if (!client) return { ok: false, message: '계정 기능이 아직 준비되지 않았어요.' }
  const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: redirectUrl() })
  if (error) return { ok: false, message: toFriendlyError(error) }
  return { ok: true }
}

export async function updatePassword(password: string): Promise<ActionResult> {
  const client = await initAccount()
  if (!client) return { ok: false, message: '계정 기능이 아직 준비되지 않았어요.' }
  const { error } = await client.auth.updateUser({ password })
  if (error) return { ok: false, message: toFriendlyError(error) }
  setState({ recovery: false })
  return { ok: true }
}

function downloadBackupFile(): void {
  const blob = new Blob([createBackupJson()], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `matchday-backup-before-login-${new Date().toISOString().slice(0, 10)}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function clearLocalData({ keepDemo }: { keepDemo: boolean }): Promise<void> {
  const demo = keepDemo ? loadData().records.filter(isDemoRecord) : []
  saveData({ schemaVersion: 1, records: demo })
  for (const key of ['matchday:settings', 'matchday:awards', 'matchday:demo']) {
    if (keepDemo && key === 'matchday:demo') continue
    try {
      localStorage.removeItem(key)
    } catch {
      // 무시
    }
  }
  await cleanupOrphanPhotos([])
  // 지운 걸 “계정에서도 지우기”로 착각하지 않도록 연동 메모도 비워요.
  clearSyncMeta()
  window.dispatchEvent(new StorageEvent('storage', { key: 'matchday:data' }))
  window.dispatchEvent(new Event(SETTINGS_EVENT))
  window.dispatchEvent(new Event(AWARDS_EVENT))
}

/**
 * 처음 로그인한 기기에 기록이 있을 때 고르는 방법
 * - merge: 이 기기 기록과 계정 기록을 합쳐요.
 * - account: 이 기기 기록은 백업 파일로 내려받고, 계정 기록만 받아요.
 */
export async function resolveFirstLogin(mode: 'merge' | 'account'): Promise<void> {
  if (!state.choice) return
  setState({ choice: null })
  if (mode === 'account') {
    downloadBackupFile()
    await clearLocalData({ keepDemo: true })
    await requestSync()
  } else {
    await requestSync({ firstMerge: true })
  }
}

export async function signOut({ wipe }: { wipe: boolean }): Promise<ActionResult> {
  const client = await initAccount()
  if (!client) return { ok: false }
  const { error } = await client.auth.signOut({ scope: 'local' })
  if (error) return { ok: false, message: toFriendlyError(error) }
  setState({ user: null, choice: null, recovery: false })
  if (wipe) {
    await clearLocalData({ keepDemo: false })
    setSync({ phase: 'idle', lastSyncedAt: null, message: undefined, summary: undefined })
  }
  return { ok: true }
}

/* ---------- 동기화 ---------- */

let running: Promise<void> | null = null
let rerun: { firstMerge?: boolean } | null = null
let timer: number | undefined

export function requestSync(options: { firstMerge?: boolean } = {}): Promise<void> {
  if (running) {
    rerun = { firstMerge: Boolean(rerun?.firstMerge || options.firstMerge) }
    return running
  }
  running = (async () => {
    const client = await initAccount()
    const user = state.user
    if (!client || !user || state.choice) return
    setSync({ phase: 'syncing', message: undefined })
    try {
      const summary = await runSync(client, user.id, options)
      setSync({ phase: 'ok', lastSyncedAt: loadLastSync(), summary })
    } catch (error) {
      console.error('Matchday sync failed.', error)
      setSync({ phase: 'error', message: toFriendlyError(error) })
    }
  })().finally(() => {
    running = null
    if (rerun) {
      const next = rerun
      rerun = null
      void requestSync(next)
    }
  })
  return running
}

function scheduleSync(delay: number): void {
  if (!state.user || state.choice || loadSyncOwner() !== state.user.id) return
  window.clearTimeout(timer)
  timer = window.setTimeout(() => void requestSync(), delay)
}

let autoSyncAttached = false

function attachAutoSync(): void {
  if (autoSyncAttached) return
  autoSyncAttached = true
  const onLocalChange = () => {
    if (!isApplyingRemote()) scheduleSync(2500)
  }
  window.addEventListener(DATA_SAVED_EVENT, onLocalChange)
  window.addEventListener(SETTINGS_EVENT, onLocalChange)
  window.addEventListener(AWARDS_EVENT, onLocalChange)

  const onReturn = () => {
    if (document.visibilityState !== 'visible') return
    const last = state.sync.lastSyncedAt ? Date.parse(state.sync.lastSyncedAt) : 0
    if (Date.now() - last > 30_000) scheduleSync(0)
  }
  document.addEventListener('visibilitychange', onReturn)
  window.addEventListener('online', onReturn)
}
