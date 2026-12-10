export type FarmStage = '알' | '병아리' | '닭' | '쌈닭'

export interface FarmStageInfo {
  stage: FarmStage
  emoji: string
  /** 이 단계가 시작되는 EPL 기록 라운드 수 */
  minRounds: number
  message: string
}

// 기준은 이번 시즌 EPL 기록 라운드 수: 알 0~4, 병아리 5~14, 닭 15~29, 쌈닭 30 이상.
export const FARM_STAGES: readonly FarmStageInfo[] = [
  { stage: '알', emoji: '🥚', minRounds: 0, message: '따뜻하게 품는 중이에요' },
  { stage: '병아리', emoji: '🐣', minRounds: 5, message: '삐약! 알을 깨고 나왔어요' },
  { stage: '닭', emoji: '🐔', minRounds: 15, message: '어엿한 닭으로 자랐어요' },
  { stage: '쌈닭', emoji: '🥊', minRounds: 30, message: '어떤 경기도 끝까지 보는 쌈닭!' },
]

export function getFarmStageInfo(rounds: number): FarmStageInfo {
  let current = FARM_STAGES[0]
  for (const info of FARM_STAGES) {
    if (rounds >= info.minRounds) current = info
  }
  return current
}

export function getFarmStage(rounds: number): FarmStage {
  return getFarmStageInfo(rounds).stage
}

/** 다음 단계와 남은 라운드 수. 마지막 단계면 null */
export function getNextFarmStage(
  rounds: number,
): { info: FarmStageInfo; remaining: number } | null {
  const next = FARM_STAGES.find((info) => info.minRounds > rounds)
  return next ? { info: next, remaining: next.minRounds - rounds } : null
}
