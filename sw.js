const CACHE_NAME = 'runtracker-pwa-v3';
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

// Ưu tiên tải bản mới nhất từ mạng (Network-First)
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

// Nhận lệnh cập nhật thanh thông báo và cảnh báo rung từ client.html
self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || !data.type) return;

  if (data.type === 'UPDATE_BG_NOTIFICATION') {
    self.registration.showNotification(data.title || 'Đang dẫn đường chạy ngầm', {
      body: data.body || 'Đang theo dõi vị trí...',
      tag: 'active-run-notification',
      icon: './icon.svg',
      badge: './icon.svg',
      silent: true,
      renotify: false,
      ongoing: true
    });
  } else if (data.type === 'OFF_ROUTE_VIBRATE') {
    self.registration.showNotification(data.title || '⚠️ CẢNH BÁO LỆCH ĐƯỜNG!', {
      body: data.body || 'Bạn đang đi lệch khỏi lộ trình! Quay lại đường chạy.',
      tag: 'off-route-alert',
      icon: './icon.svg',
      badge: './icon.svg',
      renotify: true,
      silent: false,
      requireInteraction: true,
      vibrate: [500, 150, 500, 150, 800]
    });
  } else if (data.type === 'CLEAR_OFF_ROUTE_ALERT') {
    self.registration.getNotifications({ tag: 'off-route-alert' }).then((list) => {
      list.forEach((n) => n.close());
    });
  } else if (data.type === 'CLEAR_BG_NOTIFICATIONS') {
    self.registration.getNotifications().then((list) => {
      list.forEach((n) => n.close());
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
