// Reproduz horas sucessivas da mesma coleta sem rede, conta ou entrega real.
import assert from 'node:assert/strict';
import {sources,vinylCatalog} from '../supabase/functions/ug-precos/lojas.js';
const saved=globalThis.fetch,clock=Date.now;
const start=Math.floor(clock()/21600000)*21600000;
let handler,works,links,prices,merchants,requested,claims,sent;
const unexpected=[];
globalThis.Deno={env:{get:k=>k==='SUPABASE_URL'?'https://mock.invalid':'teste'},serve:f=>handler=f};
globalThis.fetch=async(url,options={})=>{
  const {hostname,pathname,searchParams}=new URL(url);
  const json=value=>Response.json(value);
  if(hostname==='mock.invalid'){
    if(pathname==='/rest/v1/rpc/ug_worker_ok')return json(true);
    if(pathname==='/rest/v1/ug_price_runs')return json([]);
    if(pathname==='/rest/v1/ug_market_links')return json(links);
    if(pathname==='/rest/v1/works')return json(works);
    if(pathname==='/rest/v1/ug_watch'){
      if(options.method==='GET')return json(works.map(w=>({key:w.id,title:w.title,condition:'Todos',target:10000,created_at:'2026-01-01'})));
      if(options.method==='PATCH'){
        claims.push(searchParams.get('key'));
        return json([{}]);
      }
    }
    if(pathname==='/rest/v1/ug_prices'){
      if(options.method==='GET')return json(prices);
      if(options.method==='POST'){
        for(const row of JSON.parse(options.body))prices=prices.filter(p=>p.id!==row.id).concat(row);
        return json([]);
      }
    }
    if(pathname.startsWith('/auth/v1/admin/users/'))return json({email:'mock@example.invalid'});
  }
  if(hostname==='api.brevo.com'){sent.push(JSON.parse(options.body));return json({})}
  if(merchants.has(url)){
    requested.push(url);
    return merchants.get(url)();
  }
  unexpected.push(url);
  throw Error('Acesso não previsto');
};
function setup(rows,manual=[]){
  works=rows;links=manual;merchants=new Map();
  const shops=works.flatMap(w=>sources(w,links));
  prices=shops.map(({id,w,url,shop})=>({id,work:w.id,item:{
    id,shop,url,work:w.id,price:5000,history:[],seen:new Date(start).toISOString()
  }}));
  for(const p of shops)merchants.set(p.url,()=>new Response('',{status:503}));
  return shops;
}
async function collect(hour,expected=0){
  Date.now=()=>start+hour*3600000;
  requested=[];claims=[];sent=[];
  const r=await handler(new Request('https://mock.invalid',{method:'POST',headers:{'x-ug-cron':'teste'},body:'{}'}));
  const result=await r.json();
  assert.deepEqual(unexpected,[]);
  assert.ok(!result.errors.coleta);
  assert.equal(result.sent,expected);
  assert.equal(claims.length,expected);
  assert.equal(sent.length,expected);
  return result;
}
try{
  await import('../supabase/functions/ug-precos/index.js');
  const [board]=setup([{id:'jogo',kind:'Board game',title:'Wingspan'}]);
  for(const h of [0,1]){
    const result=await collect(h);
    assert.equal(result.prices,1);
    assert.deepEqual(requested,[board.url]);
    assert.deepEqual(result.errors,{'Borba Games':1});
  }
  const product=name=>({'@type':'Product',name,offers:{
    availability:'InStock',itemCondition:'NewCondition',priceCurrency:'BRL',price:75
  }});
  merchants.set(board.url,()=>new Response('<script type="application/ld+json">'+JSON.stringify(product('Wingspan'))+'</script>'));
  await collect(2,1);
  assert.match(sent[0].scheduledAt,/T17:00:00.000Z$/);
  assert.match(sent[0].textContent,/75,00/);
  // Uma reserva que ficou de fora do lote não consome o aviso. O revezamento a inclui depois.
  const games=Array.from({length:13},(_,i)=>({id:'obra'+i,title:'Jogo '+i,kind:'Board game'}));
  setup(games,games.map(w=>({key:w.id,label:'Monitorar loja',url:'https://www.borbagames.com.br/'+w.id})));
  assert.equal((await collect(1)).queries,12);
  const round=new Set(requested);
  assert.equal((await collect(2)).queries,12);
  assert.equal(new Set([...round,...requested]).size,13);
  // A edição complementar do Vinil Records continua disponível sem consumir o aviso.
  const [,vinyl]=setup([{id:'disco',kind:'LP',title:'Abbey Road',creator:'The Beatles'}]);
  merchants.set(vinylCatalog(vinyl),()=>new Response('',{status:503}));
  merchants.set('https://raw.githubusercontent.com/Gryphon13/biblioteca-jogos/edicoes/data/store.json',
    ()=>Response.json({vinylDate:new Date(start).toISOString(),vinyl:{[vinyl.url]:product('The Beatles')}}));
  assert.equal((await collect(3)).errors[vinyl.shop],1);
  assert.equal(prices.find(p=>p.id===vinyl.id).item.price,7500);
  console.log('De olho · reconsulta, cota, revezamento e alerta apenas com preço confirmado OK');
}finally{
  globalThis.fetch=saved;
  Date.now=clock;
  delete globalThis.Deno;
}
