const CACHE_NAME = 'runtracker-pwa-v2';
const APP_SHELL = [
  './client.html',
  './manifest.json',
  './icon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      for (const url of APP_SHELL) {
        const response = await fetch(url, { cache: 'no-cache' });
        if (response.ok) {
          await cache.put(url, response);
        }
      }
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Luôn ưu tiên tải file mới nhất từ mạng (Network-First, bỏ qua HTTP cache cũ)
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request, { cache: 'no-cache' })
      .then((response) => {
        const clone = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});

// Nhận tín hiệu cảnh báo rung từ client.html khi chạy ngầm
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'OFF_ROUTE_VIBRATE') {
    self.registration.showNotification('⚠️ Cảnh báo lệch đường!', {
      body: event.data.body || 'Bạn đang đi lệch khỏi tuyến lộ trình. Quay lại để xem chi tiết.',
      tag: 'off-route-alert',
      renotify: true,
      vibrate: [400, 150, 400, 150, 600]
    });
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes('client.html') && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow('./client.html');
      }
    })
  );
});
