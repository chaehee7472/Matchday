/**
 * 경기 라인업을 돌려주는 서버 함수예요 (주소: /api/lineup?competition=EPL&kickoff=...&home=...&away=...).
 *
 * TheSportsDB 무료 키는 라인업을 한 경기에 5명만 줘서, 키 없이 쓸 수 있는 ESPN 경기 정보에서 가져와요.
 * ESPN 공식 공개 API는 아니어서 언젠가 막힐 수 있어요. 그때 앱은 "불러오지 못했어요"를 보여 줘요.
 *
 * 1) 리그·날짜로 ESPN 경기 목록을 받아 팀 이름이 맞는 경기를 찾고
 * 2) 그 경기의 요약(summary)에서 양 팀 명단(rosters)을 꺼내요.
 */

const ESPN_BASE = 'https://site.api.espn.com/apis/site/v2/sports/soccer'

/** 앱의 대회 코드 → ESPN 리그 코드 */
export const ESPN_LEAGUES: Readonly<Record<string, string>> = {
  EPL: 'eng.1',
  LALIGA: 'esp.1',
  BUNDESLIGA: 'ger.1',
  SERIEA: 'ita.1',
  UCL: 'uefa.champions',
  UEL: 'uefa.europa',
  FACUP: 'eng.fa',
  EFLCUP: 'eng.league_cup',
}

/** 같은 팀인데 이름이 다르게 쓰이는 경우(TheSportsDB ↔ ESPN) */
const ALIASES: Readonly<Record<string, string>> = {
  internazionale: 'inter',
  cologne: 'koln',
  munich: 'munchen',
  wolves: 'wolverhampton',
  spurs: 'tottenham',
  forest: 'nottingham',
  utd: 'united',
  psg: 'paris',
}

const STOP_WORDS = new Set([
  'fc', 'afc', 'cf', 'sc', 'ac', 'ssc', 'as', 'ss', 'us', 'rc', 'cd', 'ud', 'sd', 'rcd', 'vfb', 'vfl', 'tsg',
  'bv', 'fsv', 'sv', '1', '04', '05', '1899', '1909', '1846', 'de', 'and', 'the', 'club', 'calcio', 'hotspur',
  'albion', 'wanderers', 'hove', 'real',
])

const GENERIC = new Set(['city', 'united', 'town', 'county', 'athletic', 'sporting', 'milan'])

export function teamTokens(name: string): string[] {
  const tokens = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ø/gi, 'o')
    .replace(/ß/g, 'ss')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => ALIASES[token] ?? token)
  const meaningful = tokens.filter((token) => !STOP_WORDS.has(token))
  // "Hull City", "Manchester City"처럼 뜻 있는 말이 하나도 안 남으면 원래 낱말을 써요.
  return meaningful.length > 0 ? meaningful : tokens
}

/** 두 팀 이름이 얼마나 비슷한지 (0 = 다름). "Manchester City"와 "Manchester United"를 가르려고 전부 비교해요. */
export function teamScore(a: string, b: string): number {
  const left = teamTokens(a)
  const right = teamTokens(b)
  if (left.join(' ') === right.join(' ')) return 10
  const sharedTokens = left.filter((token) => right.includes(token))
  const shared = sharedTokens.length
  // "City", "United"만 같으면 다른 팀이에요.
  if (sharedTokens.every((token) => GENERIC.has(token))) return 0
  const extra = left.length + right.length - shared * 2
  return Math.max(1, 6 + shared - extra)
}

interface EspnCompetitor {
  homeAway?: string
  score?: string
  team?: { displayName?: string; shortDisplayName?: string; name?: string; color?: string; logo?: string }
}

interface EspnEvent {
  id?: string
  date?: string
  competitions?: { competitors?: EspnCompetitor[] }[]
  status?: { displayClock?: string; type?: { state?: string; shortDetail?: string; completed?: boolean } }
}

function competitorName(competitor: EspnCompetitor | undefined): string {
  const team = competitor?.team
  return team?.displayName ?? team?.name ?? team?.shortDisplayName ?? ''
}

export function pickEvent(events: EspnEvent[], home: string, away: string, kickoffMs: number): EspnEvent | null {
  let best: { event: EspnEvent; score: number } | null = null
  for (const event of events) {
    const competitors = event.competitions?.[0]?.competitors ?? []
    const espnHome = competitors.find((item) => item.homeAway === 'home')
    const espnAway = competitors.find((item) => item.homeAway === 'away')
    const homeScore = Math.max(teamScore(home, competitorName(espnHome)), 0)
    const awayScore = Math.max(teamScore(away, competitorName(espnAway)), 0)
    if (homeScore === 0 && awayScore === 0) continue
    let score = homeScore + awayScore
    // 한 팀만 맞으면 시간이 거의 같을 때만 믿어요.
    if (homeScore === 0 || awayScore === 0) {
      const eventMs = Date.parse(event.date ?? '')
      if (!Number.isFinite(kickoffMs) || !Number.isFinite(eventMs) || Math.abs(eventMs - kickoffMs) > 3 * 3600_000) continue
      score -= 2
    }
    if (!best || score > best.score) best = { event, score }
  }
  return best?.event ?? null
}

function ymd(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10).replace(/-/g, '')
}

async function getJson(url: string): Promise<unknown> {
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Error(`http-${response.status}`)
  return response.json()
}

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

function asFlag(value: unknown): boolean {
  if (typeof value === 'boolean') return value
  if (value && typeof value === 'object' && 'didSub' in value) return Boolean((value as { didSub?: unknown }).didSub)
  return false
}

function asText(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim()) return value.trim()
  if (typeof value === 'number') return String(value)
  return undefined
}

function toPlayer(raw: Record<string, unknown>): LineupPlayer | null {
  const athlete = (raw.athlete ?? {}) as Record<string, unknown>
  const name = asText(athlete.displayName) ?? asText(athlete.fullName) ?? asText(athlete.shortName)
  if (!name) return null
  const position = (raw.position ?? {}) as Record<string, unknown>
  const headshot = athlete.headshot as { href?: unknown } | string | undefined
  const photo = typeof headshot === 'string' ? headshot : asText(headshot?.href)
  const place = Number(raw.formationPlace)
  return {
    name,
    jersey: asText(raw.jersey) ?? asText(athlete.jersey),
    position: asText(position.abbreviation),
    positionName: asText(position.displayName) ?? asText(position.name),
    formationPlace: Number.isFinite(place) && place > 0 ? place : undefined,
    subbedIn: asFlag(raw.subbedIn),
    subbedOut: asFlag(raw.subbedOut),
    photo,
  }
}

export function parseRosters(summary: unknown): LineupTeam[] {
  const rosters = (summary as { rosters?: unknown })?.rosters
  if (!Array.isArray(rosters)) return []
  const teams: LineupTeam[] = []
  for (const item of rosters as Record<string, unknown>[]) {
    const list = Array.isArray(item.roster) ? (item.roster as Record<string, unknown>[]) : []
    if (list.length === 0) continue
    const team = (item.team ?? {}) as Record<string, unknown>
    const logos = Array.isArray(team.logos) ? (team.logos as { href?: string }[]) : []
    const formationRaw = item.formation as unknown
    const formation =
      asText(formationRaw) ??
      asText((formationRaw as { name?: unknown } | undefined)?.name) ??
      asText((formationRaw as { summary?: unknown } | undefined)?.summary)
    const starters: LineupPlayer[] = []
    const subs: LineupPlayer[] = []
    for (const raw of list) {
      const player = toPlayer(raw)
      if (!player) continue
      if (raw.starter === true) starters.push(player)
      else subs.push(player)
    }
    teams.push({
      side: item.homeAway === 'away' ? 'away' : 'home',
      name: asText(team.displayName) ?? asText(team.name) ?? '',
      color: asText(team.color),
      logo: asText(team.logo) ?? logos[0]?.href,
      formation,
      starters,
      subs,
    })
  }
  return teams.sort((a, b) => (a.side === b.side ? 0 : a.side === 'home' ? -1 : 1))
}

function json(body: unknown, status = 200, cacheSeconds = 0): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control':
        cacheSeconds > 0 ? `public, max-age=60, s-maxage=${cacheSeconds}, stale-while-revalidate=300` : 'no-store',
    },
  })
}

export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams
  const league = ESPN_LEAGUES[params.get('competition') ?? '']
  const home = (params.get('home') ?? '').slice(0, 80)
  const away = (params.get('away') ?? '').slice(0, 80)
  const kickoffMs = Date.parse(params.get('kickoff') ?? '')
  if (!league || !home || !away || !Number.isFinite(kickoffMs)) return json({ error: 'bad-request' }, 400)

  try {
    let event: EspnEvent | null = null
    // ESPN 날짜는 미국 시간 기준이라 하루 앞뒤도 찾아봐요.
    for (const shift of [0, -1, 1]) {
      const url = `${ESPN_BASE}/${league}/scoreboard?dates=${ymd(kickoffMs + shift * 86400_000)}`
      const data = (await getJson(url)) as { events?: EspnEvent[] }
      event = pickEvent(data.events ?? [], home, away, kickoffMs)
      if (event) break
    }
    if (!event?.id) return json({ error: 'not-found' }, 404, 600)

    const summary = await getJson(`${ESPN_BASE}/${league}/summary?event=${encodeURIComponent(event.id)}`)
    const header = (summary as { header?: { competitions?: { competitors?: EspnCompetitor[]; status?: EspnEvent['status'] }[] } })
      .header?.competitions?.[0]
    const status = header?.status ?? event.status
    const competitors = header?.competitors ?? event.competitions?.[0]?.competitors ?? []
    const state = status?.type?.state ?? 'pre'
    const teams = parseRosters(summary)
    const announced = teams.length === 2 && teams.every((team) => team.starters.length >= 11)

    const body = {
      espnEventId: event.id,
      state, // pre: 경기 전, in: 경기 중, post: 끝남
      clock: status?.displayClock,
      detail: status?.type?.shortDetail,
      score:
        state === 'pre'
          ? null
          : {
              home: asText(competitors.find((item) => item.homeAway === 'home')?.score) ?? null,
              away: asText(competitors.find((item) => item.homeAway === 'away')?.score) ?? null,
            },
      announced,
      teams: announced ? teams : [],
    }
    // 라인업이 나왔으면 경기 중엔 1분, 끝난 뒤엔 하루 동안 같은 응답을 써요. 아직이면 2분마다 다시 봐요.
    const cache = state === 'post' && announced ? 86400 : state === 'in' ? 60 : 120
    return json(body, 200, cache)
  } catch (error) {
    console.warn('[lineup] ESPN 불러오기 실패', league, home, away, error)
    return json({ error: 'network' }, 502)
  }
}
