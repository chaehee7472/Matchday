export type CompetitionId =
  | 'EPL'
  | 'LALIGA'
  | 'BUNDESLIGA'
  | 'SERIEA'
  | 'UCL'
  | 'UEL'
  | 'FACUP'
  | 'EFLCUP'

export type WatchType = 'home' | 'venue'

export type MatchSource = 'api' | 'manual'

export type Rating = 1 | 2 | 3 | 4 | 5

export interface RecordTemplate {
  oneLiner?: string
  bestPlayer?: string
  worstPlayer?: string
}

export interface MatchRecord {
  id: string
  createdAt: string
  updatedAt: string
  competition: CompetitionId
  source: MatchSource
  externalEventId?: string
  season: string
  round?: number
  matchDate: string
  kickoff?: string
  homeTeam: string
  awayTeam: string
  homeBadge?: string
  awayBadge?: string
  homeScore?: number
  awayScore?: number
  watchType: WatchType
  venueId?: string
  title: string
  rating: Rating
  content?: string
  keywords: string[]
  photoIds: string[]
  template?: RecordTemplate
}

export type VenueRegion = '마포·홍대' | '이태원·용산' | '강남' | '부산' | '대전'

export type VenueSport =
  | '해외축구'
  | '축구 중계'
  | 'K리그'
  | '야구'
  | '미식축구'
  | '종합 스포츠'

export interface Venue {
  id: string
  name: string
  region: VenueRegion
  /** 동네 이름(예: 연남동) */
  area: string
  sports: VenueSport[]
  /** 카드에 보이는 짧은 특징 */
  tags: string[]
  description?: string
  address?: string
  instagramUrl?: string
  naverMapUrl?: string
  /** 가게 정보 출처(소개 글) */
  sourceName?: string
  sourceUrl?: string
}

export interface League {
  id: CompetitionId
  name: string
  englishName: string
  totalRounds?: number
  apiLeagueId?: number
  countsForProgress: boolean
}

export interface Fixture {
  eventId: string
  competition: CompetitionId
  season: string
  round: number
  homeTeam: string
  awayTeam: string
  homeBadge?: string
  awayBadge?: string
  homeScore: number | null
  awayScore: number | null
  kickoffUtc?: string
  matchDateKst: string
  kickoffTimeKst?: string
  status: 'scheduled' | 'finished' | 'postponed' | 'unknown'
  venue?: string
}

export interface ApiMatchDraft {
  source: 'api'
  fixture: Fixture
}

export interface ManualMatchDraft {
  source: 'manual'
  competition: CompetitionId
  season: string
  round?: number
  roundStage?: string
  matchDateKst: string
  kickoffTimeKst?: string
  homeTeam: string
  awayTeam: string
  homeScore?: number
  awayScore?: number
}

export type DraftMatch = ApiMatchDraft | ManualMatchDraft
