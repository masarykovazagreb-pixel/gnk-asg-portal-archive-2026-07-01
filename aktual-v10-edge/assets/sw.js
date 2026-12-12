// Isolated Aktual Media service worker. Never touches other apps' caches.
const PREFIX = "gnk-aktual-";
const CACHE = PREFIX + "v10-integration-2";
const ROOT = "/aktual/";
self.addEventListener("install", e => e.waitUntil(self.skipWaiting()));
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== self.location.origin || !u.pathname.startsWith(ROOT)) return;
  if (u.pathname.startsWith(ROOT + "api/") || u.pathname.startsWith(ROOT + "deploy/") && !/\.png$/.test(u.pathname)) return;
  if (e.request.mode !== "navigate" && !u.pathname.startsWith(ROOT + "_next/static/") && !/\.(png|svg|webp|jpg|woff2)$/.test(u.pathname)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request);
      if ((e.request.mode !== "navigate" || (u.pathname === ROOT && !u.search)) && res.ok && res.type === "basic" && !/private|no-store/i.test(res.headers.get("cache-control") || "")) await cache.put(e.request,res.clone()).catch(() => {});
      return res;
    } catch { return (await cache.match(e.request)) || new Response("Aktual Media — trenutačno bez veze", {status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}}); }
  })());
});
