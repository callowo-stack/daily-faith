/* Daily Faith service worker: offline caching + daily notification via
   Periodic Background Sync (and push, if a push service is ever wired up). */
importScripts("content.js");

const CACHE = "daily-faith-v1";
const ASSETS = ["./", "index.html", "app.js", "content.js", "manifest.json",
                "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match("index.html")))
  );
});

function dailyNotification() {
  const c = todaysContent(new Date());
  return self.registration.showNotification("✝ Daily Faith — " + c.ref, {
    body: c.verse + "\n\n" + c.affirmation,
    icon: "icons/icon-192.png",
    badge: "icons/icon-192.png",
    tag: "daily-faith",
  });
}

// Fires periodically (Chrome/Android, installed PWA). Only notify once per day.
self.addEventListener("periodicsync", (e) => {
  if (e.tag !== "daily-verse") return;
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const todayId = new Date().toISOString().slice(0, 10);
    const marker = await cache.match("last-notified");
    if (marker && (await marker.text()) === todayId) return;
    await dailyNotification();
    await cache.put("last-notified", new Response(todayId));
  })());
});

self.addEventListener("push", (e) => e.waitUntil(dailyNotification()));

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) if ("focus" in client) return client.focus();
      return self.clients.openWindow("./");
    })
  );
});
