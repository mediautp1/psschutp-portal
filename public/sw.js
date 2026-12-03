// PSSCHUTP Portal service worker: shows push notifications for new announcements.
// (No offline caching: the portal needs the internet anyway.)

self.addEventListener("push", (event) => {
  if (!event.data) return;
  let data;
  try {
    data = event.data.json();
  } catch {
    data = { title: "PSSCHUTP", body: event.data.text() };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "PSSCHUTP", {
      body: data.body || "",
      icon: "/pwa-icon/192",
      badge: "/pwa-icon/96",
      data: { url: data.url || "/" },
    }),
  );
});

// Tapping the notification opens the post (or focuses an open portal tab).
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      for (const w of windows) {
        if (w.url.startsWith(self.location.origin) && "focus" in w) {
          w.navigate(url);
          return w.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
