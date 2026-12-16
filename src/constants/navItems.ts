import type { ComponentType } from 'react'
import { BeerIcon } from '../components/icons/BeerIcon'
import { CalendarIcon } from '../components/icons/CalendarIcon'
import { ChickBallIcon } from '../components/icons/ChickBallIcon'
import { HomeIcon } from '../components/icons/HomeIcon'
import { NewsIcon } from '../components/icons/NewsIcon'
import { PersonIcon } from '../components/icons/PersonIcon'
import { ROUTES } from './routes'

export interface NavItem {
  to: string
  label: string
  Icon: ComponentType
  isCenter: boolean
}

const navItems = [
  { to: ROUTES.home, label: '홈', Icon: HomeIcon, isCenter: false },
  { to: ROUTES.news, label: '뉴스', Icon: NewsIcon, isCenter: false },
  { to: ROUTES.records, label: '캘린더', Icon: CalendarIcon, isCenter: false },
  { to: ROUTES.matches, label: '기록하기', Icon: ChickBallIcon, isCenter: true },
  { to: ROUTES.venues, label: '단관·펍', Icon: BeerIcon, isCenter: false },
  { to: ROUTES.my, label: '마이페이지', Icon: PersonIcon, isCenter: false },
] satisfies readonly NavItem[]

export default navItems
