const CACHE_NAME = "blt-shell-14";

const SHELL_FILES = [
  "./",
  "./index.html",
  "./index-preview.html",
  "./manifest.webmanifest"
];

// নতুন Service Worker ইনস্টল
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    await cache.add("./");
    await cache.add("./index.html");

    // Preview ফাইল না থাকলেও ইনস্টল বন্ধ হবে না
    try {
      await cache.add("./index-preview.html");
    } catch (error) {
      console.warn("Preview file cache হয়নি:", error);
    }

    try {
      await cache.add("./manifest.webmanifest");
    } catch (error) {
      console.warn("Manifest cache হয়নি:", error);
    }

    await self.skipWaiting();
  })());
});

// পুরোনো Cache রেখে নতুন Cache চালু
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const bltCaches = keys.filter(key =>
      key.startsWith("blt-shell-")
    );

    // বর্তমান Cache এবং সর্বোচ্চ ৩টি পুরোনো Cache রাখা
    const oldCaches = bltCaches
      .filter(key => key !== CACHE_NAME)
      .sort()
      .reverse();

    const keepCaches = oldCaches.slice(0, 3);

    await Promise.all(
      oldCaches
        .filter(key => !keepCaches.includes(key))
        .map(key => caches.delete(key))
    );

    await self.clients.claim();
  })());
});

// Network first, Cache fallback
self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    try {
      const response = await fetch(request);

      if (response && response.ok) {
        const cache = await caches.open(CACHE_NAME);
        cache.put(request, response.clone());
      }

      return response;
    } catch (error) {
      const cached = await caches.match(request);

      if (cached) return cached;

      if (request.mode === "navigate") {
        return await caches.match("./index.html");
      }

      return new Response("ইন্টারনেট সংযোগ নেই।", {
        status: 503,
        headers: {
          "Content-Type": "text/plain; charset=utf-8"
        }
      });
    }
  })());
});
