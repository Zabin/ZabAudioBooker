/* Offline app shell for ZabAudioBooker.
 *
 * Caches only the page itself and its small local assets — not the model
 * weights or the CDN libraries (kokoro-js, lamejs, pdfjs, fflate). The
 * weights and the speech engine's CDN files (kokoro-js, the ONNX runtime's
 * 21 MB WebAssembly binary, the MP3 encoder) are many megabytes and are kept
 * by the page itself, not here: see makeModelCache and assetBytes in
 * zabaudiobooker.html, which store them in Cache Storage (under the names
 * "transformers-cache", "kokoro-voices" and "zab-assets", never this file's)
 * or in IndexedDB where Cache Storage is unusable. That is deliberate: a
 * service worker only exists for served pages, whereas the page's own saving
 * also works when it is opened as a plain file. This service worker's job is
 * just "the app opens even with no network". Bump CACHE_NAME to ship a new
 * shell version; the old cache is dropped on activate.
 */

const CACHE_PREFIX = "zab-shell-";
const CACHE_NAME = CACHE_PREFIX + "v1";
const SHELL_FILES = ["./zabaudiobooker.html", "./zabaudiobooker.webmanifest", "./icon.svg"];
const SHELL_URLS = new Set(SHELL_FILES.map(f => new URL(f, self.location.href).href));

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(SHELL_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  // Only this worker's own old shells. Cache Storage is shared by the whole
  // origin, and the saved voice model and speech engine are in it too: deleting
  // everything else here would mean downloading them again after every update.
  event.waitUntil(
    caches.keys()
      .then(names => names.filter(n => n.startsWith(CACHE_PREFIX) && n !== CACHE_NAME))
      .then(old => Promise.all(old.map(n => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  // Only the app shell. Everything else — CDN libraries, the model weights,
  // other files on this server — passes straight through untouched.
  const url = new URL(event.request.url);
  url.search = "";
  url.hash = "";
  if (event.request.method !== "GET" || !SHELL_URLS.has(url.href)) return;

  // Stale-while-revalidate: serve the cached shell instantly, and if the
  // network is reachable, quietly refresh the cache for next time.
  const network = fetch(event.request).catch(() => null);
  event.waitUntil(network.then(async res => {
    if (!res || !res.ok) return;
    const copy = res.clone(); // before anything is awaited: the page is about to read the original
    await (await caches.open(CACHE_NAME)).put(url.href, copy);
  }).catch(() => { /* not refreshed this time; the page still got its response */ }));
  event.respondWith((async () => {
    const cached = await (await caches.open(CACHE_NAME)).match(url.href);
    return cached || (await network) || Response.error();
  })());
});
