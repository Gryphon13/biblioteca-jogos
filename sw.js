// Only the public app shell and bundled snapshots, never auth URLs or account data.
const version='gryphon-ios65';
const assets=['selecao.js?v=ios65','capas.js?v=ios65','leituras.js?v=ios65','assistir.js?v=ios61','acervo.js?v=ios62','mercado.js?v=ios60','acervo.css?v=ios65','agenda.js?v=ios59','links.js?v=ios59','vendor/qr.mjs','pauta.js?v=ios59','noticias.js?v=ios49','conexoes.js?v=ios57','canais.js?v=ios49','editoria.css?v=ios49','videoteca.js?v=ios49','nodawn.js?v=ios40','curadoria.js?v=ios65','curadoria.css?v=ios57','./','index.html','styles.css?v=ios27','glass.css?v=ios59','boot.js?v=ios27','app.js?v=ios65','audiencia.js?v=ios59','rolagem.js?v=ios27','portal.js?v=ios65','divulgacao.js?v=ios59','divulgacao.css?v=ios59','arte.js?v=ios57','universo.js?v=ios65','editorial.js?v=ios49','classificacoes.js?v=ios65','midia.js?v=ios27','universo.css?v=ios57','contraponto.js?v=ios65','contraponto.css?v=ios27','covers/contraponto-autor.jpg','covers/lateralus.jpg','covers/no-dawn.webp',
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
