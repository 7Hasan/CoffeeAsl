importScripts("./vendor/OneSignalSDK.sw.js");
const CACHE_NAME = "asl-coffee-shell-v13";
const APP_ASSETS = [
  "./",
  "./index.html",
  "./product.html",
  "./product-page.js",
  "./admin.html",
  "./admin.css",
  "./admin.js",
  "./style.css",
  "./script.js",
  "./push-client.js",
  "./manifest.webmanifest",
  "./asl-icon.svg",
  "./ASL_logo.png"
];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener("push", event => {
  event.waitUntil((async () => {
    let data = {};
    try { data = event.data ? event.data.json() : {}; }
    catch { data = { body: event.data ? event.data.text() : "" }; }
    await self.registration.showNotification(String(data.title || "أصل | ASL Coffee").slice(0, 80), {
      body: String(data.body || "لدينا جديد من أصل.").slice(0, 180),
      icon: "./asl-icon.svg",
      badge: "./asl-icon.svg",
      data: { url: data.url || "/CoffeeAsl/" },
      tag: "asl-web-push"
    });
  })());
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil((async () => {
    let target = new URL(event.notification.data?.url || "/CoffeeAsl/", self.location.origin);
    if (target.origin !== self.location.origin || !target.pathname.startsWith("/CoffeeAsl/")) target = new URL("/CoffeeAsl/", self.location.origin);
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (client.url.startsWith(self.location.origin + "/CoffeeAsl/") && "focus" in client) {
        await client.focus();
        if ("navigate" in client && client.url !== target.href) await client.navigate(target.href);
        return;
      }
    }
    await self.clients.openWindow(target.href);
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).then(response => {
      const copy = response.clone();
      caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
      return response;
    }).catch(() => caches.match(request).then(hit => hit || caches.match("./index.html"))));
    return;
  }
  event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
    if (response && response.ok) {
      const copy = response.clone();
      caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
    }
    return response;
  })));
});