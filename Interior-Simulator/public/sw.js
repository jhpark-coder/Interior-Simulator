/* global self, caches, fetch, URL, Response */
const CACHE_NAME = "interior-simulator-v1";
const PRECACHE_URLS = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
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

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // HTML 내비게이션은 네트워크 우선(새 배포 즉시 반영), 오프라인이면 캐시된 앱 셸로 복구한다.
  if (request.mode === "navigate") {
    const indexUrl = new URL("index.html", self.registration.scope).href;
    event.respondWith(
      fetch(request)
        .then(async (response) => {
          if (response.ok) {
            const copy = response.clone();
            const cache = await caches.open(CACHE_NAME);
            await cache.put(indexUrl, copy);
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(indexUrl);
          return cached || caches.match(self.registration.scope) || Response.error();
        })
    );
    return;
  }

  // 정적 자산(JS·CSS·HDR·워커)은 캐시 우선 + 백그라운드 갱신으로 오프라인 동작을 보장한다.
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then(async (response) => {
          if (response.ok) {
            const copy = response.clone();
            const cache = await caches.open(CACHE_NAME);
            await cache.put(request, copy);
          }
          return response;
        })
        .catch(() => cached || Response.error());
      event.waitUntil(networkFetch);
      return cached || networkFetch;
    })
  );
});
