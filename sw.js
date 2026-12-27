"use strict";

// Bump this on every deploy: gym-v4 -> gym-v5 -> gym-v6 ...
const CACHE_VERSION = "gym-v10";
// Other projects on username.github.io share this origin, so keep the prefix.
const PREFIX = "winter-arc-";
const CACHE = CACHE_VERSION;
const OLD_PREFIXES = ["gym-", PREFIX];   // PREFIX = caches of the earlier app
const TIMEOUT_MS = 3000;

const CORE = ["./", "./index.html", "./styles.css", "./app.js", "./manifest.json"];
const ICONS = ["./icon-192.png", "./icon-512.png", "./apple-touch-icon.png"];

const STATIC = ["./Gemini_Generated_Image_1cef75083175148d.jpeg"];   // required offline, served cache-first
const absolute = path => new URL(path, self.location).href;
const CODE_URLS = CORE.map(absolute);
const ICON_URLS = ICONS.map(absolute);
const fresh = path => new Request(path, { cache: "reload" });   // skip the HTTP cache

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(CORE.concat(STATIC).map(fresh));
    // a missing icon must not block offline support
    await Promise.all(ICONS.map(path => cache.add(fresh(path)).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE && OLD_PREFIXES.some(p => k.startsWith(p))).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

/* Network first, cache when offline, slow or the server returns an error. */
async function networkFirst(url, cacheKey) {
  const cache = await caches.open(CACHE);
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    // "no-cache" revalidates, so GitHub Pages' 10 minute HTTP cache cannot serve stale files
    const response = await fetch(url, { cache: "no-cache", signal: abort.signal });
    if (response.ok) {
      if (cacheKey) await cache.put(cacheKey, response.clone()).catch(() => {});
      return response;
    }
    return (cacheKey && await cache.match(cacheKey)) || response;
  } catch (error) {
    const cached = cacheKey && await cache.match(cacheKey);
    if (cached) return cached;
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request, { ignoreSearch: true });
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && ICON_URLS.includes(request.url)) await cache.put(request, response.clone()).catch(() => {});
  return response;
}

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || !request.url.startsWith(absolute("./"))) return;
  const bare = url.origin + url.pathname;

  if (request.mode === "navigate") {
    const isApp = bare === absolute("./") || bare === absolute("./index.html");
    // other pages in the folder go straight to the network
    if (isApp) event.respondWith(networkFirst(request.url, absolute("./index.html")));
  } else if (CODE_URLS.includes(bare)) {
    // code is network first too, so new HTML is never paired with an old app.js
    event.respondWith(networkFirst(request.url, bare));
  } else {
    event.respondWith(cacheFirst(request));
  }
});
