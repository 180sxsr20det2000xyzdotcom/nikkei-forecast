// Offline support: always try the network first so the latest forecast shows; fall back to the saved copy when offline.
// This origin also hosts other apps (e.g. the quiz app), so only this app's own caches are ever deleted.
const PREFIX = "forecast-";
const CACHE = PREFIX + "v4";
const FILES = ["./", "index.html", "data.json", "record.json", "manifest.json", "icon-192.png", "icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

// A saved copy is marked with X-From-Cache: 1 so the page can say it is showing saved data.
async function fromCache(key) {
  const hit = await caches.match(key);
  if (!hit) return Response.error();
  const h = new Headers(hit.headers);
  h.set("X-From-Cache", "1");
  return new Response(await hit.blob(), { status: hit.status, statusText: hit.statusText, headers: h });
}

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  const scope = new URL(self.registration.scope).pathname;
  if (!url.pathname.startsWith(scope)) return;
  const key = url.origin + url.pathname;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(key, copy));
        }
        return res;
      })
      .catch(() => fromCache(key))
  );
});