const CACHE_NAME = "blt-shell-12";

const SHELL_FILES = [
  "./",
  "./index.html",
  "./manifest.webmanifest"
];

// নতুন Service Worker ইনস্টল হবে,
// কিন্তু নিজে থেকে পুরোনো Worker-কে সরাবে না।
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(SHELL_FILES);
    })
  );
});

// ব্যবহারকারী অ্যাপের "আপডেট করুন" চাপলে
// নতুন Worker সক্রিয় হবে।
self.addEventListener("message", event => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

// নতুন Worker সক্রিয় হলে পুরোনো Cache মুছে যাবে।
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames
          .filter(name => name.startsWith("blt-shell-") && name !== CACHE_NAME)
          .map(name => caches.delete(name))
      );
    }).then(() => self.clients.claim())
  );
});

// অনলাইন থাকলে নতুন ফাইল নেবে,
// অফলাইন থাকলে Cache থেকে দেখাবে।
self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then(response => {
        if (response && response.status === 200) {
          const copy = response.clone();

          caches.open(CACHE_NAME).then(cache => {
            cache.put(request, copy);
          });
        }

        return response;
      })
      .catch(() => {
        return caches.match(request).then(cachedResponse => {
          if (cachedResponse) return cachedResponse;

          if (request.mode === "navigate") {
            return caches.match("./index.html");
          }

          return new Response("ইন্টারনেট সংযোগ নেই।", {
            status: 503,
            headers: {
              "Content-Type": "text/plain; charset=utf-8"
            }
          });
        });
      })
  );
});
