import { THESPORTSDB_BASE_URL } from '../constants/api'
import { EPL_TEAM_IDS, normalizeName } from '../constants/players'
import { fetchJson } from './client'

export interface PlayerCardData {
  id: string
  /** TheSportsDB 영어 이름 */
  name: string
  team?: string
  position?: string
  number?: string
  /** 얼굴 사진(배경 없는 컷아웃 우선) */
  photo?: string
}

interface RawPlayer {
  idPlayer?: string | null
  strPlayer?: string | null
  strTeam?: string | null
  strSport?: string | null
  strPosition?: string | null
  strNumber?: string | null
  strCutout?: string | null
  strThumb?: string | null
  strRender?: string | null
}

// 경기 캐시(matchday:cache:)는 앱 시작 때 옛 키를 정리하니 따로 둬요.
const CACHE_PREFIX = 'matchday:players:v1:'
const TEAM_TTL = 7 * 24 * 60 * 60 * 1000
const SEARCH_TTL = 30 * 24 * 60 * 60 * 1000
const pending = new Map<string, Promise<PlayerCardData[]>>()

function text(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

function toCard(raw: RawPlayer): PlayerCardData | null {
  const id = text(raw.idPlayer)
  const name = text(raw.strPlayer)
  if (!id || !name) return null
  if (raw.strSport && raw.strSport !== 'Soccer') return null
  return {
    id,
    name,
    team: text(raw.strTeam),
    position: text(raw.strPosition),
    number: text(raw.strNumber),
    photo: text(raw.strCutout) ?? text(raw.strThumb) ?? text(raw.strRender),
  }
}

function readCache(key: string, ttl: number): PlayerCardData[] | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key)
    if (!raw) return null
    const entry = JSON.parse(raw) as { savedAt: number; players: PlayerCardData[] }
    if (!Array.isArray(entry.players) || Date.now() - entry.savedAt > ttl) return null
    return entry.players
  } catch {
    return null
  }
}

function writeCache(key: string, players: PlayerCardData[]) {
  try {
    localStorage.setItem(
      CACHE_PREFIX + key,
      JSON.stringify({ savedAt: Date.now(), players }),
    )
  } catch {
    // 캐시는 못 남겨도 화면에는 보여 줘요.
  }
}

async function load(key: string, ttl: number, url: string) {
  const cached = readCache(key, ttl)
  if (cached) return cached
  const running = pending.get(key)
  if (running) return running
  const request = fetchJson<{ player?: RawPlayer[] | null }>(url)
    .then((data) => {
      const players = (data.player ?? [])
        .map(toCard)
        .filter((player): player is PlayerCardData => player !== null)
      writeCache(key, players)
      return players
    })
    .finally(() => pending.delete(key))
  pending.set(key, request)
  return request
}

export function hasPlayerList(teamName: string): boolean {
  return teamName in EPL_TEAM_IDS
}

/** 팀 선수 사진 목록. 무료 데이터라 팀마다 10명까지만 와요. */
export function getTeamPlayers(teamName: string): Promise<PlayerCardData[]> {
  const id = EPL_TEAM_IDS[teamName]
  if (!id) return Promise.resolve([])
  return load(
    `team:${id}`,
    TEAM_TTL,
    `${THESPORTSDB_BASE_URL}/lookup_all_players.php?id=${id}`,
  )
}

/** 영어 이름으로 선수 한 명 찾기(무료 데이터는 1명만 와요). */
export async function searchPlayer(name: string): Promise<PlayerCardData | null> {
  const query = name.trim()
  if (!query) return null
  const players = await load(
    `search:${normalizeName(query)}`,
    SEARCH_TTL,
    `${THESPORTSDB_BASE_URL}/searchplayers.php?p=${encodeURIComponent(query.replace(/\s+/g, '_'))}`,
  )
  return players[0] ?? null
}

/** 작은 사진 주소(TheSportsDB는 /small을 붙이면 작은 그림을 줘요). */
export function smallPhoto(url: string): string {
  return /\/(small|medium|tiny)$/.test(url) ? url : `${url}/small`
}
