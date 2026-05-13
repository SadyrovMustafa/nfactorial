const TAG = "probabilist-daily";

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("periodicsync", (event) => {
  if (event.tag !== TAG) return;
  event.waitUntil(
    self.registration.showNotification("Probabilist", {
      body: "Сыграйте поле «Дня» (UTC) — одно на всех.",
      icon: "/icon",
      tag: TAG,
      renotify: true,
    }),
  );
});
