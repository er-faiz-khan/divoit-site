// Alerts for Chico. Nothing private is sent with it: the business name comes from this phone, where the app put it. It says who, what about and what to do, because Chrome marks vague alerts ("Something new is ready") as possible spam.
const N = "Chico";
const business = async () => { try { return (await (await (await caches.open("divoit-alerts")).match("/chico"))?.text()) || ""; } catch { return ""; } };
self.addEventListener("push", (e) => e.waitUntil(business().then((b) => self.registration.showNotification(`${N}: update on your school's posts`, { body: `${b ? `For ${b}. ` : ""}Open ${N} to read it and check any post waiting for your approval.`, icon: "icon.png", badge: "icon.png", tag: "ready", renotify: true }))));
self.addEventListener("notificationclick", (e) => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((l) => { const w = l.find((c) => c.url.startsWith(self.registration.scope)); return w ? w.focus() : self.clients.openWindow("./"); })); });
self.addEventListener("install", () => self.skipWaiting()); self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
