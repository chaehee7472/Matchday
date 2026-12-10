import { useEffect, useState } from 'react'

/** 시작 화면 종류: 킥오프(2번) · 골 세리머니(3번) · 끄기 */
export type SplashVariant = 'kickoff' | 'goal' | 'off'

const SPLASH_KEY = 'matchday:splash'
export const SHOW_SPLASH_EVENT = 'matchday:show-splash'
const CHANGE_EVENT = 'matchday:splash-change'

export const SPLASH_OPTIONS: Array<{ value: SplashVariant; label: string }> = [
  { value: 'kickoff', label: '⚽ 킥오프' },
  { value: 'goal', label: '🥅 골 세리머니' },
  { value: 'off', label: '끄기' },
]

function isVariant(value: string | null): value is SplashVariant {
  return value === 'kickoff' || value === 'goal' || value === 'off'
}

/** 저장된 시작 화면 (기본: 킥오프) */
export function getSplashVariant(): SplashVariant {
  try {
    const saved = localStorage.getItem(SPLASH_KEY)
    return isVariant(saved) ? saved : 'kickoff'
  } catch {
    return 'kickoff'
  }
}

export function setSplashVariant(variant: SplashVariant) {
  try {
    localStorage.setItem(SPLASH_KEY, variant)
  } catch {
    // 저장이 안 돼도 이번 화면에서는 바뀐 값으로 보여요.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

export function useSplashVariant(): [SplashVariant, (variant: SplashVariant) => void] {
  const [variant, setVariant] = useState<SplashVariant>(getSplashVariant)
  useEffect(() => {
    const sync = () => setVariant(getSplashVariant())
    window.addEventListener(CHANGE_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])
  return [variant, setSplashVariant]
}

/** 앱을 열 때 보여 줄 시작 화면. 주소에 ?splash=kickoff|goal 을 붙이면 그걸로 바로 볼 수 있어요. */
export function getLaunchSplash(): SplashVariant {
  try {
    const forced = new URLSearchParams(window.location.search).get('splash')
    if (isVariant(forced)) return forced
    // 자동 테스트 브라우저에서는 시작 화면이 다른 검사를 가리지 않게 건너뛰어요.
    if (navigator.webdriver) return 'off'
  } catch {
    // 무시
  }
  return getSplashVariant()
}

/** 설정 화면의 "미리보기" 버튼용 */
export function previewSplash(variant: Exclude<SplashVariant, 'off'>) {
  window.dispatchEvent(new CustomEvent(SHOW_SPLASH_EVENT, { detail: variant }))
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}
