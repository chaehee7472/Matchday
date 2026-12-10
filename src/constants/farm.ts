export type FarmStage = '알' | '병아리' | '닭' | '쌈닭'

// 기준은 EPL 기록 라운드 수. 임시값: 알 0~4, 병아리 5~14, 닭 15~29, 쌈닭 30 이상 (나중에 조정).
export function getFarmStage(rounds: number): FarmStage {
  if (rounds < 5) return '알'
  if (rounds < 15) return '병아리'
  if (rounds < 30) return '닭'
  return '쌈닭'
}
