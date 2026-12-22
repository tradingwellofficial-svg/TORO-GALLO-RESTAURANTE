/* =========================================================
   TORO GALLO · Service Worker
   Estrategia:
   - Navegación y API: red primero (sin caché de respuestas API).
   - Estáticos (css/js/img/fuentes): caché primero con revalidación.
   ========================================================= */

const VERSION = 'tg-cf-v3';
const STATIC_CACHE = `${VERSION}-static`;
const PAGES_CACHE = `${VERSION}-pages`;

const PRECACHE = [
    './',
    
    './assets/css/app.css',
    './assets/js/app.js',
    './assets/img/logo-mark-192.png',
    './assets/img/favicon-32.png',
    './assets/img/icon-192.png',
    './assets/img/icon-512.png',
    './assets/img/local/local-aerea.jpg',
    './assets/img/local/local-fachada.jpg',
    './assets/img/local/local-salon.jpg',
    './manifest.webmanifest'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(STATIC_CACHE)
            .then(cache => cache.addAll(PRECACHE.map(url => new Request(url, { cache: 'reload' }))))
            .catch(() => undefined)
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(keys.filter(key => !key.startsWith(VERSION)).map(key => caches.delete(key))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('message', event => {
    if (event.data === 'skip-waiting') {
        self.skipWaiting();
    }
});

function isStatic(url) {
    return /\.(css|js|svg|png|jpg|jpeg|webp|gif|woff2?|ttf|ico)$/i.test(url.pathname);
}

function isApi(url) {
    return url.pathname.includes('/api/');
}

self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    if (isApi(url)) {
        event.respondWith(fetch(request).catch(() => new Response(
            JSON.stringify({ ok: false, error: 'Sin conexión. Revisa tu internet e intenta de nuevo.' }),
            { status: 503, headers: { 'Content-Type': 'application/json' } }
        )));
        return;
    }

    if (url.pathname.startsWith('/admin') || url.pathname.startsWith('/transporte')) return;

    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request)
                .then(response => {
                    const copy = response.clone();
                    caches.open(PAGES_CACHE).then(cache => cache.put(request, copy)).catch(() => undefined);
                    return response;
                })
                .catch(() => caches.match(request).then(cached => cached || caches.match('./')))
        );
        return;
    }

    if (isStatic(url)) {
        event.respondWith(
            caches.match(request).then(cached => {
                if (cached) {
                    fetch(request).then(response => {
                        if (response && response.ok) {
                            caches.open(STATIC_CACHE).then(cache => cache.put(request, response)).catch(() => undefined);
                        }
                    }).catch(() => undefined);
                    return cached;
                }
                return fetch(request).then(response => {
                    if (response && response.ok) {
                        const copy = response.clone();
                        caches.open(STATIC_CACHE).then(cache => cache.put(request, copy)).catch(() => undefined);
                    }
                    return response;
                });
            })
        );
        return;
    }

    event.respondWith(
        fetch(request).catch(() => caches.match(request))
    );
});
