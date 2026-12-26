const CACHE_NAME = 'hushdoc-shell-v13'
const SCOPE_PATH = new URL('./', self.registration.scope).pathname
const CORE_ASSETS = [
  SCOPE_PATH,
  `${SCOPE_PATH}index.html`,
  `${SCOPE_PATH}favicon.svg`,
  `${SCOPE_PATH}apple-touch-icon.png`,
  `${SCOPE_PATH}icon-192.png`,
  `${SCOPE_PATH}icon-512.png`,
  `${SCOPE_PATH}manifest.webmanifest`,
  `${SCOPE_PATH}pdf.worker.min.mjs?v=6.5.438-p2`,
  `${SCOPE_PATH}redact-pdf-no-upload/`,
  `${SCOPE_PATH}compress-pdf-under-500kb/`,
  `${SCOPE_PATH}strip-pdf-metadata/`,
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS).catch(() => undefined))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  // Never intercept cross-origin requests (HushDoc shouldn't make any anyway)
  if (url.origin !== self.location.origin) return

  // Network-first for HTML navigations so fresh deploys arrive quickly, falling back to cache offline
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => undefined)
          }
          return response
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match(`${SCOPE_PATH}index.html`))),
    )
    return
  }

  // Cache-first for hashed JS/CSS/worker/SVG assets
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached
      return fetch(request).then((response) => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone()
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => undefined)
        }
        return response
      })
    }),
  )
})
