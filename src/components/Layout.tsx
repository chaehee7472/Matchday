import { useEffect } from 'react'
import {
  Link,
  matchPath,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import navItems from '../constants/navItems'
import { ROUTES, SCREEN_LIST, SCREENS } from '../constants/screens'

const logoRoutes = [
  ROUTES.home,
  ROUTES.records,
  ROUTES.matches,
  ROUTES.venues,
  ROUTES.my,
]

function Layout() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const currentScreen = SCREEN_LIST.find(({ path }) =>
    path !== SCREENS.notFound.path && matchPath(path, pathname),
  )
  const currentScreenInfo =
    import.meta.env.DEV &&
    (pathname === '/dev/ui' || pathname === '/dev/api')
      ? {
          title:
            pathname === '/dev/api'
              ? '경기 데이터 확인'
              : '공통 UI 상태 미리보기',
          headerTitle:
            pathname === '/dev/api'
              ? '경기 데이터 확인'
              : '공통 UI 상태 미리보기',
        }
      : (currentScreen ?? SCREENS.notFound)
  const showBrand = logoRoutes.some((path) =>
    matchPath({ path, end: true }, pathname),
  )

  useEffect(() => {
    document.title = `${currentScreenInfo.title} | 매치데이`
  }, [currentScreenInfo.title])

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="site-header-inner">
          <div className="site-header-start">
            {showBrand ? (
              <Link className="brand" to={ROUTES.home}>
                ⚽ 매치데이
              </Link>
            ) : (
              <button
                aria-label="뒤로가기"
                className="back-button"
                onClick={() => navigate(-1)}
                type="button"
              >
                ←
              </button>
            )}
          </div>
          <span className="current-page-title">
            {currentScreenInfo.headerTitle}
          </span>
          <div className="site-header-end" aria-hidden="true" />
        </div>
      </header>
      <main className="main-content">
        <Outlet />
      </main>
      <nav className="bottom-nav" aria-label="주요 메뉴">
        <div className="bottom-nav-inner">
          {navItems.map(({ to, label, Icon, isCenter }) => (
            <NavLink
              key={to}
              className={({ isActive }) => {
                const active =
                  isActive || (isCenter && pathname === ROUTES.newRecord)
                const tabClass = isCenter ? 'center-tab' : 'tab-link'

                return `${tabClass}${active ? ` ${tabClass}--active` : ''}`
              }}
              end={!isCenter}
              to={to}
            >
              {isCenter ? (
                <>
                  <span className="center-tab-button" aria-hidden="true">
                    <span className="center-tab-icon">
                      <Icon />
                    </span>
                  </span>
                  <span className="center-tab-label">{label}</span>
                </>
              ) : (
                <>
                  <span className="tab-icon">
                    <Icon />
                  </span>
                  <span className="tab-label">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}

export default Layout
