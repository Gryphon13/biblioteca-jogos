// Only the public app shell and bundled snapshots, never auth URLs or account data.
const version='gryphon-ug167';
const assets=['jogos-sync.js?v=ug167','fichas.js?v=ug167','historico.js?v=ug167','supabase/functions/ug-instagram/continuacao.js?v=ug165','supabase/functions/ug-monitor/volume-names.js?v=ug158','nodawn-cartas.js?v=ug158','edicao-link.js?v=ug167','central.js?v=ug160','grifo.js?v=ug167','supabase/functions/ug-instagram/story-link.js?v=ios143','supabase/functions/contraponto-import/source.js?v=ios138','extra-post.js?v=ug155','extra.js?v=ug167','busca.js?v=ug167','edicoes.js?v=ios135','edicao.js?v=ug167','carta-layout.js?v=ios131','ranking.js?v=ug163','ranking-art.js?v=ug163','carta.js?v=ug167','cartoes.js?v=ug167','publicacao/substack.js?v=ios128','referencias.json?v=ios129','ordem.js?v=ios112','indicacoes.js?v=ios128','publicacao/texto.js?v=ios138','mira.js?v=ug167','catalogos.js?v=ios107','grupos.js?v=ios137','compartilhar.js?v=ug167','selecao.js?v=ug167','capas.js?v=ios120','leituras.js?v=ios115','assistir.js?v=ios61','acervo.js?v=ug167','mercado.js?v=ios60','acervo.css?v=ios107','agenda.js?v=ug156','links.js?v=ug167','vendor/qr.mjs','pauta.js?v=ug167','noticias.js?v=ios70','conexoes.js?v=ios57','canais.js?v=ios70','editoria.css?v=ug167','videoteca.js?v=ios116','nodawn.js?v=ug166','curadoria.js?v=ug167','curadoria.css?v=ug158','./','index.html','styles.css?v=ug167','contadores.js?v=ios129','glass.css?v=ug159','boot.js?v=ug167','app.js?v=ug167','audiencia.js?v=ug167','rolagem.js?v=ios27','portal.js?v=ug167','divulgacao.js?v=ug167','divulgacao.css?v=ug167','arte.js?v=ug163','universo.js?v=ug167','editorial.js?v=ios67','classificacoes.js?v=ios67','midia.js?v=ug159','universo.css?v=ug167','contraponto.js?v=ug167','contraponto-kit.js?v=ug167','contraponto.css?v=ug157','covers/contraponto-autor.jpg','covers/lateralus.jpg','covers/no-dawn.webp',
  'data/games.json','data/catalog.json','data/trophies.json?v=20261217b',
  'manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png','fontes.html'];
const allowed=new Set(assets.map(path=>new URL(path,self.registration.scope).href));
self.addEventListener('install',event=>event.waitUntil(caches.open(version).then(cache=>cache.addAll(assets.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'}))))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(
  keys.filter(k=>(k.startsWith('gryphon-ios')||k.startsWith('gryphon-ug'))&&k!==version).map(k=>caches.delete(k))
))));
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||!allowed.has(req.url)||req.headers.has('Authorization'))return;
  event.respondWith(fetch(req).catch(async()=>await (await caches.open(version)).match(req)||Response.error()));
});
