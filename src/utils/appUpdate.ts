/**
 * 홈 화면에 설치한 앱은 닫지 않고 다시 켜면 예전 화면을 그대로 보여 줘요.
 * 앱으로 돌아올 때마다 새 버전이 나왔는지 보고, 나왔으면 조용히 새로 불러와요.
 * 기록을 쓰거나 고치는 중에는 내용이 날아가지 않게 건너뛰어요.
 */
const BUSY_PATHS = [/^\/records\/new/, /^\/records\/[^/]+\/edit/, /^\/matches\/manual/]
const CHECK_GAP_MS = 60_000

function currentBundle(): string | null {
  const script = document.querySelector<HTMLScriptElement>(
    'script[type="module"][src*="/assets/"]',
  )
  return script ? new URL(script.src).pathname : null
}

let lastCheck = 0

async function checkForUpdate() {
  if (document.visibilityState !== 'visible') return
  if (Date.now() - lastCheck < CHECK_GAP_MS) return
  lastCheck = Date.now()
  const mine = currentBundle()
  if (!mine) return
  try {
    const response = await fetch('/', { cache: 'no-store' })
    if (!response.ok) return
    const html = await response.text()
    const latest = html.match(/src="(\/assets\/[^"]+\.js)"/)?.[1]
    if (!latest || latest === mine) return
    if (BUSY_PATHS.some((path) => path.test(location.pathname))) return
    location.reload()
  } catch {
    // 인터넷이 없으면 다음에 다시 봐요.
  }
}

/**
 * 마이페이지 버튼용: 서비스 워커 저장본까지 비우고 새로 불러와요.
 * 새 버전이 없으면 false를 돌려줘요.
 */
export async function forceAppUpdate(): Promise<boolean> {
  const mine = currentBundle()
  let latest: string | undefined
  try {
    const response = await fetch('/', { cache: 'no-store' })
    latest = (await response.text()).match(/src="(\/assets\/[^"]+\.js)"/)?.[1]
  } catch {
    // 인터넷이 없으면 아래에서 그냥 새로 불러와요.
  }
  if (latest && mine && latest === mine) return false
  try {
    const registration = await navigator.serviceWorker?.getRegistration()
    await registration?.update()
    const keys = await caches.keys()
    await Promise.all(keys.map((key) => caches.delete(key)))
  } catch {
    // 저장본을 못 지워도 새로 불러오기는 해요.
  }
  location.reload()
  return true
}

export function watchForAppUpdates() {
  document.addEventListener('visibilitychange', () => void checkForUpdate())
  window.addEventListener('pageshow', () => void checkForUpdate())
}
