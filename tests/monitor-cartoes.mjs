import assert from 'node:assert/strict';

// Uma falha de leitura e uma geração com erro são incidentes independentes.
// Exercita a persistência de "since" e "notified" sem chamar nenhum serviço.
const originalFetch=globalThis.fetch,notices=[],unexpected=[];
let handler,last,now,runs;
globalThis.Deno={env:{get:k=>k==='SUPABASE_URL'?'https://teste.invalid':'teste'},serve:f=>handler=f};
globalThis.fetch=async(url,options={})=>{
  const {hostname,pathname}=new URL(url),json=data=>Response.json(data);
  if(hostname==='api.github.com')return runs?json({workflow_runs:runs}):new Response('',{status:403});
  if(hostname==='raw.githubusercontent.com')return json({updated:now,checks:{},items:[{}]});
  if(hostname==='nogrifo.com.br')return pathname==='/health.json'?json({site:'nogrifo'}):new Response('No Grifo<script src="/go.js"></script>');
  if(hostname==='api.brevo.com'&&pathname.endsWith('aggregatedReport'))return json({requests:0,delivered:0});
  if(hostname==='api.brevo.com'&&pathname==='/v3/smtp/email'){
    notices.push(JSON.parse(options.body).textContent);
    return json({});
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
    if(pathname==='/rest/v1/rpc/ug_signals')return json({now,cp:{mac:now},backup:{at:now},desk:{},feed:{},mail:{},games:{}});
    if(pathname==='/rest/v1/rpc/ug_new_connections')return json(null);
    if(['/rest/v1/rpc/ug_request_check','/rest/v1/rpc/ug_worker_ok','/rest/v1/rpc/ng_go'].includes(pathname))return json(true);
  }
  unexpected.push(pathname);
  throw Error('Consulta inesperada');
};
async function scan(hour,...conclusions){
  now=new Date(Date.UTC(2026,11,21,hour)).toISOString();
  runs=conclusions.length?conclusions.map(conclusion=>({updated_at:now,conclusion})):null;
  const response=await handler(new Request('https://teste.invalid',{method:'POST',headers:{'x-ug-cron':'teste'},body:'{"action":"scan"}'}));
  assert.deepEqual(unexpected,[]);
  assert.equal(response.status,200);
  return last.items.items.find(x=>x.id==='cards');
}
try{
  await import('../supabase/functions/ug-monitor/index.js');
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
  console.log('Monitor · falha de consulta e erro de geração avisados separadamente em simulação');
}finally{
  globalThis.fetch=originalFetch;
  delete globalThis.Deno;
}
