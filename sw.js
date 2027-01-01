const CACHE_NAME = 'classmate-ai-v2-shell-v5';

const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/favicon-32.png',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './assets/dragon-poster.jpg',
  './assets/dragon.mp4',
  './assets/chibi.jpg',
  './assets/chibi-avatar.jpg',
  './vendor/tailwind.js',
  './vendor/lucide.min.js',
  './vendor/chart.umd.min.js',
  './vendor/confetti.browser.min.js',
  './vendor/cairo.css',
  './vendor/fonts/cairo-arabic-400-normal.woff2',
  './vendor/fonts/cairo-latin-400-normal.woff2',
  './vendor/fonts/cairo-arabic-600-normal.woff2',
  './vendor/fonts/cairo-latin-600-normal.woff2',
  './vendor/fonts/cairo-arabic-700-normal.woff2',
  './vendor/fonts/cairo-latin-700-normal.woff2',
  './vendor/fonts/cairo-arabic-800-normal.woff2',
  './vendor/fonts/cairo-latin-800-normal.woff2'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function handleRangeRequest(req) {
  const cached = await caches.match(req.url, { ignoreSearch: true });
  if (!cached) return fetch(req);
  const buf = await cached.arrayBuffer();
  const rangeHeader = req.headers.get('range') || '';
  const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
  if (!match) {
    return new Response(buf, {
      status: 200,
      headers: {
        'Content-Type': cached.headers.get('Content-Type') || 'video/mp4',
        'Accept-Ranges': 'bytes',
        'Content-Length': String(buf.byteLength)
      }
    });
  }
  const start = Number(match[1]);
  const end = match[2] ? Math.min(Number(match[2]), buf.byteLength - 1) : buf.byteLength - 1;
  if (start >= buf.byteLength || start > end) {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${buf.byteLength}` }
    });
  }
  const slice = buf.slice(start, end + 1);
  return new Response(slice, {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': cached.headers.get('Content-Type') || 'video/mp4',
      'Accept-Ranges': 'bytes',
      'Content-Range': `bytes ${start}-${end}/${buf.byteLength}`,
      'Content-Length': String(slice.byteLength)
    }
  });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.headers.has('range')) {
    event.respondWith(handleRangeRequest(req).catch(() => fetch(req)));
    return;
  }

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put('./index.html', clone));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone));
        }
        return res;
      });
    })
  );
});
