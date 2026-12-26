const CACHE = "krikbuzz-pwa-v3";
const PRECACHE = [
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // Keep the previous worker active if the standalone scorecard shell cannot be saved.
      await cache.add(new Request("/offline-scorecards.html", { cache: "reload" }));
      await Promise.allSettled(
        PRECACHE.map((url) => cache.add(new Request(url, { cache: "reload" }))),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith("krikbuzz-pwa-") && key !== CACHE)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

function isPublicPage(pathname) {
  return (
    pathname === "/" ||
    pathname === "/offline" ||
    pathname === "/offline-scorecards.html" ||
    pathname.startsWith("/matches/")
  );
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/trpc") ||
    url.pathname.startsWith("/_next/webpack-hmr") ||
    url.pathname.startsWith("/_next/static/development")
  ) {
    return;
  }

  if (request.mode === "navigate") {
    if (!isPublicPage(url.pathname)) return;
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request);
          if (fresh.status < 500) return fresh;
        } catch {
          // A standalone document also works after an offline cold start.
        }
        const cache = await caches.open(CACHE);
        return (await cache.match("/offline-scorecards.html")) || Response.error();
      })(),
    );
    return;
  }

  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.webmanifest"
  ) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const cached = await cache.match(request);
        // Next dev reuses chunk URLs across edits. Revalidate locally while online.
        const localChunk =
          ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
          url.pathname.startsWith("/_next/static/");
        if (cached && !localChunk) return cached;
        try {
          const fresh = await fetch(request);
          if (fresh.ok) cache.put(request, fresh.clone()).catch(() => {});
          return fresh;
        } catch {
          return cached || Response.error();
        }
      })(),
    );
  }
});

self.addEventListener("push", (event) => {
  if (!event.data) return;
  const data = event.data.json();
  if (
    data.type !== "wicket" ||
    typeof data.matchId !== "string" ||
    !data.matchId ||
    [".", ".."].includes(data.matchId)
  )
    return;
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      tag: "wicket-" + data.eventId,
      icon: "/icons/icon-192.png",
      data: { matchId: data.matchId },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const matchId = event.notification.data?.matchId;
  if (!matchId) return;
  const url = new URL("/matches/" + encodeURIComponent(matchId) + "#live", self.location.origin);
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const existing = windows.find((client) => new URL(client.url).pathname === url.pathname);
      if (existing) {
        if (existing.url !== url.href) await existing.navigate(url.href);
        return existing.focus();
      }
      return self.clients.openWindow(url.href);
    })(),
  );
});
