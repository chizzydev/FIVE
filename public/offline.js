const cacheName = "five-practice-v1";
self.addEventListener("install", (e) => e.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("message", (e) => {
  if (e.data === "save")
    e.waitUntil(
      (async () => {
        const c = await caches.open(cacheName);
        await c.addAll(["/", "/mine", "/verify", "/new", "/compare", "/privacy"]);
      })(),
    );
});
self.addEventListener("fetch", (e) => {
  const req = e.request,
    u = new URL(req.url);
  if (
    req.method !== "GET" ||
    u.origin !== location.origin ||
    u.search ||
    u.pathname.startsWith("/api/") ||
    (!["/", "/mine", "/verify", "/new", "/compare", "/privacy"].includes(u.pathname) &&
      !/^\/(?:r\/practice\/0x[\da-f]{64}(?:\/result)?$|_next\/static\/|tfhe\/|vault\.js$)/.test(u.pathname))
  )
    return;
  e.respondWith(
    (async () => {
      const c = await caches.open(cacheName);
      try {
        const r = await fetch(req);
        if (r.ok) await c.put(req, r.clone());
        return r;
      } catch {
        return (await c.match(req)) || Response.error();
      }
    })(),
  );
});
