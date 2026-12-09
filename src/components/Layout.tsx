import { Link, matchPath, NavLink, Outlet, useLocation } from 'react-router-dom'
import { PAGE_ROUTES, ROUTES } from '../constants/routes'

const navigationItems = [
  { to: ROUTES.home, label: '홈', icon: '⌂', end: true },
  { to: ROUTES.records, label: '기록', icon: '▤', end: false },
  { to: ROUTES.matches, label: '경기 선택', icon: '⚽', end: false },
  { to: ROUTES.venues, label: '단관·펍', icon: '⌖', end: false },
] as const

function Layout() {
  const { pathname } = useLocation()
  const currentPageTitle =
    PAGE_ROUTES.find(({ path }) => matchPath(path, pathname))?.title ??
    'SCR-10 404·오류 화면'

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="site-header-inner">
          <Link className="brand" to={ROUTES.home}>
            ⚽ 매치데이
          </Link>
          <span className="current-page-title">{currentPageTitle}</span>
        </div>
      </header>
      <main className="main-content">
        <Outlet />
      </main>
      <nav className="bottom-nav" aria-label="주요 메뉴">
        <div className="bottom-nav-inner">
          {navigationItems.map(({ to, label, icon, end }) => (
            <NavLink
              key={to}
              className={({ isActive }) =>
                `tab-link${isActive ? ' tab-link--active' : ''}`
              }
              end={end}
              to={to}
            >
              <span className="tab-icon" aria-hidden="true">
                {icon}
              </span>
              <span>{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}

export default Layout
