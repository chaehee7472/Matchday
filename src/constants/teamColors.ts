import { toKoreanTeamName } from './teams'

export interface TeamColor {
  /** 티켓 왼쪽 띠 배경색 */
  background: string
  /** 띠 위 글자색 */
  text: string
}

/**
 * 응원팀·주요 팀만 색을 지정해요. 여기에 없는 팀은 매치데이 기본 초록을 써요.
 * 키는 한글 팀 이름(toKoreanTeamName 결과)이라 영어 표기가 달라도 같은 색이 나와요.
 */
const TEAM_COLORS: Readonly<Record<string, TeamColor>> = {
  토트넘: { background: '#132257', text: '#ffffff' },
  아스널: { background: '#db0007', text: '#ffffff' },
  첼시: { background: '#034694', text: '#ffffff' },
  리버풀: { background: '#c8102e', text: '#ffffff' },
  맨시티: { background: '#6cabdd', text: '#1c2c5b' },
  맨유: { background: '#da291c', text: '#ffe500' },
  뉴캐슬: { background: '#241f20', text: '#ffffff' },
  '애스턴 빌라': { background: '#670e36', text: '#95bfe5' },
  웨스트햄: { background: '#7a263a', text: '#f3d459' },
  브라이턴: { background: '#0057b8', text: '#ffffff' },
  에버턴: { background: '#003399', text: '#ffffff' },
  풀럼: { background: '#ffffff', text: '#000000' },
  '레알 마드리드': { background: '#febe10', text: '#00529f' },
  바르셀로나: { background: '#a50044', text: '#edbb00' },
  '바이에른 뮌헨': { background: '#dc052d', text: '#ffffff' },
  도르트문트: { background: '#fde100', text: '#000000' },
  '인터 밀란': { background: '#010e80', text: '#ffffff' },
  유벤투스: { background: '#000000', text: '#ffffff' },
}

export const DEFAULT_TEAM_COLOR: TeamColor = {
  background: '#3e8424',
  text: '#ffffff',
}

export function getTeamColor(teamName: string): TeamColor | undefined {
  return TEAM_COLORS[toKoreanTeamName(teamName)]
}

/** 홈팀 → 원정팀 순서로 색이 지정된 팀을 찾고, 없으면 기본 초록을 돌려줘요. */
export function getMatchColor(homeTeam: string, awayTeam: string): TeamColor {
  return getTeamColor(homeTeam) ?? getTeamColor(awayTeam) ?? DEFAULT_TEAM_COLOR
}
