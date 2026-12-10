import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { isStandalone } from './utils/pwa'
import { requestPersistenceQuietly } from './utils/safekeeping'
import { initTheme } from './utils/theme'
import './theme-dark.css'

initTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.error('Service worker registration failed.', error)
    })
  })
}

// 기록이 있으면(또는 설치한 앱이면) 브라우저에 "지우지 마세요"를 조용히 요청해요.
// 파이어폭스는 이 요청에 팝업을 띄우므로 설정 화면 버튼으로만 요청해요.
if (!/firefox/i.test(navigator.userAgent)) {
  window.addEventListener('load', () => {
    try {
      const raw = localStorage.getItem('matchday:data')
      const hasRecords = Boolean(raw && raw.includes('"id"'))
      if (hasRecords || isStandalone()) void requestPersistenceQuietly()
    } catch {
      // 무시
    }
  })
}
