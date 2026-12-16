export const SCREENS = {
  home: {
    id: 'SCR-01',
    title: '홈',
    path: '/',
    headerTitle: '',
  },
  matches: {
    id: 'SCR-02',
    title: '경기 선택',
    path: '/matches',
    headerTitle: '경기 선택',
  },
  manualMatch: {
    id: 'SCR-03',
    title: '경기 직접 입력',
    path: '/matches/manual',
    headerTitle: '경기 직접 입력',
  },
  newRecord: {
    id: 'SCR-04',
    title: '기록 작성',
    path: '/records/new',
    headerTitle: '기록 작성',
  },
  editRecord: {
    id: 'SCR-04',
    title: '기록 수정',
    path: '/records/:id/edit',
    headerTitle: '기록 수정',
  },
  recordDetail: {
    id: 'SCR-05',
    title: '기록 상세',
    path: '/records/:id',
    headerTitle: '기록 상세',
  },
  venues: {
    id: 'SCR-06',
    title: '단관·펍',
    path: '/venues',
    headerTitle: '단관·펍',
  },
  calendar: {
    id: 'SCR-07',
    title: '캘린더',
    path: '/records',
    headerTitle: '캘린더',
  },
  teamSettings: {
    id: 'SCR-08',
    title: '응원팀 설정',
    path: '/settings/team',
    headerTitle: '응원팀 설정',
  },
  settings: {
    id: 'SCR-09',
    title: '설정·백업',
    path: '/settings',
    headerTitle: '설정·백업',
  },
  notFound: {
    id: 'SCR-10',
    title: '페이지를 찾을 수 없어요',
    path: '*',
    headerTitle: '페이지를 찾을 수 없어요',
  },
  awards: {
    id: 'SCR-12',
    title: '내가 뽑은 선수',
    path: '/awards',
    headerTitle: '내가 뽑은 선수',
  },
  stats: {
    id: 'SCR-13',
    title: '기록 통계',
    path: '/stats',
    headerTitle: '기록 통계',
  },
  badges: {
    id: 'SCR-14',
    title: '배지 모음',
    path: '/badges',
    headerTitle: '배지 모음',
  },
  recap: {
    id: 'SCR-15',
    title: '시즌 결산',
    path: '/recap',
    headerTitle: '시즌 결산',
  },
  account: {
    id: 'SCR-16',
    title: '계정·기기 연동',
    path: '/account',
    headerTitle: '계정·기기 연동',
  },
  news: {
    id: 'SCR-17',
    title: '현지 뉴스',
    path: '/news',
    headerTitle: '현지 뉴스',
  },
  lineup: {
    id: 'SCR-18',
    title: '라인업',
    path: '/lineup',
    headerTitle: '라인업',
  },
  newsReader: {
    id: 'SCR-18',
    title: '기사 읽기',
    path: '/news/read',
    headerTitle: '기사 읽기',
  },
  myPage: {
    id: 'SCR-11',
    title: '마이페이지',
    path: '/my',
    headerTitle: '마이페이지',
  },
} as const

export type ScreenInfo = (typeof SCREENS)[keyof typeof SCREENS]

export const SCREEN_LIST: readonly ScreenInfo[] = Object.values(SCREENS)

export const ROUTES = {
  home: SCREENS.home.path,
  matches: SCREENS.matches.path,
  manualMatch: SCREENS.manualMatch.path,
  newRecord: SCREENS.newRecord.path,
  recordEdit: SCREENS.editRecord.path,
  recordDetail: SCREENS.recordDetail.path,
  venues: SCREENS.venues.path,
  records: SCREENS.calendar.path,
  my: SCREENS.myPage.path,
  awards: SCREENS.awards.path,
  stats: SCREENS.stats.path,
  badges: SCREENS.badges.path,
  recap: SCREENS.recap.path,
  teamSettings: SCREENS.teamSettings.path,
  settings: SCREENS.settings.path,
  account: SCREENS.account.path,
  news: SCREENS.news.path,
  newsReader: SCREENS.newsReader.path,
  lineup: SCREENS.lineup.path,
  notFound: SCREENS.notFound.path,
} as const
