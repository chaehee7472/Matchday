import { FAVORITE_TEAM_GROUPS } from './favoriteTeams'

export type NewsLeagueId = 'pl' | 'laliga' | 'bundesliga' | 'seriea' | 'europe'

export interface NewsLeague {
  id: NewsLeagueId
  label: string
  /** 이 리그 팀 버튼 (응원팀 설정과 같은 한글 이름). 유럽 대항전은 팀 버튼이 없어요. */
  teams: readonly string[]
}

const teamsOf = (league: string) =>
  FAVORITE_TEAM_GROUPS.find((group) => group.league === league)?.teams ?? []

export const NEWS_LEAGUES: readonly NewsLeague[] = [
  { id: 'pl', label: '프리미어리그', teams: teamsOf('프리미어리그') },
  { id: 'laliga', label: '라리가', teams: teamsOf('라리가') },
  { id: 'bundesliga', label: '분데스리가', teams: teamsOf('분데스리가') },
  { id: 'seriea', label: '세리에 A', teams: teamsOf('세리에 A') },
  { id: 'europe', label: '챔스·유로파', teams: [] },
]

export function findLeagueOfTeam(team: string): NewsLeague | undefined {
  return NEWS_LEAGUES.find((league) => league.teams.includes(team))
}

export interface Journalist {
  name: string
  /** X 아이디 (@ 없이) */
  handle: string
  /** 소속·담당을 짧게 */
  note: string
}

/**
 * 기본으로 보여 주는 기자 X 계정이에요. 이적·이동이 잦아서 화면에서 직접 더하거나 뺄 수 있어요.
 * 리그 키에는 그 리그 전체를 다루는 기자, 팀 키에는 그 팀 담당 기자를 넣어요.
 */
/**
 * 기자 X 목록에서 맨 위에 먼저 보여 줄 계정 순서예요(공신력 높은 순, 소문자 핸들).
 * 접힌 상태에서는 이 순서로 정렬한 앞의 2명만 보이고, 더보기를 누르면 전부 펼쳐져요.
 */
export const TOP_JOURNALIST_HANDLES: readonly string[] = [
  'david_ornstein',
  'spursarmytweets',
  'fabrizioromano',
]

/** 접힌 상태에서 보여 줄 기자 수 */
export const JOURNALISTS_PREVIEW_COUNT = 2

export const DEFAULT_JOURNALISTS: Readonly<Record<string, readonly Journalist[]>> = {
  'league:pl': [
    { name: 'David Ornstein', handle: 'David_Ornstein', note: '디 애슬레틱 · 이적 1티어' },
    { name: 'Fabrizio Romano', handle: 'FabrizioRomano', note: '이적 소식' },
    { name: 'Dharmesh Sheth', handle: 'SkySports_Sheth', note: '스카이 스포츠' },
  ],
  'league:laliga': [
    { name: 'Fabrizio Romano', handle: 'FabrizioRomano', note: '이적 소식' },
  ],
  'league:bundesliga': [
    { name: 'Florian Plettenberg', handle: 'Plettigoal', note: '스카이 독일' },
    { name: 'Christian Falk', handle: 'cfbayern', note: '빌트' },
  ],
  'league:seriea': [
    { name: 'Gianluca Di Marzio', handle: 'DiMarzio', note: '스카이 이탈리아' },
    { name: 'Matteo Moretto', handle: 'MatteMoretto', note: '이적 소식' },
    { name: 'Nicolò Schira', handle: 'NicoSchira', note: '이적 소식' },
  ],
  'league:europe': [
    { name: 'Fabrizio Romano', handle: 'FabrizioRomano', note: '이적 소식' },
    { name: 'David Ornstein', handle: 'David_Ornstein', note: '디 애슬레틱' },
  ],
  토트넘: [
    { name: 'Alasdair Gold', handle: 'AlasdairGold', note: 'football.london' },
    { name: 'Jack Pitt-Brooke', handle: 'JackPittBrooke', note: '디 애슬레틱' },
  ],
  아스널: [
    { name: 'Charles Watts', handle: 'charles_watts', note: '아스널 전문' },
    { name: 'James McNicholas', handle: 'Gunnerblog', note: '디 애슬레틱' },
  ],
  첼시: [
    { name: 'Simon Johnson', handle: 'SJohnsonSport', note: '디 애슬레틱' },
    { name: 'Matt Law', handle: 'Matt_Law_DT', note: '텔레그래프' },
    { name: 'Nizaar Kinsella', handle: 'NizaarKinsella', note: 'BBC' },
  ],
  리버풀: [
    { name: 'Paul Joyce', handle: '_pauljoyce', note: '더 타임스' },
    { name: 'James Pearce', handle: 'JamesPearceLFC', note: '디 애슬레틱' },
  ],
  맨시티: [{ name: 'Sam Lee', handle: 'SamLee', note: '디 애슬레틱' }],
  맨유: [
    { name: 'Laurie Whitwell', handle: 'lauriewhitwell', note: '디 애슬레틱' },
    { name: 'Simon Stone', handle: 'sistoney67', note: 'BBC' },
    { name: 'Samuel Luckhurst', handle: 'samuelluckhurst', note: '맨유 담당' },
  ],
  뉴캐슬: [
    { name: 'Chris Waugh', handle: 'ChrisWaugh_Sport', note: '디 애슬레틱' },
    { name: 'Craig Hope', handle: 'CraigHope_DM', note: '데일리 메일' },
  ],
  '레알 마드리드': [{ name: 'Mario Cortegana', handle: 'MarioCortegana', note: '디 애슬레틱' }],
  바르셀로나: [
    { name: 'Gerard Romero', handle: 'gerardromero', note: '바르사 전문' },
    { name: 'Fernando Polo', handle: 'FernandoPolo', note: '문도 데포르티보' },
  ],
  '바이에른 뮌헨': [{ name: 'Christian Falk', handle: 'cfbayern', note: '빌트' }],
}

/** 팀 키는 한글 팀 이름, 리그 키는 'league:pl' 처럼 써요. */
export function journalistKey(scope: NewsScope): string {
  return scope.kind === 'team' ? scope.team : `league:${scope.league}`
}

export type NewsScope =
  | { kind: 'league'; league: NewsLeagueId }
  | { kind: 'team'; league: NewsLeagueId; team: string }

export function scopeParam(scope: NewsScope): string {
  return scope.kind === 'team' ? `team:${scope.team}` : `league:${scope.league}`
}

export function xProfileUrl(handle: string): string {
  return `https://x.com/${encodeURIComponent(handle)}`
}

/** 앱 안 번역 키가 없을 때 기사 전체를 구글 번역 웹으로 열어요. */
export function googleTranslateUrl(articleUrl: string): string {
  return `https://translate.google.com/translate?sl=auto&tl=ko&u=${encodeURIComponent(articleUrl)}`
}
