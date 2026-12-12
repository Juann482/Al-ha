const CACHE_NAME = 'nimbus-shell-v2';
const STATIC_ASSETS = [
  '/manifest.json',
  '/static/img/logo.png',
  '/static/img/icon-192.png',
  '/static/img/icon-512.png',
  '/static/img/favicon.png'
];

// Instalación: pre-cachear el cascarón visual básico
self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(STATIC_ASSETS).catch(err => {
        console.warn('[PWA SW] Algunos recursos estáticos no pudieron pre-cachearse:', err);
      });
    })
  );
});

// Activación: reclamar clientes inmediatamente y limpiar cachés viejas
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(
        keys.map(key => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch: estrategia Network-First para datos y vistas HTML (siempre frescos)
// y Cache-First / Stale-While-Revalidate para recursos estáticos
self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);

  // Ignorar métodos no GET
  if (req.method !== 'GET') return;

  // No interceptar multimedia (/imagenes/), miniaturas, videos ni descargas ZIP:
  // evita clonar cientos de MB en CacheStorage y ahorra mucha CPU/RAM.
  if (
    url.pathname.startsWith('/imagenes/') ||
    url.pathname.startsWith('/api/thumb/') ||
    url.pathname.endsWith('.mp4') ||
    url.pathname.endsWith('.webm') ||
    url.pathname.endsWith('.zip') ||
    url.pathname.includes('/descargar')
  ) {
    return;
  }

  // Rutas de API, HTML, CSS y JS: Network-First (siempre toma las versiones nuevas optimizadas)
  if (
    url.pathname.startsWith('/api') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.js') ||
    req.headers.get('accept')?.includes('text/html')
  ) {
    event.respondWith(
      fetch(req).catch(() => caches.match(req))
    );
    return;
  }

  // Recursos estáticos (CSS, JS, iconos): Stale-While-Revalidate
  event.respondWith(
    caches.match(req).then(cached => {
      const fetchPromise = fetch(req).then(networkResponse => {
        if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
          const resClone = networkResponse.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, resClone));
        }
        return networkResponse;
      }).catch(() => cached);

      return cached || fetchPromise;
    })
  );
});

