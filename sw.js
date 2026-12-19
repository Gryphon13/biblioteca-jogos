// Only the public app shell and bundled snapshots, never auth URLs or account data.
const version='gryphon-ios19';
const assets=['./','index.html','styles.css?v=ios19','glass.css?v=ios19','boot.js?v=ios19','app.js?v=ios19','rolagem.js?v=ios19','portal.js?v=ios19','universo.js?v=ios19','editorial.js?v=ios19','classificacoes.js?v=ios19','midia.js?v=ios19','universo.css?v=ios19','contraponto.js?v=ios19','contraponto.css?v=ios19','covers/contraponto-autor.jpg','covers/lateralus.jpg','covers/no-dawn.webp',
  'data/games.json','data/catalog.json','data/trophies.json?v=20261217b','data/store.json','data/releases.json','data/portal.json',
  'manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png','fontes.html'];
const allowed=new Set(assets.map(path=>new URL(path,self.registration.scope).href));
self.addEventListener('install',event=>event.waitUntil(caches.open(version).then(cache=>cache.addAll(assets))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(
  keys.filter(k=>k.startsWith('gryphon-ios')&&k!==version).map(k=>caches.delete(k))
))));
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||!allowed.has(req.url)||req.headers.has('Authorization'))return;
  event.respondWith(fetch(req).catch(async()=>await (await caches.open(version)).match(req)||Response.error()));
});
