const CACHE_NAME = "ff-sensitivity-pro-v6";
const ASSETS = [
  "./",
  "./index.html",
  "./presets.json",
  "./manifest.json",
  "./icon.svg",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(ASSETS.map((url) => new Request(url, { cache: "reload" })))
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin !== self.location.origin) return;

  const isPresets = reqUrl.pathname.endsWith("/presets.json");
  const isHtml =
    event.request.mode === "navigate" ||
    reqUrl.pathname.endsWith("/") ||
    reqUrl.pathname.endsWith("/index.html");

  // Network-First for live patch config and HTML so every update reaches all users automatically
  if (isPresets || isHtml) {
    event.respondWith(
      fetch(event.request, { cache: isPresets ? "no-store" : "no-cache" })
        .then((response) => {
          if (response && response.status === 200 && response.type === "basic") {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(isPresets ? "./presets.json" : event.request, copy);
            });
          }
          return response;
        })
        .catch(() => {
          if (isPresets) return caches.match("./presets.json");
          return caches.match(event.request).then((c) => c || caches.match("./index.html"));
        })
    );
    return;
  }

  // Cache-First for icons, SVG, and manifest
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          if (response && response.status === 200 && response.type === "basic") {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        });
    })
  );
});
