// Only the public app shell and bundled snapshots, never auth URLs or account data.
const version='gryphon-ios134';
const assets=['edicao.js?v=ios134','carta-layout.js?v=ios131','ranking.js?v=ios132','ranking-art.js?v=ios129','carta.js?v=ios134','cartoes.js?v=ios128','publicacao/substack.js?v=ios128','referencias.json?v=ios129','ordem.js?v=ios112','indicacoes.js?v=ios128','publicacao/texto.js?v=ios107','mira.js?v=ios134','catalogos.js?v=ios107','grupos.js?v=ios128','compartilhar.js?v=ios131','selecao.js?v=ios131','capas.js?v=ios120','leituras.js?v=ios115','assistir.js?v=ios61','acervo.js?v=ios88','mercado.js?v=ios60','acervo.css?v=ios107','agenda.js?v=ios59','links.js?v=ios128','vendor/qr.mjs','pauta.js?v=ios132','noticias.js?v=ios70','conexoes.js?v=ios57','canais.js?v=ios70','editoria.css?v=ios49','videoteca.js?v=ios116','nodawn.js?v=ios40','curadoria.js?v=ios134','curadoria.css?v=ios131','./','index.html','styles.css?v=ios134','contadores.js?v=ios129','glass.css?v=ios134','boot.js?v=ios27','app.js?v=ios134','audiencia.js?v=ios131','rolagem.js?v=ios27','portal.js?v=ios134','divulgacao.js?v=ios134','divulgacao.css?v=ios134','arte.js?v=ios129','universo.js?v=ios134','editorial.js?v=ios67','classificacoes.js?v=ios67','midia.js?v=ios27','universo.css?v=ios134','contraponto.js?v=ios134','contraponto-kit.js?v=ios132','contraponto.css?v=ios129','covers/contraponto-autor.jpg','covers/lateralus.jpg','covers/no-dawn.webp',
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
