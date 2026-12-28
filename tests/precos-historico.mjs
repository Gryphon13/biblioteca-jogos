import assert from 'node:assert/strict';
import {sources} from '../supabase/functions/ug-precos/lojas.js';
import {current,hit} from '../mercado.js';

// Acompanhamento ativo garante que o LP seja consultado em qualquer horário.
const work={id:'disco',title:'Disco fictício',creator:'Artista',kind:'LP'};
const watch={key:work.id,target:14000,condition:'Todos'};
const [source]=sources(work,[]);
const product='/music/0000000000000/teste';
const history=[['2020-01-01',14000],['2020-01-02',13000]];
const item={work:work.id,id:source.id,shop:source.shop,url:'https://imusic.com.br'+product,
  price:13000,seen:new Date().toISOString(),history};
let price={id:source.id,work:work.id,item},handler,html;
const unexpected=[];
const saved=globalThis.fetch;
globalThis.Deno={env:{get:k=>k==='SUPABASE_URL'?'https://teste.invalid':'teste'},serve:f=>handler=f};
globalThis.fetch=async(url,options)=>{
  const {pathname}=new URL(url);
  if(url===source.url)return new Response(html);
  const json=data=>Response.json(data);
  if(pathname==='/rest/v1/rpc/ug_worker_ok')return json(true);
  if(pathname==='/rest/v1/ug_price_runs')return json([]);
  if(pathname==='/rest/v1/ug_watch'&&options.method==='GET')return json([watch]);
  if(pathname==='/rest/v1/ug_market_links')return json([]);
  if(pathname==='/rest/v1/works')return json([work]);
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
  for(const page of ['<html>Aguarde</html>','<article class="search-teaser"></article>']){
    const result=await collect(page);
    assert.deepEqual(result.errors,{iMusic:1});
    assert.equal(result.prices,0);
    assert.deepEqual(price.item,{...item,price:null});
    assert.equal(current(price.item),false);
  }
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
  console.log('Preços · HTML incompleto preserva a série e impede alertas incorretos');
}finally{
  globalThis.fetch=saved;
  delete globalThis.Deno;
}
