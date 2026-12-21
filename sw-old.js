const CACHE_NAME = "blt-shell-13";

const SHELL_FILES = [
  "./",
  "./index.html",
  "./manifest.webmanifest"
];

// নতুন Service Worker ইনস্টল
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    // index.html অবশ্যই সঠিকভাবে লোড হতে হবে
    const response = await fetch("./index.html", {
      cache: "no-store"
    });

    const contentType = response.headers.get("content-type") || "";
    const contentDisposition = response.headers.get("content-disposition") || "";

    if (
      !response.ok ||
      !contentType.includes("text/html") ||
      contentDisposition.toLowerCase().includes("attachment")
    ) {
      throw new Error("সঠিক index.html পাওয়া যায়নি");
    }

    await cache.put("./index.html", response.clone());

    // Root ও manifest ক্যাশ করা ঐচ্ছিক
    await Promise.all(
      SHELL_FILES
        .filter(file => file !== "./index.html")
        .map(async file => {
          try {
            const res = await fetch(file, { cache: "no-store" });
            if (res.ok) {
              await cache.put(file, res);
            }
          } catch (error) {
            // ঐচ্ছিক ফাইল না পেলেও ইনস্টল বন্ধ হবে না
          }
        })
    );
  })());
});

// ব্যবহারকারী আপডেট চাপলে নতুন Worker চালু হবে
self.addEventListener("message", event => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

// নতুন Worker সক্রিয় হলে পুরোনো Cache মুছে যাবে
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames
          .filter(name =>
            name.startsWith("blt-shell-") &&
            name !== CACHE_NAME
          )
          .map(name => caches.delete(name))
      );
    }).then(() => self.clients.claim())
  );
});

// অনলাইনে নতুন ফাইল, অফলাইনে Cache থেকে ফাইল
self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  const isAppShell =
    url.pathname === "/" ||
    url.pathname.endsWith("/index.html") ||
    url.pathname.endsWith("/manifest.webmanifest");

  if (!isAppShell) return;

  event.respondWith((async () => {
    try {
      const response = await fetch(request);

      if (response && response.status === 200) {
        const contentType = response.headers.get("content-type") || "";
        const contentDisposition = response.headers.get("content-disposition") || "";

        const validDocument =
          request.mode !== "navigate" ||
          (
            contentType.includes("text/html") &&
            !contentDisposition.toLowerCase().includes("attachment")
          );

        if (validDocument) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
      }

      return response;
    } catch (error) {
      const cachedResponse = await caches.match(request);

      if (cachedResponse) return cachedResponse;

      if (request.mode === "navigate") {
        const cachedIndex = await caches.match("./index.html");
        if (cachedIndex) return cachedIndex;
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
