import { useCallback, useEffect, useState } from 'react'
import { markKvChanged } from './syncMeta'

const AWARDS_KEY = 'matchday:awards'
export const AWARDS_EVENT = 'matchday:awards-change'

export interface WeeklyAward {
  player?: string
  manager?: string
}

export interface Awards {
  /** EPL 라운드 번호 → 이주의 선수·감독 */
  weekly: Record<string, WeeklyAward>
  /** 'YYYY-MM' → 내가 뽑은 이달의 선수 */
  monthly: Record<string, string>
  /** 선수 이름 → 얼굴 사진 주소(사진 카드에서 고른 선수만) */
  photos: Record<string, string>
}

function emptyAwards(): Awards {
  return { weekly: {}, monthly: {}, photos: {} }
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return (
    typeof value === 'object' &&
    value !== null &&
    Object.values(value).every((item) => typeof item === 'string')
  )
}

export function loadAwards(): Awards {
  try {
    const raw = localStorage.getItem(AWARDS_KEY)
    if (!raw) return emptyAwards()
    const parsed = JSON.parse(raw) as Partial<Awards>
    const weekly: Record<string, WeeklyAward> = {}
    if (parsed.weekly && typeof parsed.weekly === 'object') {
      for (const [round, award] of Object.entries(parsed.weekly)) {
        if (award && typeof award === 'object') {
          weekly[round] = {
            ...(typeof award.player === 'string' ? { player: award.player } : {}),
            ...(typeof award.manager === 'string' ? { manager: award.manager } : {}),
          }
        }
      }
    }
    return {
      weekly,
      monthly: isStringRecord(parsed.monthly) ? parsed.monthly : {},
      photos: isStringRecord(parsed.photos) ? parsed.photos : {},
    }
  } catch {
    return emptyAwards()
  }
}

function saveAwards(awards: Awards): boolean {
  try {
    localStorage.setItem(AWARDS_KEY, JSON.stringify(awards))
    markKvChanged('awards')
    window.dispatchEvent(new Event(AWARDS_EVENT))
    return true
  } catch {
    return false
  }
}

function rememberPhoto(awards: Awards, player: string | undefined, photo?: string) {
  if (player && photo) awards.photos[player] = photo
}

export function useAwards() {
  const [awards, setAwards] = useState<Awards>(loadAwards)

  useEffect(() => {
    const refresh = () => setAwards(loadAwards())
    window.addEventListener(AWARDS_EVENT, refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener(AWARDS_EVENT, refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [])

  const setWeekly = useCallback((round: number, award: WeeklyAward, photo?: string) => {
    const current = loadAwards()
    const player = award.player?.trim()
    const manager = award.manager?.trim()
    if (!player && !manager) delete current.weekly[String(round)]
    else
      current.weekly[String(round)] = {
        ...(player ? { player } : {}),
        ...(manager ? { manager } : {}),
      }
    rememberPhoto(current, player, photo)
    return saveAwards(current)
  }, [])

  const setMonthly = useCallback((month: string, player: string, photo?: string) => {
    const current = loadAwards()
    if (!player.trim()) delete current.monthly[month]
    else current.monthly[month] = player.trim()
    rememberPhoto(current, player.trim(), photo)
    return saveAwards(current)
  }, [])

  return { awards, setWeekly, setMonthly }
}
