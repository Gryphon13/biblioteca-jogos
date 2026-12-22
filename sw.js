// Only the public app shell and bundled snapshots, never auth URLs or account data.
const version='gryphon-ios69';
const assets=['compartilhar.js?v=ios69','selecao.js?v=ios69','capas.js?v=ios65','leituras.js?v=ios65','assistir.js?v=ios61','acervo.js?v=ios62','mercado.js?v=ios60','acervo.css?v=ios69','agenda.js?v=ios59','links.js?v=ios69','vendor/qr.mjs','pauta.js?v=ios67','noticias.js?v=ios67','conexoes.js?v=ios57','canais.js?v=ios67','editoria.css?v=ios49','videoteca.js?v=ios67','nodawn.js?v=ios40','curadoria.js?v=ios69','curadoria.css?v=ios69','./','index.html','styles.css?v=ios27','glass.css?v=ios59','boot.js?v=ios27','app.js?v=ios69','audiencia.js?v=ios69','rolagem.js?v=ios27','portal.js?v=ios69','divulgacao.js?v=ios69','divulgacao.css?v=ios59','arte.js?v=ios57','universo.js?v=ios69','editorial.js?v=ios67','classificacoes.js?v=ios67','midia.js?v=ios27','universo.css?v=ios57','contraponto.js?v=ios69','contraponto.css?v=ios27','covers/contraponto-autor.jpg','covers/lateralus.jpg','covers/no-dawn.webp',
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
