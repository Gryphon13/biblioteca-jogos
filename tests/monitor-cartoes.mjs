import assert from 'node:assert/strict';

// Uma falha de leitura e uma geração com erro são incidentes independentes.
// Exercita a persistência de "since" e "notified" sem chamar nenhum serviço.
const originalFetch=globalThis.fetch,notices=[],unexpected=[];
const originalNow=Date.now;
let handler,last,now,runs,claims=0,receipt,due=[],mailCode=200,series;
Date.now=()=>Date.parse('2026-12-21T17:00Z');
globalThis.Deno={env:{get:k=>k==='SUPABASE_URL'?'https://teste.invalid':'teste'},serve:f=>handler=f};
globalThis.fetch=async(url,options={})=>{
  const {hostname,pathname}=new URL(url),json=data=>Response.json(data);
  if(hostname==='api.github.com'){
    if(new URL(url).searchParams.has('status'))unexpected.push('Fila omitida');
    return runs?json({workflow_runs:runs}):new Response('',{status:403});
  }
  if(hostname==='raw.githubusercontent.com')return json({updated:now,checks:{},items:[{}]});
  if(hostname==='nogrifo.com.br')return pathname==='/health.json'?json({site:'nogrifo'}):new Response('No Grifo<script src="/go.js"></script>');
  if(hostname==='api.brevo.com'&&pathname.endsWith('aggregatedReport'))return json({requests:0,delivered:0});
  if(hostname==='api.brevo.com'&&pathname==='/v3/smtp/email'){
    notices.push(JSON.parse(options.body).textContent);
    return new Response('{}',{status:mailCode});
  }
  if(hostname==='teste.invalid'){
    if(pathname==='/auth/v1/admin/users/teste')return json({email:'teste@teste.invalid'});
    if(pathname==='/rest/v1/ug_checks'){
      if(options.method==='POST')last={id:'x',...JSON.parse(options.body)};
      if(options.method==='PATCH')Object.assign(last,JSON.parse(options.body));
      return json(last?[last]:[]);
    }
    if(pathname==='/rest/v1/ug_link_service')return json([{ready:true,first_ok:now}]);
    if(pathname==='/rest/v1/ug_scans')return json([]);
    if(pathname==='/rest/v1/rpc/ng_catalog')return json({links:[]});
    if(pathname==='/rest/v1/rpc/ug_signals')return json({now,cp:{mac:now},backup:{at:now},desk:{},feed:{},mail:{},games:{},
      profiles:{'universo.gryphon':{at:now,state:'valid'},'fabiosouza.psi':{at:now,state:'valid'}}});
    if(pathname==='/rest/v1/ug_mira')return json([{escolhas:[{id:'series:hq teste'}]}]);
    if(pathname==='/rest/v1/works')return json([1,2].map(n=>({kind:'HQ',title:'Teste Vol. '+n})));
    if(pathname==='/rest/v1/rpc/ug_cover_due'){claims++;series=JSON.parse(options.body).series;return json(due)}
    if(pathname==='/rest/v1/rpc/ug_cover_finish'){receipt=JSON.parse(options.body);return json(true)}
    if(pathname==='/rest/v1/rpc/ug_new_connections')return json(null);
    if(['/rest/v1/rpc/ug_request_check','/rest/v1/rpc/ug_worker_ok','/rest/v1/rpc/ng_go'].includes(pathname))return json(true);
  }
  unexpected.push(pathname);
  throw Error('Consulta inesperada');
};
async function scan(hour,...conclusions){
  now=new Date(Date.UTC(2026,11,21,hour)).toISOString();
  runs=conclusions.length?conclusions.map(conclusion=>typeof conclusion==='object'?conclusion:{updated_at:now,conclusion,status:'completed'}):null;
  const response=await handler(new Request('https://teste.invalid',{method:'POST',headers:{'x-ug-cron':'teste'},body:'{"action":"scan"}'}));
  assert.deepEqual(unexpected,[]);
  assert.equal(response.status,200);
  return last.items.items.find(x=>x.id==='cards');
}
try{
  await import('../supabase/functions/ug-monitor/index.js');
  Date.now=()=>Date.parse('2026-12-21T12:00Z');
  await scan(0,'success');
  assert.equal(claims,0);
  assert.equal(notices.length,0);
  Date.now=()=>Date.parse('2026-12-21T17:00Z');
  for(const hour of [1,2,3])await scan(hour);
  assert.equal(notices.length,1);
  assert.match(notices[0],/consultar o GitHub/);
  await scan(4,'failure');
  assert.equal(notices.length,1);
  assert.equal((await scan(5,'cancelled','failure')).state,'error');
  await scan(6,'failure');
  assert.equal(notices.length,2);
  assert.match(notices[1],/geração de cartões falhou/);
  assert.equal((await scan(7,'cancelled','success')).state,'ok');
  assert.equal((await scan(8,'cancelled')).alert,false);
  assert.equal(notices.length,2);
  for(let h=9;h<=13;h++){
    const item=await scan(h,...Array(10).fill('cancelled'));
    assert.equal(item.alert,h>10);
  }
  assert.equal(notices.length,3);
  await scan(14,'success');
  assert.equal(last.items.cardsIdle,true);
  assert.deepEqual(last.notified,[]);
  const success=last.items.lastCards;
  await scan(15,...Array(30).fill('cancelled'));
  assert.equal(last.items.cardsIdle,false);
  assert.deepEqual(last.items.lastCards,success);
  for(const status of ['queued','in_progress','waiting','pending']){
    await scan(15,{status,conclusion:null},{...success,status:'completed'});
    assert.equal(last.items.cardsIdle,false);
    assert.deepEqual(last.items.lastCards,success);
  }
  await scan(16,'failure');
  const first=now;
  assert.equal(last.items.cardsIdle,false);
  await scan(17);
  assert.equal(last.items.cardsIdle,false);
  assert.equal(last.items.since.cards,first);
  assert.equal(last.items.since['cards-consulta'],now);
  await scan(18,'failure');
  assert.equal(notices.length,4);
  assert.match(notices.at(-1),/geração de cartões falhou/);
  await scan(19);
  assert.ok(last.notified.includes('cards'));
  await scan(20,'failure');
  await scan(22,'failure');
  assert.equal(notices.length,4);
  await scan(23,'success');
  assert.ok(!last.notified.includes('cards'));
  assert.ok(!last.items.since.cards);
  due=[{section:'news',title:'Fato',days:11},{section:'video',title:'Trailer',days:12},{section:'mira',title:'Livro',days:11}];
  await scan(24,'success');
  assert.equal(notices.length,5);
  assert.match(notices.at(-1),/Fato — há 11 dias.*Trailer — há 12 dias.*Livro — há 11 dias/s);
  assert.deepEqual(series,{'series:hq teste':'Teste'});
  assert.equal(receipt.accepted,true);
  mailCode=429;
  await scan(25,'success');
  assert.equal(receipt.accepted,false);
  console.log('Monitor · falha de consulta e erro de geração avisados separadamente em simulação');
}finally{
  Date.now=originalNow;
  globalThis.fetch=originalFetch;
  delete globalThis.Deno;
}
