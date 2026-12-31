// Alerts for tatya. The alert has no private words in it; the app loads the rest after sign-in.
self.window = self; importScripts("../names.js");
const N = self.DIVOIT_NAMES.tatya.name;
self.addEventListener("push", (e) => e.waitUntil(self.registration.showNotification(N, { body: "Something new is ready for you.", icon: "icon.png", badge: "icon.png", tag: "ready", renotify: true })));
self.addEventListener("notificationclick", (e) => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((l) => { const w = l.find((c) => c.url.startsWith(self.registration.scope)); return w ? w.focus() : self.clients.openWindow("./"); })); });
self.addEventListener("install", () => self.skipWaiting()); self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
