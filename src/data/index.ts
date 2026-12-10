import type { Venue, VenueRegion, VenueSport } from '../types'
import venuesJson from './venues.json'

/** 2026년 12월 기사·소개 글을 참고해 직접 정리한 가게 목록(프로젝트용 정적 데이터). */
export const VENUES = venuesJson as Venue[]

export const VENUE_REGIONS: VenueRegion[] = [
  '마포·홍대',
  '이태원·용산',
  '강남',
  '부산',
  '대전',
]

export const VENUE_SPORTS: VenueSport[] = [
  '해외축구',
  '축구 중계',
  '야구',
  '미식축구',
  '종합 스포츠',
]
