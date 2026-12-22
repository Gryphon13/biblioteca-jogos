// Only the public app shell and bundled snapshots, never auth URLs or account data.
const version='gryphon-ios116';
const assets=['referencias.json?v=ios113','ordem.js?v=ios112','indicacoes.js?v=ios116','publicacao/texto.js?v=ios107','mira.js?v=ios115','catalogos.js?v=ios107','grupos.js?v=ios91','compartilhar.js?v=ios107','selecao.js?v=ios115','capas.js?v=ios102','leituras.js?v=ios115','assistir.js?v=ios61','acervo.js?v=ios88','mercado.js?v=ios60','acervo.css?v=ios107','agenda.js?v=ios59','links.js?v=ios95','vendor/qr.mjs','pauta.js?v=ios102','noticias.js?v=ios70','conexoes.js?v=ios57','canais.js?v=ios70','editoria.css?v=ios49','videoteca.js?v=ios116','nodawn.js?v=ios40','curadoria.js?v=ios95','curadoria.css?v=ios72','./','index.html','styles.css?v=ios115','contadores.js?v=ios115','glass.css?v=ios107','boot.js?v=ios27','app.js?v=ios116','audiencia.js?v=ios107','rolagem.js?v=ios27','portal.js?v=ios116','divulgacao.js?v=ios115','divulgacao.css?v=ios105','arte.js?v=ios57','universo.js?v=ios116','editorial.js?v=ios67','classificacoes.js?v=ios67','midia.js?v=ios27','universo.css?v=ios113','contraponto.js?v=ios115','contraponto.css?v=ios107','covers/contraponto-autor.jpg','covers/lateralus.jpg','covers/no-dawn.webp',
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
