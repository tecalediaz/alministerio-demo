self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  // Next.js Server Actions (POST + header Next-Action) no deben pasar por el SW:
  // interceptar el body rompe el action id y en producción da 404.
  if (req.method !== "GET") return;
  if (req.headers.has("Next-Action") || req.headers.has("next-action")) return;
  event.respondWith(fetch(req));
});
