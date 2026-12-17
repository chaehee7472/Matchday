// 매치데이 서비스 워커: 한 번 열었던 화면은 인터넷이 없어도 다시 열려요.
const CACHE = 'matchday-v7'
const PRECACHE = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  // 경기 API·외부 이미지는 앱이 따로 캐시하니 건드리지 않아요.
  if (url.origin !== self.location.origin) return
  // 뉴스·번역 서버 함수는 늘 새로 받아요.
  if (url.pathname.startsWith('/api/')) return

  // 화면 이동·첫 화면 HTML: 늘 인터넷에서 새로(브라우저 캐시도 건너뜀), 안 되면 저장해 둔 index.html
  const isPage =
    request.mode === 'navigate' || url.pathname === '/' || url.pathname === '/index.html'
  if (isPage) {
    event.respondWith(
      fetch(request.mode === 'navigate' ? request.url : request, { cache: 'no-store' })
        .then((response) => {
          const copy = response.clone()
          caches.open(CACHE).then((cache) => cache.put('/index.html', copy))
          return response
        })
        .catch(() => caches.match('/index.html')),
    )
    return
  }

  // JS·CSS·아이콘: 저장본 먼저, 없으면 받아서 저장
  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request).then((response) => {
          if (response.ok && (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/'))) {
            const copy = response.clone()
            caches.open(CACHE).then((cache) => cache.put(request, copy))
          }
          return response
        }),
    ),
  )
})

// 앱을 닫아 둬도 오는 경기 알림(라인업 발표, 킥오프 전)
self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data ? event.data.text() : '' }
  }
  const title = data.title || '매치데이'
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || '',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: data.tag || 'matchday',
      data: { url: data.url || '/' },
    }),
  )
})

// 경기 알림을 눌렀을 때 앱 열기(라인업 알림이면 라인업 화면으로)
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL((event.notification.data && event.notification.data.url) || '/', self.location.origin).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const client = clients.find((item) => 'focus' in item)
      if (client) {
        return client.focus().then((focused) => (focused && 'navigate' in focused ? focused.navigate(target) : focused))
      }
      return self.clients.openWindow(target)
    }),
  )
})
