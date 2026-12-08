/// <reference lib="webworker" />
import { precacheAndRoute, cleanupOutdatedCaches, createHandlerBoundToURL } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'
declare const self: ServiceWorkerGlobalScope

cleanupOutdatedCaches()
precacheAndRoute((self as any).__WB_MANIFEST)
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')))
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))

// Web Share Target: كل المسارات نسبية لـ scope الـ service worker، فتعمل داخل repo على GitHub Pages
const SHARE_PATH = new URL('share-target', self.registration.scope).pathname
self.addEventListener('fetch', (e: FetchEvent) => {
  if (e.request.method === 'POST' && new URL(e.request.url).pathname === SHARE_PATH) {
    e.respondWith((async () => {
      const f = (await e.request.formData()).get('receipt')
      if (f instanceof File) await (await caches.open('mansarifati-shared')).put('shared-receipt', new Response(f))
      return Response.redirect(new URL('?shared=1', self.registration.scope).href, 303)
    })())
  }
})
