import { useCallback, useEffect, useState } from 'react'
import { toKoreanTeamName } from '../constants/teams'
import { markKvChanged } from './syncMeta'

const SETTINGS_KEY = 'matchday:settings'
export const SETTINGS_EVENT = 'matchday:settings-change'

export interface AppSettings {
  /** 응원팀 한글 이름 (예: '토트넘') */
  favoriteTeam?: string
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return {}
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return {}
    const favoriteTeam = (parsed as Record<string, unknown>).favoriteTeam
    return typeof favoriteTeam === 'string' && favoriteTeam.trim()
      ? { favoriteTeam }
      : {}
  } catch {
    return {}
  }
}

export function saveSettings(settings: AppSettings): boolean {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
    markKvChanged('settings')
    window.dispatchEvent(new Event(SETTINGS_EVENT))
    return true
  } catch {
    return false
  }
}

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>(loadSettings)

  useEffect(() => {
    const refresh = () => setSettings(loadSettings())
    window.addEventListener(SETTINGS_EVENT, refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener(SETTINGS_EVENT, refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [])

  const update = useCallback((next: AppSettings) => saveSettings(next), [])
  return { settings, update }
}

/** 영어·한글 어떤 이름으로 저장된 팀이든 응원팀과 같은지 비교해요. */
export function isFavoriteTeam(
  teamName: string,
  favoriteTeam: string | undefined,
): boolean {
  if (!favoriteTeam) return false
  return toKoreanTeamName(teamName) === toKoreanTeamName(favoriteTeam)
}
