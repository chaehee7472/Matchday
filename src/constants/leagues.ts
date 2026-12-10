import type { League } from '../types'

export const LEAGUES: League[] = [
  {
    id: 'EPL',
    name: '프리미어리그',
    englishName: 'Premier League',
    totalRounds: 38,
    apiLeagueId: 4328,
    countsForProgress: true,
  },
  {
    id: 'LALIGA',
    name: '라리가',
    englishName: 'La Liga',
    totalRounds: 38,
    apiLeagueId: 4335,
    countsForProgress: false,
  },
  {
    id: 'BUNDESLIGA',
    name: '분데스리가',
    englishName: 'Bundesliga',
    totalRounds: 34,
    apiLeagueId: 4331,
    countsForProgress: false,
  },
  {
    id: 'SERIEA',
    name: '세리에 A',
    englishName: 'Serie A',
    totalRounds: 38,
    apiLeagueId: 4332,
    countsForProgress: false,
  },
  {
    id: 'UCL',
    name: '챔피언스리그',
    englishName: 'UEFA Champions League',
    countsForProgress: false,
  },
  {
    id: 'UEL',
    name: '유로파리그',
    englishName: 'UEFA Europa League',
    countsForProgress: false,
  },
  {
    id: 'FACUP',
    name: 'FA컵',
    englishName: 'FA Cup',
    countsForProgress: false,
  },
  {
    id: 'EFLCUP',
    name: 'EFL컵',
    englishName: 'EFL Cup',
    countsForProgress: false,
  },
]

export const CURRENT_SEASON = '2026-2027'

// 진행도는 EPL 기록만 집계하며, 같은 라운드의 여러 경기는 라운드 수로 한 번만 계산합니다.
