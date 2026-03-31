/**
 * Puck Vision — Service Worker
 * Caches the app shell for offline use.
 * Network-first for YouTube API requests; cache-first for local assets.
 */

'use strict';

const CACHE_NAME = 'puck-vision-v2';

// App shell: all local static assets
const APP_SHELL = [
  './',
  './index.html',
  './app.js',
  './styles.css',
  './manifest.json',
  './icons/icon.svg',
];

/* ── INSTALL ── pre-cache app shell ── */
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(APP_SHELL);
    }).then(() => {
      // Activate immediately without waiting for existing clients
      return self.skipWaiting();
    })
  );
});

/* ── ACTIVATE ── clean up old caches ── */
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      );
    }).then(() => {
      // Take control of all open clients immediately
      return self.clients.claim();
    })
  );
});

/* ── FETCH ── serve from cache, fall back to network ── */
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  // Always go to network for:
  //  - YouTube IFrame API
  //  - YouTube video streams
  //  - Non-GET requests
  const isExternal = url.hostname.includes('youtube') ||
                     url.hostname.includes('ytimg') ||
                     url.hostname.includes('googlevideo') ||
                     url.hostname.includes('googleapis');

  if (event.request.method !== 'GET' || isExternal) {
    event.respondWith(fetch(event.request));
    return;
  }

  // Cache-first strategy for local app shell
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;

      // Not in cache — fetch from network and store
      return fetch(event.request).then(response => {
        // Only cache valid responses for same-origin assets
        if (
          response.ok &&
          url.origin === self.location.origin
        ) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return response;
      }).catch(() => {
        // Offline fallback: serve index.html for navigation requests
        if (event.request.mode === 'navigate') {
          return caches.match('./index.html');
        }
        // For other assets return a minimal offline response
        return new Response('Offline', {
          status: 503,
          statusText: 'Service Unavailable',
          headers: { 'Content-Type': 'text/plain' },
        });
      });
    })
  );
});
