// Only the public app shell and bundled snapshots, never auth URLs or account data.
const version='gryphon-ug154';
const assets=['edicao-link.js?v=ug154','central.js?v=ug151','grifo.js?v=ug154','supabase/functions/ug-instagram/story-link.js?v=ios143','supabase/functions/contraponto-import/source.js?v=ios138','extra-post.js?v=ug150','extra.js?v=ug154','busca.js?v=ug153','edicoes.js?v=ios135','edicao.js?v=ug153','carta-layout.js?v=ios131','ranking.js?v=ios146','ranking-art.js?v=ios146','carta.js?v=ug153','cartoes.js?v=ios147','publicacao/substack.js?v=ios128','referencias.json?v=ios129','ordem.js?v=ios112','indicacoes.js?v=ios128','publicacao/texto.js?v=ios138','mira.js?v=ug153','catalogos.js?v=ios107','grupos.js?v=ios137','compartilhar.js?v=ug154','selecao.js?v=ug153','capas.js?v=ios120','leituras.js?v=ios115','assistir.js?v=ios61','acervo.js?v=ios146','mercado.js?v=ios60','acervo.css?v=ios107','agenda.js?v=ios59','links.js?v=ios147','vendor/qr.mjs','pauta.js?v=ios146','noticias.js?v=ios70','conexoes.js?v=ios57','canais.js?v=ios70','editoria.css?v=ios49','videoteca.js?v=ios116','nodawn.js?v=ios40','curadoria.js?v=ug153','curadoria.css?v=ug153','./','index.html','styles.css?v=ios135','contadores.js?v=ios129','glass.css?v=ios135','boot.js?v=ios27','app.js?v=ug154','audiencia.js?v=ios144','rolagem.js?v=ios27','portal.js?v=ug154','divulgacao.js?v=ug154','divulgacao.css?v=ug154','arte.js?v=ios146','universo.js?v=ug154','editorial.js?v=ios67','classificacoes.js?v=ios67','midia.js?v=ios27','universo.css?v=ug152','contraponto.js?v=ug154','contraponto-kit.js?v=ios146','contraponto.css?v=ios140','covers/contraponto-autor.jpg','covers/lateralus.jpg','covers/no-dawn.webp',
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
