export const dynamic = "force-static";
// Service Worker للكاشير فقط: بيخزّن ملفات التطبيق وصفحة الكاشير عشان تفتح حتى لو النت قطع (مش بيخزّن بيانات Supabase)
const SW = `
const C = "pos-v2";
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.add("/pos")).catch(() => {})); });
self.addEventListener("activate", e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== C) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener("fetch", e => {
  const r = e.request; if (r.method !== "GET") return; const u = new URL(r.url); if (u.origin !== location.origin) return;
  if (u.pathname.startsWith("/_next/static") || u.pathname === "/icon.svg") { e.respondWith(caches.open(C).then(async c => (await c.match(r)) || fetch(r).then(x => { if (x.ok) c.put(r, x.clone()); return x; }))); return; }
  if (r.mode === "navigate" && u.pathname.startsWith("/pos")) e.respondWith(fetch(r).then(x => { if (x.ok) caches.open(C).then(c => c.put("/pos", x.clone())); return x; }).catch(async () => (await caches.match("/pos")) || Response.error()));
});`;
export function GET() { return new Response(SW, { headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "no-cache", "Service-Worker-Allowed": "/pos" } }); }
