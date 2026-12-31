import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ChickBallIcon } from './icons/ChickBallIcon'
import {
  Link,
  matchPath,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import { APP_MOTTO } from '../constants/app'
import navItems from '../constants/navItems'
import { ROUTES, SCREEN_LIST, SCREENS } from '../constants/screens'
import { getRecordById } from '../utils/records'

const logoRoutes = [
  ROUTES.home,
  ROUTES.records,
  ROUTES.news,
  ROUTES.matches,
  ROUTES.venues,
  ROUTES.my,
]

function Layout() {
  const location = useLocation()
  const { pathname } = location
  const navigate = useNavigate()
  const [recordMenu, setRecordMenu] = useState({
    pathname: '',
    open: false,
  })
  const recordMenuOpen =
    recordMenu.pathname === pathname && recordMenu.open
  const [routeToast, setRouteToast] = useState<string | null>(null)
  const navRef = useRef<HTMLDivElement>(null)
  const pillRef = useRef<HTMLSpanElement>(null)
  const recordId = matchPath(
    { path: ROUTES.recordDetail, end: true },
    pathname,
  )?.params.id
  const showRecordMenu = Boolean(recordId && getRecordById(recordId))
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
  const hideBottomNav =
    pathname === ROUTES.newRecord ||
    pathname === ROUTES.manualMatch ||
    Boolean(matchPath({ path: ROUTES.recordEdit, end: true }, pathname))

  // 선택된 탭 뒤 둥근 알약을 그 탭 자리로 옮겨요. 처음 그릴 때만 애니메이션 없이 바로 놓아요.
  useLayoutEffect(() => {
    const nav = navRef.current
    const pill = pillRef.current
    if (!nav || !pill) return
    let first = !pill.dataset.placed

    function place() {
      if (!nav || !pill) return
      const active = nav.querySelector<HTMLElement>('.tab-link--active')
      if (first) pill.classList.add('bottom-nav-pill--no-anim')
      if (active) {
        // 탭 칸 폭이 달라도 알약 크기는 비슷하게 맞춰요.
        const width = Math.min(active.offsetWidth, 68)
        const left = active.offsetLeft + (active.offsetWidth - width) / 2
        pill.style.width = `${width}px`
        pill.style.transform = `translateX(${left}px)`
        pill.style.opacity = '1'
        pill.dataset.placed = '1'
      } else {
        pill.style.opacity = '0'
      }
      if (first) {
        void pill.offsetWidth
        pill.classList.remove('bottom-nav-pill--no-anim')
        first = !active
      }
    }

    place()
    function handleResize() {
      first = true
      place()
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [pathname, hideBottomNav])

  useEffect(() => {
    document.title = `${currentScreenInfo.title} | 매치데이`
  }, [currentScreenInfo.title])

  useEffect(() => {
    function handleToast(event: Event) {
      const message = (event as CustomEvent<unknown>).detail
      if (message === '기록을 삭제했어요') setRouteToast(message)
    }
    window.addEventListener('matchday:toast', handleToast)
    return () => window.removeEventListener('matchday:toast', handleToast)
  }, [])

  useEffect(() => {
    if (!routeToast) return
    const timer = window.setTimeout(() => setRouteToast(null), 2500)
    return () => window.clearTimeout(timer)
  }, [routeToast])

  return (
    <div className="app-shell">
      <header className="site-header">
        <p className="site-motto">{APP_MOTTO}</p>
        <div className="site-header-inner">
          <div className="site-header-start">
            {showBrand ? (
              <Link className="brand" to={ROUTES.home}>
                <ChickBallIcon className="brand-icon" size={22} />
                매치데이
              </Link>
            ) : (
              <button
                aria-label="뒤로가기"
                className="back-button"
                onClick={() => {
                  const backEvent = new Event('matchday:back-navigation', {
                    cancelable: true,
                  })
                  if (window.dispatchEvent(backEvent)) navigate(-1)
                }}
                type="button"
              >
                ←
              </button>
            )}
          </div>
          <span className="current-page-title">
            {currentScreenInfo.headerTitle}
          </span>
          <div className="site-header-end">
            {recordId && showRecordMenu && (
              <div className="record-header-menu">
                <button
                  aria-expanded={recordMenuOpen}
                  aria-haspopup="menu"
                  aria-label="기록 메뉴"
                  className="record-header-menu-trigger"
                  onClick={() =>
                    setRecordMenu({
                      pathname,
                      open: !recordMenuOpen,
                    })
                  }
                  type="button"
                >
                  ⋯
                </button>
                {recordMenuOpen && (
                  <div className="record-header-menu-list" role="menu">
                    <Link
                      onClick={() =>
                        setRecordMenu({ pathname, open: false })
                      }
                      replace
                      role="menuitem"
                      to={ROUTES.recordEdit.replace(':id', recordId)}
                    >
                      수정하기
                    </Link>
                    <button
                      className="record-header-menu-delete"
                      onClick={() => {
                        setRecordMenu({ pathname, open: false })
                        window.dispatchEvent(
                          new Event('matchday:delete-record'),
                        )
                      }}
                      role="menuitem"
                      type="button"
                    >
                      삭제하기
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>
      <main className="main-content page-fade" key={pathname}>
        <Outlet />
      </main>
      {routeToast && (
        <div className="route-toast" role="status">
          <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
            <path d="m5 12 4.5 4.5L19 7" />
          </svg>
          <strong>{routeToast}</strong>
        </div>
      )}
      {!hideBottomNav && (
        <nav className="bottom-nav" aria-label="주요 메뉴">
          <div className="bottom-nav-inner" ref={navRef}>
            <span
              aria-hidden="true"
              className="bottom-nav-pill"
              ref={pillRef}
            />
            {navItems.map(({ to, label, Icon, isCenter }) => (
              <NavLink
                key={to}
                className={({ isActive }) => {
                  const active =
                    isActive || (isCenter && pathname === ROUTES.newRecord)
                  const tabClass = isCenter ? 'center-tab' : 'tab-link'

                  return `${tabClass}${active ? ` ${tabClass}--active` : ''}`
                }}
                aria-label={label}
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
      )}
    </div>
  )
}

export default Layout
