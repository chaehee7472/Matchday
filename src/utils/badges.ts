import { CURRENT_SEASON } from '../constants/leagues'
import type { MatchRecord } from '../types'
import type { Awards } from './awards'
import { calculateEplProgress, isDawnRecord } from './records'
import { isFavoriteTeam } from './settings'

export interface BadgeStatus {
  id: string
  emoji: string
  name: string
  description: string
  /** 메달 색 */
  color: string
  current: number
  goal: number
  earned: boolean
}

interface BadgeContext {
  records: MatchRecord[]
  awards: Awards
  favoriteTeam?: string
}

interface BadgeDefinition {
  id: string
  emoji: string
  name: string
  description: string
  color: string
  goal: number
  count: (context: BadgeContext) => number
}

function longestRoundStreak(rounds: number[]): number {
  let best = 0
  let streak = 0
  let previous = -10
  for (const round of rounds) {
    streak = round === previous + 1 ? streak + 1 : 1
    best = Math.max(best, streak)
    previous = round
  }
  return best
}

const BADGES: BadgeDefinition[] = [
  { id: 'first-ticket', emoji: '🎟️', name: '첫 티켓', description: '첫 경기를 기록했어요', color: '#ffd23f', goal: 1, count: ({ records }) => records.length },
  { id: 'first-dawn', emoji: '🌙', name: '새벽 집관러', description: '새벽(0~6시) 경기를 처음 기록했어요', color: '#8ecae6', goal: 1, count: ({ records }) => records.filter(isDawnRecord).length },
  { id: 'dawn-5', emoji: '🦉', name: '올빼미', description: '새벽 경기 5개를 기록했어요', color: '#6c7bd1', goal: 5, count: ({ records }) => records.filter(isDawnRecord).length },
  { id: 'first-venue', emoji: '🍻', name: '첫 단관', description: '펍에서 같이 본 경기를 기록했어요', color: '#f28c28', goal: 1, count: ({ records }) => records.filter((record) => record.watchType === 'venue').length },
  { id: 'pub-crawler', emoji: '🗺️', name: '펍 탐험가', description: '서로 다른 펍 3곳에서 단관했어요', color: '#e5484d', goal: 3, count: ({ records }) => new Set(records.map((record) => record.venueId).filter(Boolean)).size },
  { id: 'season-10', emoji: '🔟', name: '시즌 10경기', description: '이번 시즌 10경기를 기록했어요', color: '#5fd6a4', goal: 10, count: ({ records }) => records.filter((record) => record.season === CURRENT_SEASON).length },
  { id: 'half-season', emoji: '🌽', name: '반환점', description: '프리미어리그 19라운드를 기록했어요', color: '#f5c518', goal: 19, count: ({ records }) => calculateEplProgress(records).rounds },
  { id: 'full-season', emoji: '🏆', name: '38라운드 완주', description: '프리미어리그 38라운드를 모두 기록했어요', color: '#c9a227', goal: 38, count: ({ records }) => calculateEplProgress(records).rounds },
  { id: 'streak-5', emoji: '🔥', name: '5연속 라운드', description: '프리미어리그 5라운드 연속으로 기록했어요', color: '#ff7a45', goal: 5, count: ({ records }) => longestRoundStreak(calculateEplProgress(records).recordedRounds) },
  { id: 'fan-10', emoji: '⭐', name: '찐팬', description: '응원팀 경기를 10개 기록했어요', color: '#1b2a5e', goal: 10, count: ({ records, favoriteTeam }) => records.filter((record) => isFavoriteTeam(record.homeTeam, favoriteTeam) || isFavoriteTeam(record.awayTeam, favoriteTeam)).length },
  { id: 'five-stars', emoji: '💯', name: '인생 경기', description: '별점 5점 경기를 3개 기록했어요', color: '#f7a1c4', goal: 3, count: ({ records }) => records.filter((record) => record.rating === 5).length },
  { id: 'photographer', emoji: '📸', name: '직관 같은 집관', description: '사진을 10장 남겼어요', color: '#9b8cff', goal: 10, count: ({ records }) => records.reduce((sum, record) => sum + record.photoIds.length, 0) },
  { id: 'big-four', emoji: '🌍', name: '4대 리그 정복', description: 'EPL·라리가·분데스리가·세리에 A를 모두 봤어요', color: '#3a7d22', goal: 4, count: ({ records }) => new Set(records.map((record) => record.competition).filter((id) => ['EPL', 'LALIGA', 'BUNDESLIGA', 'SERIEA'].includes(id))).size },
  { id: 'ucl-night', emoji: '🌟', name: '챔스의 밤', description: '챔피언스리그 경기를 기록했어요', color: '#2c3e8f', goal: 1, count: ({ records }) => records.filter((record) => record.competition === 'UCL').length },
  { id: 'scout', emoji: '🏅', name: '스카우터', description: '이주의 선수를 5번 뽑았어요', color: '#d4a017', goal: 5, count: ({ awards }) => Object.values(awards.weekly).filter((award) => award.player).length },
]

export function calculateBadges(context: BadgeContext): BadgeStatus[] {
  return BADGES.map(({ count, ...badge }) => {
    const current = count(context)
    return { ...badge, current: Math.min(current, badge.goal), earned: current >= badge.goal }
  })
}
