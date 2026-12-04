/* ============================================================================
 * TheGuru-ExamO v7.0.0 — Dynamic Open-Ended Offline Service Worker (sw.js)
 * ============================================================================
 *  OPEN-ENDED PWA DESIGN:
 *   - Reads `./modules/registry.json` dynamically on install & auto-caches EVERY
 *     module's CSS + JS — so adding future modules NEVER requires editing sw.js!
 *   - 4.5s Network Timeout on navigation -> instant offline shell fallback.
 *   - Caches pdf.js & pdf-lib offline after 1st load + bounded lh3 media cache.
 */

const SW_VERSION = '7.0.0';
const SHELL_CACHE = 'guru-examo-shell-v' + SW_VERSION;
const MEDIA_CACHE = 'guru-examo-media-v' + SW_VERSION;
const MAX_MEDIA_ENTRIES = 60;
const NAV_TIMEOUT_MS = 4500;

const CORE_PRECACHE = [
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
  './core/guru-v70-shell.css',
  './core/guru-v62-core.js',
  './core/guru-os-kernel.js',
  './modules/registry.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(async (cache) => {
      const urls = CORE_PRECACHE.slice();
      try {
        const regRes = await fetch('./modules/registry.json', { cache: 'reload' });
        if (regRes && regRes.ok) {
          const list = await regRes.clone().json();
          await cache.put('./modules/registry.json', regRes);
          if (Array.isArray(list)) {
            list.forEach((m) => {
              if (!m) return;
              const cs = Array.isArray(m.css) ? m.css : (m.css ? [m.css] : []);
              const js = Array.isArray(m.js) ? m.js : (m.js ? [m.js] : []);
              cs.forEach((u) => urls.push(u));
              js.forEach((u) => urls.push(u));
            });
          }
        }
      } catch (_) {}

      const unique = Array.from(new Set(urls));
      await Promise.allSettled(
        unique.map((u) => cache.add(new Request(u, { cache: 'reload' })).catch(() => null))
      );
    })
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

  // Registry JSON -> Network-First (4.5s) with Cache Fallback so new modules show up immediately!
  if (url.origin === self.location.origin && url.pathname.endsWith('/modules/registry.json')) {
    event.respondWith(
      fetchWithTimeout(req, NAV_TIMEOUT_MS)
        .then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put(req, clone)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Navigation HTML -> Network-First (4.5s) with Offline Shell Fallback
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

  // Core, Modules, Fonts, Icons, PDF Libraries -> Stale-While-Revalidate / Cache-First
  if (
    (url.origin === self.location.origin &&
      (url.pathname.includes('/fonts/') ||
        url.pathname.includes('/icons/') ||
        url.pathname.includes('/core/') ||
        url.pathname.includes('/modules/') ||
        url.pathname.endsWith('.webmanifest'))) ||
    (url.hostname === 'cdn.jsdelivr.net' && (url.pathname.includes('pdfjs-dist') || url.pathname.includes('pdf-lib')))
  ) {
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        const net = fetch(req)
          .then((res) => {
            if (res && (res.ok || res.type === 'opaque')) {
              cache.put(req, res.clone()).catch(() => {});
            }
            return res;
          })
          .catch(() => null);
        return cached || net || new Response('', { status: 504 });
      })
    );
    return;
  }

  // Drive lh3 CDN gallery/hero images -> Bounded Stale-While-Revalidate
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
