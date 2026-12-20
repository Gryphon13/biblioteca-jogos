// Only the public app shell and bundled snapshots, never auth URLs or account data.
const version='gryphon-ios41';
const assets=['canais.js?v=ios41','editoria.css?v=ios41','videoteca.js?v=ios41','nodawn.js?v=ios40','curadoria.js?v=ios41','curadoria.css?v=ios34','./','index.html','styles.css?v=ios27','glass.css?v=ios27','boot.js?v=ios27','app.js?v=ios41','audiencia.js?v=ios27','rolagem.js?v=ios27','portal.js?v=ios41','divulgacao.js?v=ios27','divulgacao.css?v=ios27','arte.js?v=ios27','universo.js?v=ios41','editorial.js?v=ios41','classificacoes.js?v=ios27','midia.js?v=ios27','universo.css?v=ios27','contraponto.js?v=ios27','contraponto.css?v=ios27','covers/contraponto-autor.jpg','covers/lateralus.jpg','covers/no-dawn.webp',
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
