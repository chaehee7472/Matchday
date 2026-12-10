import type { CompetitionId } from '../types'

export interface CompetitionColor {
  /** 티켓 왼쪽 띠·캘린더 표시 배경색 */
  background: string
  /** 그 위 글자색 */
  text: string
}

const CUP_YELLOW: CompetitionColor = { background: '#f5c518', text: '#3b2a1a' }

/** 리그마다 티켓 색을 하나로 통일해요. 컵대회(챔스·유로파·FA컵·EFL컵)는 모두 노랑. */
export const COMPETITION_COLORS: Readonly<Record<CompetitionId, CompetitionColor>> = {
  EPL: { background: '#1b2a5e', text: '#ffffff' },
  LALIGA: { background: '#f2721c', text: '#ffffff' },
  SERIEA: { background: '#5bb8ec', text: '#0d3550' },
  BUNDESLIGA: { background: '#d7263d', text: '#ffffff' },
  UCL: CUP_YELLOW,
  UEL: CUP_YELLOW,
  FACUP: CUP_YELLOW,
  EFLCUP: CUP_YELLOW,
}

export function getCompetitionColor(id: CompetitionId): CompetitionColor {
  return COMPETITION_COLORS[id] ?? CUP_YELLOW
}
