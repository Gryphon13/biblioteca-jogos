import assert from 'node:assert/strict';
import {sources,vinylCatalog} from '../supabase/functions/ug-precos/lojas.js';
import {current,hit} from '../mercado.js';
import {privateMarket} from '../acervo.js';

// Acompanhamento ativo garante que o LP seja consultado em qualquer horário.
const work={id:'disco',title:'Disco fictício',creator:'Artista',kind:'LP'};
const watch={key:work.id,target:14000,condition:'Todos'};
const [source]=sources(work,[]);
const product='/music/0000000000000/teste';
const history=[['2020-01-01',14000],['2020-01-02',13000]];
const item={work:work.id,id:source.id,shop:source.shop,url:'https://imusic.com.br'+product,
  price:13000,seen:new Date().toISOString(),history};
let price={id:source.id,work:work.id,item},handler,html,active=work;
const replies=new Map();
const unexpected=[];
const saved=globalThis.fetch;
globalThis.Deno={env:{get:k=>k==='SUPABASE_URL'?'https://teste.invalid':'teste'},serve:f=>handler=f};
globalThis.fetch=async(url,options)=>{
  const {pathname}=new URL(url);
  if(url===source.url)return new Response(html);
  if(replies.has(url))return replies.get(url)();
  const json=data=>Response.json(data);
  if(pathname==='/rest/v1/rpc/ug_worker_ok')return json(true);
  if(pathname==='/rest/v1/ug_price_runs')return json([]);
  if(pathname==='/rest/v1/ug_watch'&&options.method==='GET')return json([{...watch,key:active.id}]);
  if(pathname==='/rest/v1/ug_market_links')return json([]);
  if(pathname==='/rest/v1/works')return json([active]);
  if(pathname==='/rest/v1/ug_prices'){
    if(options.method==='GET')return json(price?[price]:[]);
    if(options.method==='POST'){
      [price]=JSON.parse(options.body);
      return json([price]);
    }
  }
  // A função trata exceções por loja. Conferir fora dela se tentou excluir ou avisar.
  unexpected.push([options.method,pathname]);
  throw Error('Operação inesperada');
};
async function collect(page){
  html=page;
  const response=await handler(new Request('https://teste.invalid',{method:'POST',headers:{'x-ug-cron':'teste'},body:'{}'}));
  assert.equal(response.status,200);
  const result=await response.json();
  assert.deepEqual(unexpected,[]);
  assert.equal(result.sent,0);
  return result;
}
try{
  await import('../supabase/functions/ug-precos/index.js');
  assert.ok(current(item));
  assert.ok(hit(watch,item));
  for(const page of ['<html>Aguarde</html>','<html><title>Access denied</title></html>','<title>403 Forbidden | iMusic</title>']){
    const result=await collect(page);
    assert.deepEqual(result.errors,{iMusic:1});
    assert.equal(result.prices,0);
    assert.deepEqual(price.item,{...item,price:null});
    assert.equal(current(price.item),false);
  }
  for(const title of ['Ferro','Terror','Aguardente','Forbidden','Forbidden World']){
    assert.deepEqual((await collect('<title>'+title+' | iMusic</title>')).unconfirmed,{iMusic:1});
  }
  const ambiguous=await collect('<article class="search-teaser"></article>');
  assert.deepEqual(ambiguous.errors,{});
  assert.deepEqual(ambiguous.unconfirmed,{iMusic:1});
  assert.equal(ambiguous.prices,0);
  const valid=await collect(`<article class="search-teaser">
    <a href="${product}" title="Artista · Disco fictício (LP)"></a>
    <p class="item-teaser__format">LP</p><p class="item-teaser__stock">Em estoque</p>
    <button aria-label="Comprar"><span class="teaser-cta__price">R$ 150,00</span></button></article>`);
  assert.deepEqual(valid.errors,{});
  assert.equal(valid.prices,1);
  assert.equal(price.item.price,15000);
  assert.deepEqual(price.item.history,[...history,[price.checked.slice(0,10),15000]]);
  price=null;
  assert.deepEqual((await collect('')).errors,{iMusic:1});
  assert.equal(price,null);
  active={id:'livro',title:'Livro azul',kind:'Livro',editions:['ISBN 8576571552']};
  const [martins,sebo]=sources(active,[]);
  const url='https://www.seboespacoliterario.com.br/livro-livro-azul-usado';
  const prior={...item,url,work:active.id,id:sebo.id,shop:sebo.shop,price:12000};
  price={id:sebo.id,work:active.id,item:prior};
  replies.set(martins.url,()=>Response.json([]));
  replies.set(sebo.url,()=>new Response(`<div class="listagem-item prod-id-12"><a href="${url}"></a><span data-sell-price="180.00"></span></div>`));
  replies.set(url,()=>new Response('',{status:503}));
  const failed=await collect();
  assert.deepEqual(failed.errors,{[sebo.shop]:1});
  assert.deepEqual(failed.unavailable,{[martins.shop]:1});
  assert.equal(failed.prices,1,'Uma falha de rede na segunda página não invalida o preço ainda recente');
  assert.deepEqual(price.item,prior);
  replies.set(sebo.url,()=>new Response('<html><title>Sebo Espaço Literário</title><body>Nenhum resultado</body></html>'));
  const missing=await collect();
  assert.deepEqual(missing.errors,{});
  assert.deepEqual(missing.unconfirmed,{[sebo.shop]:1});
  assert.deepEqual(price.item,{...prior,price:null});
  replies.set(martins.url,()=>Response.json([{items:[{}]}]));
  assert.deepEqual((await collect()).errors,{[martins.shop]:1});
  replies.set(martins.url,()=>Response.json([{items:[{ean:martins.isbn,sellers:[{}]}]}]));
  assert.deepEqual((await collect()).errors,{[martins.shop]:1});
  const run={};
  globalThis.document={getElementById:id=>id==='cr-prices'?run:null};
  async function display(result){
    privateMarket({api:async()=>[{finished:new Date().toISOString(),result}]});
    await Promise.resolve();
    return run.innerHTML;
  }
  assert.match(await display(missing),/Em dia.*Sem exemplar.*Martins.*Não confirmado.*Sebo/s);
  assert.match(await display(failed),/Atenção.*Falha.*Sebo/s);
  const broken=await display({errors:{coleta:1},sent:0});
  assert.doesNotMatch(broken,/NaN/);
  assert.match(broken,/Atenção.*indisponível.*Falha/s);
  delete globalThis.document;
  price=null;
  active={id:'jogo',kind:'Board game',title:'Wingspan'};
  const [board]=sources(active,[]);
  const jsonld=availability=>new Response(`<script type="application/ld+json">${JSON.stringify({
    '@type':'Product',name:active.title,offers:[{availability}]
  })}</script>`);
  replies.set(board.url,()=>jsonld('https://schema.org/OutOfStock'));
  assert.deepEqual((await collect()).unavailable,{[board.shop]:1});
  replies.set(board.url,()=>jsonld('InStock'));
  assert.deepEqual((await collect()).errors,{[board.shop]:1});
  active={id:'disco2',kind:'LP',title:'Abbey Road',creator:'The Beatles'};
  const [lp,vinyl]=sources(active,[]);
  replies.set(lp.url,()=>new Response('<html><title>iMusic</title></html>'));
  replies.set(vinylCatalog(vinyl),()=>Response.json([{permalink:vinyl.url,is_in_stock:false}]));
  const discs=await collect();
  assert.deepEqual(discs.unavailable,{[vinyl.shop]:1});
  assert.deepEqual(discs.unconfirmed,{[lp.shop]:1});
  assert.deepEqual(discs.errors,{});
  console.log('Preços · sem exemplar, busca inconclusiva, falha, histórico e painel OK');
}finally{
  globalThis.fetch=saved;
  delete globalThis.Deno;
}
