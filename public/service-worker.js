const CACHE_NAME = "rhs-smm-app-v1";

const APP_SHELL = [
  "/",
  "/index.html",
  "/login.html",
  "/register.html",
  "/forgot-password.html",
  "/reset-password.html",
  "/dashboard.html",
  "/services.html",
  "/orders.html",
  "/funds.html",
  "/support.html",
  "/profile.html",
  "/css/style.css",
  "/js/app.js"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(APP_SHELL);
    })
  );

  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    )
  );

  self.clients.claim();
});

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);

  // Never cache API/customer data.
  if (url.pathname.startsWith("/api/")) {
    return;
  }

  // Only handle same-origin requests.
  if (url.origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    fetch(request)
      .then(response => {
        if (response && response.ok) {
          const copy = response.clone();

          caches.open(CACHE_NAME).then(cache => {
            cache.put(request, copy);
          });
        }

        return response;
      })
      .catch(() => {
        return caches.match(request);
      })
  );
});
