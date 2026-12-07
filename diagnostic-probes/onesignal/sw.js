let aslOneSignalImport = { loaded: false, error: null };
try {
  importScripts('https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js');
  aslOneSignalImport.loaded = true;
} catch (error) {
  aslOneSignalImport.error = error && (error.stack || error.message) || String(error);
}
self.addEventListener('message', event => {
  const port = event.ports && event.ports[0];
  if (!port) return;
  port.postMessage(aslOneSignalImport);
});
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
