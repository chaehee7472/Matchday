import { BrowserRouter, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import {
  HomePage,
  MatchSelectionPage,
  ManualMatchPage,
  NewRecordPage,
  RecordDetailPage,
  RecordsPage,
  SettingsPage,
  TeamSettingsPage,
  VenueListPage,
  NotFoundPage,
  MyPage,
} from './pages'
import { ROUTES } from './constants/routes'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path={ROUTES.home} element={<HomePage />} />
          <Route path={ROUTES.matches} element={<MatchSelectionPage />} />
          <Route path={ROUTES.manualMatch} element={<ManualMatchPage />} />
          <Route path={ROUTES.newRecord} element={<NewRecordPage />} />
          <Route path={ROUTES.recordEdit} element={<NewRecordPage />} />
          <Route path={ROUTES.recordDetail} element={<RecordDetailPage />} />
          <Route path={ROUTES.venues} element={<VenueListPage />} />
          <Route path={ROUTES.records} element={<RecordsPage />} />
          <Route path={ROUTES.teamSettings} element={<TeamSettingsPage />} />
          <Route path={ROUTES.settings} element={<SettingsPage />} />
          <Route path={ROUTES.my} element={<MyPage />} />
          <Route path={ROUTES.notFound} element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
