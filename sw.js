/* ST Photo Video Editor — service worker (offline) */
var CACHE = "st-editor-v21";
var CORE = ["./", "index.html", "assets/manifest.webmanifest", "assets/icon-192.png", "assets/icon-512.png"];
self.addEventListener("install", function (e) {
  /* একটা ফাইল না পেলেও ইনস্টল থামে না — যেগুলো পাওয়া গেল সেগুলোই ক্যাশে থাকে */
  e.waitUntil(Promise.all(CORE.map(function (u) {
    return caches.open(CACHE).then(function (c) { return c.add(u); }).catch(function () {});
  })).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) { return k === CACHE ? null : caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  var url;
  try { url = new URL(e.request.url); } catch (err) { return; }
  /* অন্য ডোমেইনের (Firebase / Firestore / Google / CDN) রিকোয়েস্টে
     সার্ভিস ওয়ার্কার হাত দেয় না — ক্যাশ-ফার্স্ট দিয়ে এগুলো ধরলে
     Firestore-এর লাইভ (Listen) সংযোগ ঝুলে যেতে পারে, তখন অ্যাডমিনের
     তালিকা আর লগইন-প্রোফাইল কখনো লোড হয় না */
  if (url.origin !== self.location.origin) return;
  /* পেজ (HTML) আগে নেটওয়ার্ক থেকে নেওয়া হয় — প্রথম ভিজিটে ক্যাশের
     কোনো গোলমালে পেজ আটকে থাকে না; নেট না থাকলে ক্যাশ থেকে আসে */
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put("index.html", copy); });
      return res;
    }).catch(function () { return caches.match("index.html", { ignoreSearch: true }); }));
    return;
  }
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(e.request).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        return res;
      }).catch(function () { return caches.match("index.html"); });
    })
  );
});
