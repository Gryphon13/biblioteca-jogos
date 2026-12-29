import assert from 'node:assert/strict';
import {reminder} from '../supabase/functions/ug-instagram/access.js';
const state={expires_at:'2027-02-18T00:50:00Z',estimated:true,status:'valid'};
const check=(at,extra={})=>reminder({...state,...extra},Date.parse(at));
assert.equal(check('2027-02-09T18:00Z'),undefined);
assert.match(check('2027-02-10T12:00Z').message,/7 dias.*\nPrevisão de vencimento em 17\/02\/2027/);
assert.equal(check('2027-02-10T18:00Z',{last_notice:'week'}),undefined);
assert.equal(check('2027-02-13T12:00Z',{last_notice:'week'}),undefined);
assert.equal(check('2027-02-15T12:00Z',{last_notice:'week'}).level,'urgent');
assert.equal(check('2027-02-16T12:00Z',{last_notice:'urgent'}),undefined);
assert.equal(check('2027-02-18T00:49Z').level,'urgent');
assert.equal(check('2027-02-18T12:00Z',{last_notice:'urgent'}).level,'expired');
assert.equal(check('2027-02-19T12:00Z',{last_notice:'expired'}),undefined);
assert.equal(check('2026-12-29T12:00Z',{status:'invalid'}).level,'invalid');
assert.equal(check('2026-12-29T12:00Z',{status:'invalid',last_notice:'invalid'}),undefined);
assert.equal(check('2027-02-15T12:00Z',{expires_at:'2027-04-05T23:10Z'}),undefined);
console.log('Validade e lembretes de Brasília OK');

// Teste isolado do mesmo caminho usado pelo agendador, sem publicar ou enviar e-mail.
const now=Date.now;
const savedFetch=globalThis.fetch;
const row={...state,credential_id:null};
const messages=[];
let handler,failMail=true,token='fake',revoked=false;
globalThis.Deno={env:{get:key=>({UG_INSTAGRAM_TOKEN:token,UG_INSTAGRAM_ID:'123',SUPABASE_URL:'https://test.invalid',CP_BREVO_KEY:'fake'})[key]},serve:fn=>{handler=fn}};
globalThis.fetch=async(url,options)=>{
  const body=options.body&&JSON.parse(options.body);
  const reply=(data,status=200)=>Response.json(data,{status});
  if(url.includes('/rpc/ug_worker_ok'))return reply(body.bearer==='cron');
  if(url.includes('/ug_ig_access?')){
    if(url.includes('locked_until=lt.')&&Date.parse(row.locked_until)>Date.now())return reply([]);
    return reply([Object.assign(row,body)]);
  }
  if(url.includes('/auth/v1/admin/users/'))return reply({email:'curador@example.invalid'});
  if(url.includes('/123?fields=id,username'))return revoked?reply({error:{code:190}},400):reply({id:'123',username:'universo.gryphon'});
  if(url==='https://api.brevo.com/v3/smtp/email'){
    if(failMail)return reply({},503);
    messages.push(body);
    return reply({messageId:'test'});
  }
  throw new Error('Operação inesperada');
};
const run=async(time,secret='cron')=>{
  Date.now=()=>Date.parse(time);
  return (await handler(new Request('https://test.invalid/',{method:'POST',headers:{'x-ug-cron':secret},body:'{"action":"maintenance"}'}))).status;
};
try{
  await import('../supabase/functions/ug-instagram/index.js');
  assert.equal(await run('2026-12-20T12:00Z','wrong'),403);
  assert.equal(await run('2026-12-20T12:00Z'),200);
  assert.equal(messages.length,0);
  assert.equal(await run('2027-02-10T12:00Z'),400);
  assert.equal(row.last_notice,undefined);
  failMail=false;
  assert.equal(await run('2027-02-10T18:00Z'),200);
  assert.equal(await run('2027-02-11T12:00Z'),200);
  assert.equal(messages.length,1);
  assert.deepEqual(messages[0].to,[{email:'curador@example.invalid'}]);
  assert.equal(messages[0].scheduledAt,'2027-02-11T17:00:00.000Z');
  assert.match(messages[0].textContent,/7 dias/);
  assert.equal(await run('2027-02-15T12:00Z'),200);
  assert.equal(messages.length,2);
  assert.match(messages[1].textContent,/2 dias/);
  token='replacement';
  await import('../supabase/functions/ug-instagram/index.js?replacement');
  assert.equal(await run('2027-02-16T12:00Z'),200);
  assert.equal(row.last_notice,null);
  assert.equal(await run('2027-02-18T12:00Z'),200);
  assert.equal(messages.length,2);
  revoked=true;
  assert.equal(await run('2027-02-19T12:00Z'),200);
  assert.equal(await run('2027-02-19T18:00Z'),200);
  assert.equal(messages.length,3);
  assert.equal(row.last_notice,'invalid');
  console.log('Verificação privada, falha de e-mail, troca e revogação OK');
}finally{
  Date.now=now;
  globalThis.fetch=savedFetch;
  delete globalThis.Deno;
}

const {current,fingerprint,rotate,shouldRotate}=await import('../supabase/functions/ug-instagram/access.js');
const t=Date.parse('2027-02-08T12:00Z');
const old={...state,credential_id:await fingerprint('seed')};
let validScope=true;
globalThis.fetch=async url=>{
  const u=new URL(url);
  assert.equal(u.host,'graph.facebook.com');
  if(u.pathname.endsWith('/oauth/access_token')){
    assert.equal(u.searchParams.get('set_token_expires_in_60_days'),'true');
    return Response.json({access_token:'candidate'});
  }
  const original=u.searchParams.get('input_token')==='seed';
  return Response.json({data:{is_valid:true,app_id:'1841681290451319',
    expires_at:(original?Date.parse(state.expires_at):t+60*86400000)/1000,
    scopes:original||validScope?['instagram_basic','instagram_content_publish']:['instagram_basic']}});
};
try{
  const rotated=await rotate(old,t,'seed','app','seed',async n=>assert.equal(n,'candidate'));
  assert.equal(rotated.rotation,'rotated');
  assert.equal(rotated.sealed.includes('candidate'),false);
  assert.equal(await current('seed',{...old,...rotated}),'candidate');
  assert.equal(await current('manual',{...old,...rotated}),'manual');
  assert.equal(shouldRotate(rotated,t+49*86400000),false);
  assert.equal(shouldRotate(rotated,t+50*86400000),true);
  const wrong=await rotate(old,t,'seed','app','seed',async()=>{throw Error('perfil incorreto')});
  assert.equal(wrong.sealed,undefined);
  assert.equal(shouldRotate(wrong,t+86400000),true);
  validScope=false;
  const denied=await rotate(old,t,'seed','app','seed',async()=>{});
  assert.equal(denied.sealed,undefined);
  assert.equal(await current('seed',{...old,...denied}),'seed');
  console.log('Rotação simulada, prazo, leitura protegida e rejeição de acesso incorreto OK');
}finally{globalThis.fetch=savedFetch}

const cp={profile:'fabiosouza.psi',expires_at:null,credential_id:await fingerprint('reader')};
let permanent=true,writePermission=false,calls=0;
globalThis.fetch=async url=>{
  const u=new URL(url);
  if(u.pathname.endsWith('/oauth/access_token')){
    calls++;
    return Response.json({access_token:'read-next'});
  }
  const original=u.searchParams.get('input_token')==='reader';
  return Response.json({data:{is_valid:true,app_id:'1841681290451319',
    expires_at:permanent?0:(original?Date.parse(state.expires_at):t+60*86400000)/1000,
    scopes:writePermission&&!original?['instagram_basic','instagram_content_publish']:['instagram_basic']}});
};
try{
  const inspectReading=()=>rotate(cp,t,'reader','app','reader',async n=>assert.equal(n,'read-next'));
  const noExpiry={...cp,...await inspectReading()};
  assert.equal(calls,0);
  assert.equal(noExpiry.rotation,'no_expiry');
  assert.equal(reminder(noExpiry,t),undefined);
  assert.equal(shouldRotate(noExpiry,t+dayMs(5)),false);
  assert.equal(shouldRotate(noExpiry,t+dayMs(7)),true);
  assert.match(reminder({...noExpiry,status:'invalid'},t).message,/Contraponto Leitura/);
  permanent=false;
  const readNext={...cp,...await inspectReading()};
  assert.equal(readNext.rotation,'rotated');
  assert.equal(await current('reader',readNext),'read-next');
  assert.equal(await current('seed',readNext),'seed');
  const alert=reminder(readNext,t+dayMs(53));
  assert.equal(alert.level,'week');
  assert.match(alert.subject,/fabiosouza.psi/);
  assert.doesNotMatch(alert.message,/universo\.gryphon|publicando/);
  writePermission=true;
  assert.equal((await inspectReading()).sealed,undefined);
  globalThis.Deno={env:{get:k=>k==='CONTRAPONTO_INSTAGRAM_TOKEN'?'reader':'https://test.invalid'},serve:f=>{handler=f}};
  const paths=[];
  globalThis.fetch=async (url,options)=>{
    paths.push(url);
    if(url.endsWith('rpc/cp_claim'))return Response.json(true);
    if(url.includes('ug_ig_access?profile=eq.fabiosouza.psi'))return Response.json([readNext]);
    if(url.endsWith('cp_articles?select=id,source:content->>source&order=id&limit=500&offset=0'))return Response.json([]);
    assert.equal(options.headers.Authorization,'Bearer read-next');
    if(url.endsWith('?fields=id,username'))return Response.json({id:'17841480498928198',username:'fabiosouza.psi'});
    if(url.includes('/media?limit=50'))return Response.json({data:[]});
    throw Error('Operação fora da leitura');
  };
  await import('../supabase/functions/contraponto-import/index.js');
  const url='https://test.invalid/';
  assert.equal((await handler(new Request(url,{method:'POST'}))).status,403);
  assert.equal(paths.length,0);
  const response=await handler(new Request(url,{method:'POST',headers:{'x-cp-ticket':crypto.randomUUID()}}));
  assert.deepEqual(await response.json(),{seen:0,existing:0,added:0,errors:[]});
  console.log('Contraponto com e sem vencimento, isolamento dos perfis e importador semanal OK');
}finally{
  globalThis.fetch=savedFetch;
  delete globalThis.Deno;
}
function dayMs(n){return n*86400000}
