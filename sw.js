// Keeps a full copy on the phone so the app opens and tracks without internet. Raise V with every release.
const V = 'splashform-1';
const FILES = ['./', 'css/app.css', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-180.png',
  ...['app', 'beat', 'content', 'dom', 'engine', 'figure', 'fx', 'live', 'native', 'poster', 'store'].map(f => `js/${f}.js`),
  ...['archivo.woff2', 'pose_lite.json', 'vision_bundle.mjs', 'vision_wasm_internal.js', 'vision_wasm_internal.wasm'].map(f => 'vendor/' + f)];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('splashform-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(V).then(c => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
