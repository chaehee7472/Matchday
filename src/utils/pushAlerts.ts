import { getSupabase } from '../lib/supabase'
import { toKoreanTeamName } from '../constants/teams'
import type { Fixture } from '../types'
import { fixtureToLineupMatch, toEnglishTeamName } from './lineup'

/**
 * 앱을 닫아도 오는 응원팀 경기 알림(웹 푸시).
 * 이 기기를 알림 받을 곳으로 등록하고(구독), Supabase에 "언제 무엇을 보낼지"를 적어 둬요.
 * 보내는 건 Supabase 시계(5분마다)와 /api/push가 해요.
 */

const PREF_KEY = 'matchday:pushAlert'
/** 라인업 알림은 킥오프 75분 전부터 라인업이 나올 때까지 5분마다 확인해요. */
const LINEUP_CHECK_FROM_MINUTES = 75
export const KICKOFF_ALERT_MINUTES = 30

interface PushPref {
  on: boolean
  /** 마지막으로 등록한 경기 */
  eventId?: string
}

export function loadPushPref(): PushPref {
  try {
    const parsed = JSON.parse(localStorage.getItem(PREF_KEY) ?? 'null') as PushPref | null
    return parsed && typeof parsed.on === 'boolean' ? parsed : { on: false }
  } catch {
    return { on: false }
  }
}

function savePushPref(pref: PushPref) {
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify(pref))
  } catch {
    // 무시
  }
}

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  )
}

export type PushFailure =
  | 'unsupported'
  | 'ios-install'
  | 'denied'
  | 'login'
  | 'not-configured'
  | 'failed'

export class PushError extends Error {
  readonly reason: PushFailure
  constructor(reason: PushFailure) {
    super(`push: ${reason}`)
    this.reason = reason
  }
}

export function pushFailureMessage(reason: PushFailure): string {
  switch (reason) {
    case 'ios-install':
      return '아이폰은 사파리 공유 버튼 → "홈 화면에 추가"로 설치한 매치데이에서만 알림을 받을 수 있어요. 설치한 앱에서 다시 켜 주세요.'
    case 'unsupported':
      return '이 브라우저는 앱을 닫았을 때 알림을 못 받아요. 매치데이가 열려 있을 때만 알려 드릴게요.'
    case 'denied':
      return '알림이 막혀 있어요. 휴대폰 설정(또는 주소창 옆 설정)에서 매치데이 알림을 허용해 주세요.'
    case 'login':
      return '앱을 닫아도 알림을 받으려면 마이페이지 → 계정·기기 연동에서 로그인해 주세요. 지금은 앱이 열려 있을 때만 알려 드려요.'
    case 'not-configured':
      return '알림 서버 설정이 아직이에요(Vercel 키·Supabase SQL). 지금은 앱이 열려 있을 때만 알려 드려요.'
    default:
      return '알림 등록이 잘 안 됐어요. 잠시 뒤 다시 눌러 주세요.'
  }
}

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const padded = (value + '='.repeat((4 - (value.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(padded)
  const bytes = new Uint8Array(new ArrayBuffer(raw.length))
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index)
  return bytes
}

async function getPublicKey(): Promise<string> {
  let response: Response
  try {
    response = await fetch('/api/push', { signal: AbortSignal.timeout(8000) })
  } catch {
    throw new PushError('failed')
  }
  const data = (await response.json().catch(() => null)) as { publicKey?: string } | null
  if (!response.ok || !data?.publicKey) throw new PushError('not-configured')
  return data.publicKey
}

async function getSubscription(create: boolean): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.getRegistration()
  if (!registration) return null
  const existing = await registration.pushManager.getSubscription()
  if (existing || !create) return existing
  const publicKey = await getPublicKey()
  return registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: base64UrlToBytes(publicKey),
  })
}

async function getLoggedInClient() {
  const client = await getSupabase()
  if (!client) throw new PushError('not-configured')
  const { data } = await client.auth.getSession()
  if (!data.session) throw new PushError('login')
  return client
}

/** 이 기기에 이 경기 알림 두 개(라인업 발표, 킥오프 30분 전)를 적어 둬요. 다른 경기 알림은 지워요. */
async function registerFixture(subscription: PushSubscription, fixture: Fixture, favoriteTeam: string) {
  const client = await getLoggedInClient()
  const lineupMatch = fixtureToLineupMatch(fixture)
  const kickoffMs = Date.parse(lineupMatch.kickoff)
  const match = {
    ...lineupMatch,
    home: toEnglishTeamName(lineupMatch.home),
    away: toEnglishTeamName(lineupMatch.away),
    homeKo: toKoreanTeamName(fixture.homeTeam),
    awayKo: toKoreanTeamName(fixture.awayTeam),
    favoriteKo: toKoreanTeamName(favoriteTeam),
  }
  const endpoint = subscription.endpoint
  const subscriptionJson = subscription.toJSON()
  const base = {
    endpoint,
    subscription: subscriptionJson,
    event_key: fixture.eventId,
    match,
    kickoff: lineupMatch.kickoff,
  }

  const { error: deleteError } = await client
    .from('push_alerts')
    .delete()
    .eq('endpoint', endpoint)
    .neq('event_key', fixture.eventId)
  if (deleteError) throw new PushError(deleteError.code === '42P01' ? 'not-configured' : 'failed')

  const { error } = await client.from('push_alerts').upsert(
    [
      { ...base, kind: 'lineup', notify_at: new Date(kickoffMs - LINEUP_CHECK_FROM_MINUTES * 60000).toISOString() },
      { ...base, kind: 'kickoff', notify_at: new Date(kickoffMs - KICKOFF_ALERT_MINUTES * 60000).toISOString() },
    ],
    { onConflict: 'endpoint,kind,event_key' },
  )
  if (error) throw new PushError(error.code === '42P01' ? 'not-configured' : 'failed')
}

/** 알림 켜기(버튼을 눌렀을 때). 실패하면 PushError를 던져요. */
export async function enablePushAlerts(fixture: Fixture, favoriteTeam: string): Promise<void> {
  if (!isPushSupported()) {
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent)
    throw new PushError(ios ? 'ios-install' : 'unsupported')
  }
  await getLoggedInClient()
  const permission =
    Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
  if (permission !== 'granted') throw new PushError('denied')
  let subscription: PushSubscription | null
  try {
    subscription = await getSubscription(true)
  } catch (error) {
    if (error instanceof PushError) throw error
    throw new PushError('failed')
  }
  if (!subscription) throw new PushError('unsupported')
  await registerFixture(subscription, fixture, favoriteTeam)
  savePushPref({ on: true, eventId: fixture.eventId })
}

/** 알림이 켜져 있고 다음 경기가 바뀌었으면 조용히 새 경기로 등록해요. */
export async function syncPushAlerts(fixture: Fixture, favoriteTeam: string): Promise<void> {
  const pref = loadPushPref()
  if (!pref.on || pref.eventId === fixture.eventId || !isPushSupported()) return
  if (Notification.permission !== 'granted') return
  try {
    const subscription = await getSubscription(true)
    if (!subscription) return
    await registerFixture(subscription, fixture, favoriteTeam)
    savePushPref({ on: true, eventId: fixture.eventId })
  } catch (error) {
    console.warn('Failed to refresh match push alerts.', error)
  }
}

/** 알림 끄기: 이 기기의 남은 알림을 지워요(구독은 그대로 둬서 다시 켤 때 빨라요). */
export async function disablePushAlerts(): Promise<void> {
  savePushPref({ on: false })
  if (!isPushSupported()) return
  try {
    const subscription = await getSubscription(false)
    if (!subscription) return
    const client = await getLoggedInClient()
    await client.from('push_alerts').delete().eq('endpoint', subscription.endpoint)
  } catch (error) {
    console.warn('Failed to remove match push alerts.', error)
  }
}
