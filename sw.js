// Service worker mínimo: permite instalar la app. Siempre pide la versión más reciente a la red.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
