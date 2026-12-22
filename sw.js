const CACHE_NAME = "blt-shell-18";

const SHELL_FILES = [
  "./",
  "./index.html",
  "./manifest.webmanifest"
];

// Service Worker ইনস্টল
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    await Promise.all(
      SHELL_FILES.map(async path => {
        try {
          const response = await fetch(path, {
            cache: "no-store"
          });

          if (response.ok) {
            await cache.put(path, response);
          }
        } catch (error) {
          // কোনো ফাইল না পাওয়া গেলে ইনস্টল বন্ধ হবে না।
        }
      })
    );

    // Update button-এর নির্দেশের অপেক্ষা করবে।
  })());
});

// Update গ্রহণ
self.addEventListener("message", event => {
  if (
    event.data &&
    event.data.type === "SKIP_WAITING"
  ) {
    self.skipWaiting();
  }
});

// পুরোনো Cache পরিষ্কার
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();

    const oldShells = names.filter(name =>
      name.startsWith("blt-shell-") &&
      name !== CACHE_NAME
    );

    const keep = oldShells
      .sort((a, b) => {
        const aVersion = Number(a.split("-").pop()) || 0;
        const bVersion = Number(b.split("-").pop()) || 0;
        return bVersion - aVersion;
      })
      .slice(0, 3);

    await Promise.all(
      oldShells
        .filter(name => !keep.includes(name))
        .map(name => caches.delete(name))
    );

    await self.clients.claim();
  })());
});

// Network ও Cache নিয়ন্ত্রণ
self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  const isDocument =
    request.mode === "navigate" ||
    url.pathname.endsWith("/index.html") ||
    url.pathname === "/";

  if (isDocument) {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(request, {
          cache: "no-store"
        });

        if (fresh && fresh.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put("./index.html", fresh.clone());
        }

        return fresh;
      } catch (error) {
        return (
          await caches.match(request) ||
          await caches.match("./index.html") ||
          Response.error()
        );
      }
    })());

    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);

    if (cached) return cached;

    try {
      return await fetch(request);
    } catch (error) {
      return Response.error();
    }
  })());
});