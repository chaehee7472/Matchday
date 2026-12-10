import { useEffect, useState } from 'react'

export type ThemeSetting = 'system' | 'light' | 'dark'
const THEME_KEY = 'matchday:theme'
const THEME_EVENT = 'matchday:theme-change'

export function loadThemeSetting(): ThemeSetting {
  try {
    const value = localStorage.getItem(THEME_KEY)
    return value === 'light' || value === 'dark' ? value : 'system'
  } catch {
    return 'system'
  }
}

function systemPrefersDark(): boolean {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
}

/** <html data-theme="dark|light">와 상단 테마 색을 맞춰요. */
export function applyTheme(setting: ThemeSetting = loadThemeSetting()) {
  const dark = setting === 'dark' || (setting === 'system' && systemPrefersDark())
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', dark ? '#111a36' : '#3a7d22')
}

export function saveThemeSetting(setting: ThemeSetting) {
  try {
    if (setting === 'system') localStorage.removeItem(THEME_KEY)
    else localStorage.setItem(THEME_KEY, setting)
  } catch {
    // 저장 못 해도 이번 화면에는 적용돼요.
  }
  applyTheme(setting)
  window.dispatchEvent(new Event(THEME_EVENT))
}

/** 앱 시작 때 한 번: 테마 적용 + 시스템 설정 바뀌면 따라가기 */
export function initTheme() {
  applyTheme()
  window
    .matchMedia?.('(prefers-color-scheme: dark)')
    .addEventListener?.('change', () => applyTheme())
}

export function useThemeSetting(): [ThemeSetting, (setting: ThemeSetting) => void] {
  const [setting, setSetting] = useState(loadThemeSetting)
  useEffect(() => {
    const refresh = () => setSetting(loadThemeSetting())
    window.addEventListener(THEME_EVENT, refresh)
    return () => window.removeEventListener(THEME_EVENT, refresh)
  }, [])
  return [setting, saveThemeSetting]
}
