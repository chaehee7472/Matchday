import type { CompetitionId, MatchRecord, Rating, WatchType } from '../types'
import { loadData, saveData } from './storage'

/** 예시 기록은 id가 이 글자로 시작해요. 그래서 예시만 골라 지울 수 있어요. */
export const DEMO_ID_PREFIX = 'demo-'
const DEMO_META_KEY = 'matchday:demo'
const AWARDS_KEY = 'matchday:awards'
const SEASON = '2026-2027'

export function isDemoRecord(record: Pick<MatchRecord, 'id'>): boolean {
  return record.id.startsWith(DEMO_ID_PREFIX)
}

interface DemoMatch {
  round?: number
  competition?: CompetitionId
  /** KST 'YYYY-MM-DD HH:mm' */
  kickoff: string
  home: string
  away: string
  score: [number, number]
  watch?: WatchType
  venueId?: string
  title: string
  rating: Rating
  keywords?: string[]
  content?: string
  oneLiner?: string
  best?: string
  worst?: string
}

// 시연용으로 지어낸 예시예요. 실제 경기 결과가 아니에요.
const DEMO_MATCHES: DemoMatch[] = [
  { round: 1, kickoff: '2026-08-22 23:00', home: 'Tottenham Hotspur', away: 'Burnley', score: [3, 0], title: '⚽ 개막전부터 시원하게', rating: 5, keywords: ['개막전', '홈 첫승'], oneLiner: '새 시즌 느낌 좋다', best: '매디슨' },
  { round: 2, kickoff: '2026-08-30 00:30', home: 'Manchester City', away: 'Tottenham Hotspur', score: [2, 2], title: '🔥 원정에서 승점 1점', rating: 4, keywords: ['극장골'], content: '후반 막판 동점골에 소리 질렀다. 원정에서 이 정도면 만족.', best: '쿨루세브스키' },
  { round: 3, kickoff: '2026-09-13 04:00', home: 'Tottenham Hotspur', away: 'Brentford', score: [1, 0], title: '🌙 새벽 알람 맞춘 보람', rating: 4, keywords: ['새벽', '클린시트'], oneLiner: '졸렸지만 이겼다', best: '비카리오' },
  { round: 4, kickoff: '2026-09-20 23:00', home: 'Liverpool', away: 'Arsenal', score: [1, 1], title: '📺 빅매치 중립 관전', rating: 3, keywords: ['빅매치'], content: '응원팀 경기 없는 주라 빅매치 구경.' },
  { round: 5, kickoff: '2026-09-27 21:30', home: 'Tottenham Hotspur', away: 'Fulham', score: [2, 1], watch: 'venue', venueId: 'corky-pub', title: '🍻 펍에서 다 같이 역전승', rating: 5, keywords: ['단관', '역전승'], oneLiner: '같이 보니 두 배로 신난다', best: '솔란케', worst: '없음' },
  { round: 6, kickoff: '2026-10-04 23:00', home: 'Aston Villa', away: 'Tottenham Hotspur', score: [2, 0], title: '😢 원정 완패', rating: 2, keywords: ['패배'], content: '전반부터 밀렸다. 다음 경기는 꼭.', worst: '수비진 전체' },
  { round: 7, kickoff: '2026-10-19 00:30', home: 'Tottenham Hotspur', away: 'Chelsea', score: [2, 2], title: '🔥 런던 더비 무승부', rating: 4, keywords: ['런던 더비'], oneLiner: '심장 터질 뻔', best: '로메로' },
  { round: 8, kickoff: '2026-10-25 23:00', home: 'Newcastle United', away: 'Tottenham Hotspur', score: [1, 2], title: '✈️ 원정 승리 짜릿', rating: 5, keywords: ['원정승'], best: '존슨' },
  { round: 9, kickoff: '2026-11-01 04:00', home: 'Tottenham Hotspur', away: 'Everton', score: [3, 1], title: '🌙 새벽 세 골 잔치', rating: 4, keywords: ['새벽', '멀티골'], best: '솔란케' },
  { round: 10, kickoff: '2026-11-08 21:30', home: 'Tottenham Hotspur', away: 'Arsenal', score: [1, 1], watch: 'venue', venueId: 'biggies', title: '🍻 북런던 더비 단관', rating: 5, keywords: ['북런던 더비', '단관'], content: '펍 전체가 하나 된 느낌. 무승부여도 분위기 최고였다.', oneLiner: '분위기 MVP는 우리 테이블' },
  { round: 11, kickoff: '2026-11-22 00:00', home: 'Brighton and Hove Albion', away: 'Tottenham Hotspur', score: [0, 0], title: '😐 지루한 0대0', rating: 2, keywords: ['무승부'] },
  { round: 12, kickoff: '2026-11-29 23:00', home: 'Tottenham Hotspur', away: 'Fulham', score: [2, 1], title: '⚽ 후반 역전승', rating: 4, keywords: ['역전승'], best: '매디슨' },
  { round: 13, kickoff: '2026-12-03 04:30', home: 'Manchester United', away: 'Tottenham Hotspur', score: [1, 3], title: '🌙 주중 새벽 원정 대승', rating: 5, keywords: ['새벽', '원정승'], oneLiner: '출근길이 가벼웠다', best: '쿨루세브스키' },
  { round: 14, kickoff: '2026-12-06 21:30', home: 'Tottenham Hotspur', away: 'Crystal Palace', score: [2, 0], watch: 'venue', venueId: 'dj-lux-lounge', title: '🍻 대전 축구펍 원정 단관', rating: 4, keywords: ['단관', '대전'] },
  { round: 15, kickoff: '2026-12-10 05:00', home: 'Liverpool', away: 'Chelsea', score: [2, 1], title: '📺 출근 전 한 경기', rating: 3, keywords: ['새벽'] },
  { competition: 'UCL', kickoff: '2026-10-22 04:00', home: 'Tottenham Hotspur', away: 'Real Madrid', score: [1, 2], title: '⭐ 챔스의 밤', rating: 4, keywords: ['챔스', '새벽'], content: '졌지만 경기력은 좋았다.' },
  { competition: 'UCL', kickoff: '2026-11-26 05:00', home: 'Bayern Munich', away: 'Tottenham Hotspur', score: [2, 2], title: '⭐ 뮌헨 원정 무승부', rating: 4, keywords: ['챔스'] },
  { competition: 'LALIGA', round: 9, kickoff: '2026-10-26 23:15', home: 'Real Madrid', away: 'Barcelona', score: [2, 3], title: '🇪🇸 엘 클라시코', rating: 5, keywords: ['엘클라시코'] },
  { competition: 'EFLCUP', kickoff: '2026-10-29 04:45', home: 'Tottenham Hotspur', away: 'Leeds United', score: [3, 1], title: '🏆 카라바오컵 16강', rating: 3, keywords: ['컵대회'] },
]

export const DEMO_COUNT = DEMO_MATCHES.length

const DEMO_WEEKLY: Record<string, { player: string; manager?: string }> = {
  '5': { player: '솔란케' },
  '8': { player: '존슨' },
  '10': { player: '매디슨' },
  '13': { player: '쿨루세브스키' },
}

const DEMO_MONTHLY: Record<string, string> = {
  '2026-09': '비카리오',
  '2026-10': '솔란케',
  '2026-11': '매디슨',
}

/** 같은 화면의 useRecords에도 바뀐 기록을 알려요. */
function announceChange() {
  window.dispatchEvent(new StorageEvent('storage', { key: 'matchday:data' }))
}

function toRecord(match: DemoMatch, index: number): MatchRecord {
  const [date, time] = match.kickoff.split(' ')
  const kickoff = new Date(`${date}T${time}:00+09:00`).toISOString()
  const createdAt = new Date(Date.parse(kickoff) + 3 * 60 * 60 * 1000).toISOString()
  const template =
    match.oneLiner || match.best || match.worst
      ? {
          ...(match.oneLiner ? { oneLiner: match.oneLiner } : {}),
          ...(match.best ? { bestPlayer: match.best } : {}),
          ...(match.worst ? { worstPlayer: match.worst } : {}),
        }
      : undefined
  const competition = match.competition ?? 'EPL'
  return {
    id: `${DEMO_ID_PREFIX}${String(index + 1).padStart(2, '0')}`,
    createdAt,
    updatedAt: createdAt,
    competition,
    source: competition === 'EPL' || competition === 'LALIGA' ? 'api' : 'manual',
    season: SEASON,
    ...(match.round !== undefined ? { round: match.round } : {}),
    matchDate: date,
    kickoff,
    homeTeam: match.home,
    awayTeam: match.away,
    homeScore: match.score[0],
    awayScore: match.score[1],
    watchType: match.watch ?? 'home',
    ...(match.venueId ? { venueId: match.venueId } : {}),
    title: match.title,
    rating: match.rating,
    ...(match.content ? { content: match.content } : {}),
    keywords: match.keywords ?? [],
    photoIds: [],
    ...(template ? { template } : {}),
  }
}

export function countDemoRecords(): number {
  return loadData().records.filter(isDemoRecord).length
}

interface DemoMeta {
  weekly: string[]
  monthly: string[]
}

function readAwardsRaw(): { weekly: Record<string, unknown>; monthly: Record<string, unknown> } {
  try {
    const parsed = JSON.parse(localStorage.getItem(AWARDS_KEY) ?? '{}')
    return {
      // 선수 사진 같은 다른 칸은 그대로 남겨요.
      ...(parsed && typeof parsed === 'object' ? parsed : {}),
      weekly: parsed?.weekly && typeof parsed.weekly === 'object' ? parsed.weekly : {},
      monthly: parsed?.monthly && typeof parsed.monthly === 'object' ? parsed.monthly : {},
    }
  } catch {
    return { weekly: {}, monthly: {} }
  }
}

/** 예시 기록과 예시 선수 투표를 넣어요. 이미 있던 기록·투표는 건드리지 않아요. */
export function addDemoData(): number {
  const data = loadData()
  const demoRecords = DEMO_MATCHES.map(toRecord)
  const records = [...data.records.filter((record) => !isDemoRecord(record)), ...demoRecords]
  if (!saveData({ ...data, records })) {
    throw new Error('저장 공간이 부족해서 예시 기록을 넣지 못했어요.')
  }

  const awards = readAwardsRaw()
  const meta: DemoMeta = { weekly: [], monthly: [] }
  for (const [round, award] of Object.entries(DEMO_WEEKLY)) {
    if (!awards.weekly[round]) {
      awards.weekly[round] = award
      meta.weekly.push(round)
    }
  }
  for (const [month, player] of Object.entries(DEMO_MONTHLY)) {
    if (!awards.monthly[month]) {
      awards.monthly[month] = player
      meta.monthly.push(month)
    }
  }
  try {
    localStorage.setItem(AWARDS_KEY, JSON.stringify(awards))
    localStorage.setItem(DEMO_META_KEY, JSON.stringify(meta))
  } catch {
    // 선수 투표 예시는 못 넣어도 기록 예시는 이미 들어갔어요.
  }
  announceChange()
  return demoRecords.length
}

/** 예시 기록과 예시로 넣은 선수 투표만 지워요. */
export function removeDemoData(): number {
  const data = loadData()
  const removed = data.records.filter(isDemoRecord).length
  if (!saveData({ ...data, records: data.records.filter((record) => !isDemoRecord(record)) })) {
    throw new Error('예시 기록을 지우지 못했어요.')
  }
  try {
    const meta = JSON.parse(localStorage.getItem(DEMO_META_KEY) ?? 'null') as DemoMeta | null
    if (meta) {
      const awards = readAwardsRaw()
      meta.weekly.forEach((round) => delete awards.weekly[round])
      meta.monthly.forEach((month) => delete awards.monthly[month])
      localStorage.setItem(AWARDS_KEY, JSON.stringify(awards))
    }
    localStorage.removeItem(DEMO_META_KEY)
  } catch {
    // 투표 정리는 실패해도 기록 삭제는 끝났어요.
  }
  announceChange()
  return removed
}
