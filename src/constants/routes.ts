export const ROUTES = {
  home: '/',
  matches: '/matches',
  manualMatch: '/matches/manual',
  newRecord: '/records/new',
  recordEdit: '/records/:id/edit',
  recordDetail: '/records/:id',
  venues: '/venues',
  records: '/records',
  teamSettings: '/settings/team',
  settings: '/settings',
  notFound: '*',
} as const

export const PAGE_ROUTES = [
  { path: ROUTES.home, title: 'SCR-01 홈' },
  { path: ROUTES.matches, title: 'SCR-02 경기 선택' },
  { path: ROUTES.manualMatch, title: 'SCR-03 경기 직접 입력' },
  { path: ROUTES.newRecord, title: 'SCR-04 기록 작성·수정' },
  { path: ROUTES.recordEdit, title: 'SCR-04 기록 작성·수정' },
  { path: ROUTES.recordDetail, title: 'SCR-05 기록 상세' },
  { path: ROUTES.venues, title: 'SCR-06 단관·펍 목록' },
  { path: ROUTES.records, title: 'SCR-07 기록 목록·캘린더' },
  { path: ROUTES.teamSettings, title: 'SCR-08 응원팀 설정' },
  { path: ROUTES.settings, title: 'SCR-09 설정·백업' },
] as const
