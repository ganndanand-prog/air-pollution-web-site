const CACHE_NAME = 'agaar-ub-v3';
const PRECACHE_URLS = ['/', '/manifest.webmanifest', '/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(PRECACHE_URLS.map((url) => cache.add(url)))
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);

  // Never intercept or cache API requests so AQI data is always fresh
  if (url.pathname.startsWith('/api/')) {
    return;
  }

  // Only handle same-origin requests
  if (url.origin !== self.location.origin) {
    return;
  }

  // Page navigations: network first, fallback to last cached version when offline
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) {
            return cached;
          }
          return caches.match('/');
        })
    );
    return;
  }

  // Same-origin static assets: network first, fallback to cache
  event.respondWith(
    fetch(request)
      .then((response) => {
        const contentType = response.headers.get('content-type') || '';
        const isAssetHtmlFallback =
          url.pathname.startsWith('/assets/') && contentType.includes('text/html');
        if (response && response.ok && response.type === 'basic' && !isAssetHtmlFallback) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request))
  );
});

self.addEventListener('push', (event) => {
  let payload = {
    title: 'УБ-ын агаар',
    body: '',
    url: '/',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        payload = {
          title: typeof parsed.title === 'string' && parsed.title ? parsed.title : payload.title,
          body: typeof parsed.body === 'string' ? parsed.body : '',
          url: typeof parsed.url === 'string' && parsed.url ? parsed.url : '/',
        };
      }
    } catch {
      payload.body = event.data.text();
    }
  }

  let safeUrl = '/';
  try {
    const resolved = new URL(payload.url, self.location.origin);
    if (resolved.protocol === 'https:' || resolved.protocol === 'http:') {
      safeUrl = resolved.href;
    }
  } catch {
    safeUrl = '/';
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/icon-512.png',
      data: { url: safeUrl },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const rawUrl = event.notification?.data?.url || '/';
  let targetUrl = self.location.origin + '/';
  try {
    const resolved = new URL(rawUrl, self.location.origin);
    if (
      resolved.origin === self.location.origin &&
      (resolved.protocol === 'https:' || resolved.protocol === 'http:')
    ) {
      targetUrl = resolved.href;
    }
  } catch {
    targetUrl = self.location.origin + '/';
  }

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if (client.url === targetUrl && 'focus' in client) {
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});

