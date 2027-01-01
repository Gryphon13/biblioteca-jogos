// Only the public app shell and bundled snapshots, never auth URLs or account data.
const version='gryphon-ug175';
const assets=['instagram.js?v=ug175','grifo-em-jogo.js?v=ug173','covers/grifo-em-jogo.jpg','tempo-capa.js?v=ug171','story-acervo.js?v=ug175','story-arte.js?v=ug170','jogos-sync.js?v=ug167','fichas.js?v=ug167','historico.js?v=ug168','supabase/functions/ug-instagram/continuacao.js?v=ug165','supabase/functions/ug-monitor/volume-names.js?v=ug158','nodawn-cartas.js?v=ug158','edicao-link.js?v=ug174','central.js?v=ug175','grifo.js?v=ug174','supabase/functions/ug-instagram/story-link.js?v=ug175','supabase/functions/contraponto-import/source.js?v=ios138','extra-post.js?v=ug155','extra.js?v=ug174','busca.js?v=ug175','edicoes.js?v=ios135','edicao.js?v=ug170','carta-layout.js?v=ios131','ranking.js?v=ug163','ranking-art.js?v=ug163','carta.js?v=ug170','cartoes.js?v=ug167','publicacao/substack.js?v=ios128','referencias.json?v=ios129','ordem.js?v=ios112','indicacoes.js?v=ios128','publicacao/texto.js?v=ios138','mira.js?v=ug171','catalogos.js?v=ios107','grupos.js?v=ios137','compartilhar.js?v=ug174','selecao.js?v=ug174','capas.js?v=ios120','leituras.js?v=ios115','assistir.js?v=ios61','acervo.js?v=ug171','mercado.js?v=ios60','acervo.css?v=ios107','agenda.js?v=ug156','links.js?v=ug167','vendor/qr.mjs','pauta.js?v=ug171','noticias.js?v=ios70','conexoes.js?v=ios57','canais.js?v=ios70','editoria.css?v=ug167','videoteca.js?v=ios116','nodawn.js?v=ug173','curadoria.js?v=ug171','curadoria.css?v=ug158','./','index.html','styles.css?v=ug168','contadores.js?v=ios129','glass.css?v=ug170','boot.js?v=ug168','app.js?v=ug175','audiencia.js?v=ug174','rolagem.js?v=ios27','portal.js?v=ug175','divulgacao.js?v=ug175','divulgacao.css?v=ug170','arte.js?v=ug163','universo.js?v=ug175','editorial.js?v=ios67','classificacoes.js?v=ios67','midia.js?v=ug159','universo.css?v=ug175','contraponto.js?v=ug174','contraponto-kit.js?v=ug171','contraponto.css?v=ug157','covers/contraponto-autor.jpg','covers/lateralus.jpg','covers/no-dawn.webp',
  'data/games.json','data/catalog.json','data/trophies.json?v=20261217b',
  'manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png','fontes.html','publicacao/ensaio.js?v=ug156','audiencia.js?v=ug156'];
const allowed=new Set(assets.map(path=>new URL(path,self.registration.scope).href));
self.addEventListener('install',event=>event.waitUntil(caches.open(version).then(cache=>cache.addAll(assets.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'}))))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(
  keys.filter(k=>(k.startsWith('gryphon-ios')||k.startsWith('gryphon-ug'))&&k!==version).map(k=>caches.delete(k))
))));
self.addEventListener('fetch',event=>{
  const req=event.request;
  // Seções por fragmento usam o mesmo documento. A consulta e a versão
  // continuam fazendo parte da verificação da lista pública.
  const url=req.url.split('#')[0];
  if(req.method!=='GET'||!allowed.has(url)||req.headers.has('Authorization'))return;
  event.respondWith(fetch(req).catch(async()=>await (await caches.open(version)).match(url)||Response.error()));
});
