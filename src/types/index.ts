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

export interface Venue {
  id: string
  name: string
  region: string
  address?: string
  instagramUrl?: string
  naverMapUrl?: string
  description?: string
}

export interface League {
  id: CompetitionId
  name: string
  englishName: string
  totalRounds?: number
  apiLeagueId?: number
  countsForProgress: boolean
}
