/* Çevrimdışı çalışma. Yalnızca bu uygulamanın önbelleğine dokunur. */
const ON = "istasyon-defteri-", V = ON + "v1";
const KABUK = ["./", "index.html", "uygulama.js", "konum.js", "leaflet.js", "leaflet.css", "manifest.webmanifest", "icon-192.png", "icon-512.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(V).then(c => c.addAll(KABUK)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith(ON) && k !== V).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(V).then(c => c.put(e.request, k))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })
    .then(m => m || (e.request.mode === "navigate" ? caches.match("index.html") : Response.error()))));
});
