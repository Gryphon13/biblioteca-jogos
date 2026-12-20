// Only the public app shell and bundled snapshots, never auth URLs or account data.
const version='gryphon-ios26';
const assets=['./','index.html','styles.css?v=ios26','glass.css?v=ios26','boot.js?v=ios26','app.js?v=ios26','audiencia.js?v=ios26','rolagem.js?v=ios26','portal.js?v=ios26','divulgacao.js?v=ios26','divulgacao.css?v=ios26','arte.js?v=ios26','universo.js?v=ios26','editorial.js?v=ios26','classificacoes.js?v=ios26','midia.js?v=ios26','universo.css?v=ios26','contraponto.js?v=ios26','contraponto.css?v=ios26','covers/contraponto-autor.jpg','covers/lateralus.jpg','covers/no-dawn.webp',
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
