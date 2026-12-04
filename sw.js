/* ============================================================================
 * TheGuru-ExamO v6.2.5 — Final Unified Offline-First Service Worker (sw.js)
 * ============================================================================
 * Pre-caches ALL 5 PHASES (Core + Student/Roster + 3D Media + Typing + PDF Tool)
 * AND caches pdf.js CDN bundle on 1st load so PDF compression works 100% offline!
 */

const SW_VERSION = '6.2.5';
const SHELL_CACHE = 'guru-examo-shell-v' + SW_VERSION;
const MEDIA_CACHE = 'guru-examo-media-v' + SW_VERSION;
const MAX_MEDIA_ENTRIES = 60;
const NAV_TIMEOUT_MS = 4500;

const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './fonts/madrigalle-fonts.css',
  './fonts/MadrigalleFatExpert.woff2',
  './fonts/MadrigalleExpert.woff2',
  './fonts/MadrigalleNocturne.woff2',
  './fonts/MadrigalleMinuet.woff2',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './core/guru-v62-core.css',
  './core/guru-v62-core.js',
  './modules/guru-v62-phase2.css',
  './modules/guru-v62-phase2.js',
  './modules/guru-v62-phase3.css',
  './modules/guru-v62-phase3.js',
  './modules/guru-v62-typing.css',
  './modules/guru-v62-typing.js',
  './modules/guru-v62-pdfcomp.css',
  './modules/guru-v62-pdfcomp.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) =>
      Promise.allSettled(
        PRECACHE_URLS.map((url) =>
          cache.add(new Request(url, { cache: 'reload' })).catch(() => null)
        )
      )
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('guru-examo-') && k !== SHELL_CACHE && k !== MEDIA_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (!event.data) return;
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  } else if (event.data.type === 'CLEAR_MEDIA_CACHE') {
    caches.delete(MEDIA_CACHE);
  }
});

async function trimCache(cacheName, maxItems) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length > maxItems) {
      const toDelete = keys.slice(0, keys.length - maxItems);
      await Promise.all(toDelete.map((req) => cache.delete(req)));
    }
  } catch (_) {}
}

function fetchWithTimeout(req, ms) {
  return new Promise((resolve, reject) => {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = setTimeout(() => {
      if (ctrl) { try { ctrl.abort(); } catch (_) {} }
      reject(new Error('SW_NAV_TIMEOUT'));
    }, ms);
    fetch(req, ctrl ? { signal: ctrl.signal } : undefined)
      .then((res) => { clearTimeout(timer); resolve(res); })
      .catch((err) => { clearTimeout(timer); reject(err); });
  });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch (_) { return; }

  if (
    (url.protocol !== 'http:' && url.protocol !== 'https:') ||
    url.hostname.includes('script.google.com') ||
    url.hostname.includes('script.googleusercontent.com') ||
    url.hostname.includes('googleapis.com')
  ) {
    return;
  }

  if (req.mode === 'navigate' || url.pathname.endsWith('/index.html') || url.pathname.endsWith('/')) {
    event.respondWith(
      fetchWithTimeout(req, NAV_TIMEOUT_MS)
        .then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put('./index.html', clone)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match('./index.html').then((cached) => cached || caches.match('./')))
    );
    return;
  }

  if (
    (url.origin === self.location.origin &&
      (url.pathname.includes('/fonts/') ||
        url.pathname.includes('/icons/') ||
        url.pathname.includes('/core/') ||
        url.pathname.includes('/modules/') ||
        url.pathname.endsWith('.webmanifest'))) ||
    (url.hostname === 'cdn.jsdelivr.net' && url.pathname.includes('pdfjs-dist'))
  ) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && (res.ok || res.type === 'opaque')) {
            const clone = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put(req, clone)).catch(() => {});
          }
          return res;
        });
      })
    );
    return;
  }

  if (url.hostname === 'lh3.googleusercontent.com') {
    event.respondWith(
      caches.open(MEDIA_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        const netPromise = fetch(req)
          .then((res) => {
            if (res && (res.ok || res.type === 'opaque')) {
              cache.put(req, res.clone()).then(() => trimCache(MEDIA_CACHE, MAX_MEDIA_ENTRIES));
            }
            return res;
          })
          .catch(() => null);
        return cached || netPromise || new Response('', { status: 504 });
      })
    );
  }
});
