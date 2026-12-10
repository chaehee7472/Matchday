export const KOREAN_TEAM_NAMES: Readonly<Record<string, string>> = {
  Arsenal: '아스널',
  AstonVilla: '애스턴 빌라',
  'Aston Villa': '애스턴 빌라',
  Bournemouth: '본머스',
  Brentford: '브렌트퍼드',
  Brighton: '브라이턴',
  'Brighton and Hove Albion': '브라이턴',
  Burnley: '번리',
  Chelsea: '첼시',
  'Crystal Palace': '크리스털 팰리스',
  Everton: '에버턴',
  Fulham: '풀럼',
  Leeds: '리즈',
  'Leeds United': '리즈',
  Liverpool: '리버풀',
  'Manchester City': '맨시티',
  'Manchester United': '맨유',
  Newcastle: '뉴캐슬',
  'Newcastle United': '뉴캐슬',
  'Nottingham Forest': '노팅엄 포리스트',
  Sunderland: '선덜랜드',
  'Tottenham Hotspur': '토트넘',
  'West Ham': '웨스트햄',
  'West Ham United': '웨스트햄',
  Wolves: '울버햄프턴',
  'Wolverhampton Wanderers': '울버햄프턴',
}

export function toKoreanTeamName(name: string): string {
  return KOREAN_TEAM_NAMES[name] ?? name
}
