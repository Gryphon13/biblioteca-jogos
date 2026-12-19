// Only the public app shell and bundled snapshots, never auth URLs or account data.
const version='gryphon-ios25';
const assets=['./','index.html','styles.css?v=ios25','glass.css?v=ios25','boot.js?v=ios25','app.js?v=ios25','audiencia.js?v=ios25','rolagem.js?v=ios25','portal.js?v=ios25','divulgacao.js?v=ios25','divulgacao.css?v=ios25','arte.js?v=ios25','universo.js?v=ios25','editorial.js?v=ios25','classificacoes.js?v=ios25','midia.js?v=ios25','universo.css?v=ios25','contraponto.js?v=ios25','contraponto.css?v=ios25','covers/contraponto-autor.jpg','covers/lateralus.jpg','covers/no-dawn.webp',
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
