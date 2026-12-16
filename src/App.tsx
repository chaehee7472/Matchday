import { useEffect, useRef, useState } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { ErrorBoundary } from './components/common'
import {
  HomePage,
  MatchSelectionPage,
  ManualMatchPage,
  NewRecordPage,
  RecordEditPage,
  RecordDetailPage,
  RecordsPage,
  SettingsPage,
  TeamSettingsPage,
  VenueListPage,
  NotFoundPage,
  MyPage,
  AwardsPage,
  StatsPage,
  BadgesPage,
  RecapPage,
  AccountPage,
  NewsPage,
  NewsReaderPage,
  LineupPage,
} from './pages'
import { ROUTES } from './constants/routes'
import DevUiPage from './pages/DevUiPage'
import DevApiPage from './pages/DevApiPage'
import { cleanupOrphanPhotos } from './utils/photoStore'
import { getRecords } from './utils/records'
import { getRecordFormDraftPhotoIds } from './utils/recordFormDraft'
import { isStorageAvailable } from './utils/storage'
import SplashScreen from './components/intro/SplashScreen'
import { startAccountOnLaunch } from './utils/account'
import { getLaunchSplash, SHOW_SPLASH_EVENT, type SplashVariant } from './utils/intro'

function App() {
  const photoCleanupStarted = useRef(false)
  // 앱을 열 때마다 시작 화면을 한 번 보여 줘요.
  const [splash, setSplash] = useState<SplashVariant>(getLaunchSplash)
  const [splashKey, setSplashKey] = useState(0)

  useEffect(() => {
    const onShow = (event: Event) => {
      const variant = (event as CustomEvent<SplashVariant>).detail
      if (variant === 'kickoff' || variant === 'goal') {
        setSplash(variant)
        setSplashKey((key) => key + 1)
      }
    }
    window.addEventListener(SHOW_SPLASH_EVENT, onShow)
    return () => window.removeEventListener(SHOW_SPLASH_EVENT, onShow)
  }, [])

  useEffect(() => {
    // 로그인했던 기기면 계정과 기록을 맞춰요. 로그인하지 않았으면 아무것도 하지 않아요.
    startAccountOnLaunch()
  }, [])

  useEffect(() => {
    if (photoCleanupStarted.current) return
    photoCleanupStarted.current = true
    if (!isStorageAvailable()) {
      console.error('Skipping orphan photo cleanup because localStorage is unavailable.')
      return
    }

    const referencedPhotoIds = [
      ...getRecords().flatMap((record) => record.photoIds),
      ...getRecordFormDraftPhotoIds(),
    ]
    void cleanupOrphanPhotos(referencedPhotoIds).catch((error: unknown) => {
      console.error('Failed to clean up orphan Matchday photos.', error)
    })
  }, [])

  return (
    <BrowserRouter>
      {splash !== 'off' && (
        <SplashScreen key={splashKey} onDone={() => setSplash('off')} variant={splash} />
      )}
      <ErrorBoundary>
        <Routes>
          <Route element={<Layout />}>
            <Route path={ROUTES.home} element={<HomePage />} />
            <Route path={ROUTES.matches} element={<MatchSelectionPage />} />
            <Route path={ROUTES.manualMatch} element={<ManualMatchPage />} />
            <Route path={ROUTES.newRecord} element={<NewRecordPage />} />
            <Route path={ROUTES.recordEdit} element={<RecordEditPage />} />
            <Route path={ROUTES.recordDetail} element={<RecordDetailPage />} />
            <Route path={ROUTES.venues} element={<VenueListPage />} />
            <Route path={ROUTES.records} element={<RecordsPage />} />
            <Route path={ROUTES.teamSettings} element={<TeamSettingsPage />} />
            <Route path={ROUTES.settings} element={<SettingsPage />} />
            <Route path={ROUTES.my} element={<MyPage />} />
            <Route path={ROUTES.awards} element={<AwardsPage />} />
            <Route path={ROUTES.stats} element={<StatsPage />} />
            <Route path={ROUTES.badges} element={<BadgesPage />} />
            <Route path={ROUTES.recap} element={<RecapPage />} />
            <Route path={ROUTES.account} element={<AccountPage />} />
            <Route path={ROUTES.news} element={<NewsPage />} />
            <Route path={ROUTES.newsReader} element={<NewsReaderPage />} />
            <Route path={ROUTES.lineup} element={<LineupPage />} />
            {import.meta.env.DEV && (
              <Route path="/dev/ui" element={<DevUiPage />} />
            )}
            {import.meta.env.DEV && (
              <Route path="/dev/api" element={<DevApiPage />} />
            )}
            <Route path={ROUTES.notFound} element={<NotFoundPage />} />
          </Route>
        </Routes>
      </ErrorBoundary>
    </BrowserRouter>
  )
}

export default App
