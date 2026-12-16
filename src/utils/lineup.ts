import { KOREAN_TEAM_NAMES } from '../constants/teams'
import type { CompetitionId, Fixture } from '../types'

export interface LineupPlayer {
  name: string
  jersey?: string
  position?: string
  positionName?: string
  formationPlace?: number
  subbedIn?: boolean
  subbedOut?: boolean
  photo?: string
}

export interface LineupTeam {
  side: 'home' | 'away'
  name: string
  color?: string
  logo?: string
  formation?: string
  starters: LineupPlayer[]
  subs: LineupPlayer[]
}

export interface LineupResult {
  state: 'pre' | 'in' | 'post' | string
  clock?: string
  detail?: string
  score: { home: string | null; away: string | null } | null
  announced: boolean
  teams: LineupTeam[]
}

export type LineupError = 'not-found' | 'network' | 'bad-request'

/** 라인업 화면 주소에 담는 경기 정보 */
export interface LineupMatch {
  competition: CompetitionId
  home: string
  away: string
  /** 킥오프 시각(ISO). 시각을 모르면 그날 낮 12시(한국 시간)로 둬요. */
  kickoff: string
}

export function fixtureToLineupMatch(fixture: Fixture): LineupMatch {
  return {
    competition: fixture.competition,
    home: fixture.homeTeam,
    away: fixture.awayTeam,
    kickoff: fixture.kickoffUtc ?? `${fixture.matchDateKst}T12:00:00+09:00`,
  }
}

export function lineupSearch(match: LineupMatch): string {
  return `?${new URLSearchParams({
    competition: match.competition,
    home: match.home,
    away: match.away,
    kickoff: match.kickoff,
  }).toString()}`
}

export function readLineupSearch(search: string): LineupMatch | null {
  const params = new URLSearchParams(search)
  const competition = params.get('competition') as CompetitionId | null
  const home = params.get('home')
  const away = params.get('away')
  const kickoff = params.get('kickoff')
  if (!competition || !home || !away || !kickoff || Number.isNaN(Date.parse(kickoff))) return null
  return { competition, home, away, kickoff }
}

export class LineupFetchError extends Error {
  readonly reason: LineupError
  constructor(reason: LineupError) {
    super(`lineup: ${reason}`)
    this.reason = reason
  }
}

/** 직접 입력한 경기처럼 팀 이름이 한글이면 영어 이름으로 바꿔요(가장 긴 정식 이름으로). */
export function toEnglishTeamName(name: string): string {
  const trimmed = name.trim()
  if (!/[가-힣]/.test(trimmed)) return trimmed
  const candidates = Object.entries(KOREAN_TEAM_NAMES)
    .filter(([, korean]) => korean === trimmed)
    .map(([english]) => english)
    .sort((a, b) => b.length - a.length)
  return candidates[0] ?? trimmed
}

export async function fetchLineup(match: LineupMatch, signal?: AbortSignal): Promise<LineupResult> {
  let response: Response
  const query = lineupSearch({ ...match, home: toEnglishTeamName(match.home), away: toEnglishTeamName(match.away) })
  try {
    response = await fetch(`/api/lineup${query}`, { signal })
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error
    throw new LineupFetchError('network')
  }
  const data = (await response.json().catch(() => null)) as (LineupResult & { error?: string }) | null
  if (!response.ok || !data || data.error) {
    const reason = data?.error === 'not-found' || data?.error === 'bad-request' ? data.error : 'network'
    throw new LineupFetchError(reason)
  }
  return data
}

/** 위치 약어로 줄(골키퍼 0 → 공격 5)을 어림해요. */
export function positionRank(player: LineupPlayer): number {
  const abbr = (player.position ?? '').toUpperCase()
  const name = (player.positionName ?? '').toLowerCase()
  if (abbr === 'G' || abbr === 'GK' || name.includes('goalkeeper')) return 0
  if (/^(LWB|RWB)/.test(abbr) || name.includes('wing back')) return 1.5
  if (/^(CD|CB|LB|RB|SW|D$|D-)/.test(abbr) || name.includes('back') || name.includes('defender')) return 1
  if (/^(DM|CDM)/.test(abbr) || name.includes('defensive mid')) return 2
  if (/^(AM|CAM)/.test(abbr) || name.includes('attacking mid')) return 4
  if (/^(LW|RW)/.test(abbr) || name.includes('wing')) return 4.5
  if (/^(CF|ST|F$|F-|SS)/.test(abbr) || name.includes('forward') || name.includes('striker')) return 5
  if (/^(CM|LM|RM|M$|M-)/.test(abbr) || name.includes('mid')) return 3
  return 3
}

export function positionSide(player: LineupPlayer): number {
  const abbr = (player.position ?? '').toUpperCase()
  const name = (player.positionName ?? '').toLowerCase()
  // 측면(LB·LW 등)은 ±2, 가운데 왼쪽·오른쪽(CD-L 등)은 ±1
  if (/^L(B|M|W|WB|F)$/.test(abbr) || /^left (back|wing|mid)/.test(name)) return -2
  if (/^R(B|M|W|WB|F)$/.test(abbr) || /^right (back|wing|mid)/.test(name)) return 2
  if (/-L$/.test(abbr) || /^LCB$/.test(abbr) || name.startsWith('left')) return -1
  if (/-R$/.test(abbr) || /^RCB$/.test(abbr) || name.startsWith('right')) return 1
  return 0
}

/**
 * 선발 11명을 경기장 줄로 나눠요. 아래(골키퍼)부터 위(공격)로.
 * 포메이션(예: 4-2-3-1)이 있으면 줄마다 사람 수를 그대로 쓰고, 없으면 위치로 묶어요.
 */
export function buildPitchRows(starters: LineupPlayer[], formation?: string): LineupPlayer[][] {
  const sorted = starters
    .map((player, index) => ({ player, index, rank: positionRank(player) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
  const keeper = sorted.filter((item) => item.rank === 0).slice(0, 1)
  const outfield = sorted.filter((item) => !keeper.includes(item))

  const counts = (formation ?? '')
    .split('-')
    .map((part) => Number.parseInt(part, 10))
    .filter((count) => Number.isFinite(count) && count > 0)
  const total = counts.reduce((sum, count) => sum + count, 0)

  let rows: (typeof sorted)[]
  if (counts.length >= 2 && total === outfield.length) {
    rows = []
    let start = 0
    for (const count of counts) {
      rows.push(outfield.slice(start, start + count))
      start += count
    }
  } else {
    const groups = new Map<number, typeof sorted>()
    for (const item of outfield) {
      const line = item.rank < 2 ? 1 : item.rank < 4 ? 3 : 5
      groups.set(line, [...(groups.get(line) ?? []), item])
    }
    rows = [...groups.entries()].sort((a, b) => a[0] - b[0]).map(([, items]) => items)
  }

  const ordered = rows.map((row) =>
    row
      .slice()
      .sort((a, b) => positionSide(a.player) - positionSide(b.player) || a.index - b.index)
      .map((item) => item.player),
  )
  return keeper.length > 0 ? [keeper.map((item) => item.player), ...ordered] : ordered
}

const NAME_PARTICLES = new Set(['van', 'von', 'de', 'da', 'di', 'der', 'den', 'ter', 'dos', 'das', 'del', 'le', 'la', 'mac', 'al', 'el', 'ten', '반', '판', '데'])

/** 경기장 위에 쓸 짧은 이름(성만, "Van Dijk"처럼 붙는 말은 같이) */
export function shortPlayerName(name: string): string {
  const parts = name.trim().split(/\s+/)
  if (parts.length <= 1) return name.trim()
  let start = parts.length - 1
  while (start > 1 && NAME_PARTICLES.has(parts[start - 1].toLowerCase())) start -= 1
  return parts.slice(start).join(' ')
}
