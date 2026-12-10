import type { Fixture } from '../types'
import { toKoreanTeamName } from '../constants/teams'
import { formatKstDateTime } from './date'

const ALERT_KEY = 'matchday:matchAlert'
/** 킥오프 몇 분 전에 알려 줄지 */
export const ALERT_MINUTES_BEFORE = 30

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window
}

export function getAlertEventId(): string | null {
  try {
    return localStorage.getItem(ALERT_KEY)
  } catch {
    return null
  }
}

export function setAlertEventId(eventId: string | null) {
  try {
    if (eventId) localStorage.setItem(ALERT_KEY, eventId)
    else localStorage.removeItem(ALERT_KEY)
  } catch {
    // 무시
  }
}

export async function requestAlertPermission(): Promise<boolean> {
  if (!isNotificationSupported()) return false
  if (Notification.permission === 'granted') return true
  return (await Notification.requestPermission()) === 'granted'
}

/** 서비스 워커가 있으면 그쪽으로(휴대폰 대응), 없으면 일반 알림으로 보내요. */
export async function showMatchNotification(fixture: Fixture, minutesLeft: number) {
  if (!isNotificationSupported() || Notification.permission !== 'granted') return
  const title = `⚽ ${toKoreanTeamName(fixture.homeTeam)} vs ${toKoreanTeamName(fixture.awayTeam)}`
  const body =
    minutesLeft > 0
      ? `${minutesLeft}분 뒤 킥오프! (${fixture.kickoffUtc ? formatKstDateTime(fixture.kickoffUtc) : fixture.matchDateKst}) 매치데이에 기록할 준비 됐나요?`
      : '지금 킥오프! 경기 끝나면 매치데이에 기록해요.'
  const options: NotificationOptions = {
    body,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: `matchday-${fixture.eventId}`,
  }
  try {
    const registration = await navigator.serviceWorker?.getRegistration()
    if (registration) {
      await registration.showNotification(title, options)
      return
    }
  } catch {
    // 아래 일반 알림으로 넘어가요.
  }
  new Notification(title, options)
}
