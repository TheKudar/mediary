// Only system notifications are handled here. No media or API responses are cached.
self.addEventListener("push", (event) => {
  if (!event.data) return;
  const { id, route, message, silent } = event.data.json();
  event.waitUntil(
    self.registration.showNotification("Mediary", {
      body: message,
      tag: id,
      icon: "/favicon.png",
      silent,
      data: { id, route },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  const { id, route } = event.notification.data;
  event.notification.close();
  const path = /^(live|video|channel)=[a-f0-9-]+$/.test(route) ? "/?" + route : "/";
  event.waitUntil(
    Promise.all([
      fetch("/api/notifications/" + encodeURIComponent(id) + "/read", {
        method: "POST",
        credentials: "same-origin",
      }).catch(() => {}),
      self.clients.openWindow(path),
    ]),
  );
});
