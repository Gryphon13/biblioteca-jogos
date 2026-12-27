// Only the public app shell and bundled snapshots, never auth URLs or account data.
const version='gryphon-ug156';
const assets=['edicao-link.js?v=ug156','central.js?v=ug156','grifo.js?v=ug156','supabase/functions/ug-instagram/story-link.js?v=ios143','supabase/functions/contraponto-import/source.js?v=ios138','extra-post.js?v=ug155','extra.js?v=ug156','busca.js?v=ug156','edicoes.js?v=ios135','edicao.js?v=ug153','carta-layout.js?v=ios131','ranking.js?v=ug156','ranking-art.js?v=ug156','carta.js?v=ug156','cartoes.js?v=ios147','publicacao/substack.js?v=ios128','referencias.json?v=ios129','ordem.js?v=ios112','indicacoes.js?v=ios128','publicacao/texto.js?v=ios138','mira.js?v=ug153','catalogos.js?v=ios107','grupos.js?v=ios137','compartilhar.js?v=ug156','selecao.js?v=ug156','capas.js?v=ios120','leituras.js?v=ios115','assistir.js?v=ios61','acervo.js?v=ug156','mercado.js?v=ios60','acervo.css?v=ios107','agenda.js?v=ug156','links.js?v=ios147','vendor/qr.mjs','pauta.js?v=ug156','noticias.js?v=ios70','conexoes.js?v=ios57','canais.js?v=ios70','editoria.css?v=ios49','videoteca.js?v=ios116','nodawn.js?v=ios40','curadoria.js?v=ug156','curadoria.css?v=ug156','./','index.html','styles.css?v=ios135','contadores.js?v=ios129','glass.css?v=ug156','boot.js?v=ios27','app.js?v=ug156','audiencia.js?v=ug156','rolagem.js?v=ios27','portal.js?v=ug156','divulgacao.js?v=ug156','divulgacao.css?v=ug156','arte.js?v=ios146','universo.js?v=ug156','editorial.js?v=ios67','classificacoes.js?v=ios67','midia.js?v=ios27','universo.css?v=ug156','contraponto.js?v=ug156','contraponto-kit.js?v=ug156','contraponto.css?v=ug156','covers/contraponto-autor.jpg','covers/lateralus.jpg','covers/no-dawn.webp',
  'data/games.json','data/catalog.json','data/trophies.json?v=20261217b',
  'manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png','fontes.html'];
const allowed=new Set(assets.map(path=>new URL(path,self.registration.scope).href));
self.addEventListener('install',event=>event.waitUntil(caches.open(version).then(cache=>cache.addAll(assets))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(
  keys.filter(k=>(k.startsWith('gryphon-ios')||k.startsWith('gryphon-ug'))&&k!==version).map(k=>caches.delete(k))
))));
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||!allowed.has(req.url)||req.headers.has('Authorization'))return;
  event.respondWith(fetch(req).catch(async()=>await (await caches.open(version)).match(req)||Response.error()));
});
