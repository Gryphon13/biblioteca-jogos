// Aprovação na Central, reserva e segunda leitura por ug-instagram.
// PostgreSQL descartável. Autenticação, arquivos, avisos e Meta simulados.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const {PGlite}=await import(pathToFileURL(process.argv[2]));
const db=new PGlite();
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const one=async(sql,params=[])=>(await db.query(sql,params)).rows[0];
const reserve=async(revision,files=['teste.jpg'])=>(await one(
  "select ug_feed_queue('teste',$1,now(),$2,false) ok",[revision,files])).ok;
const entry=()=>one("select revision,status,approved_at,content from ug_divulgacao where id='teste'");
const approve=()=>db.exec("update ug_divulgacao set status='approved' where id='teste'");
const edit=()=>db.exec(`update ug_divulgacao set content=content||'{"caption":"Outra legenda"}' where id='teste'`);
const endpoint='supabase/functions/ug-instagram/index.js';
const owner=read(endpoint).match(/const ownerId='([^']+)'/)[1];
const saved=globalThis.fetch,unexpected=[],files=new Set();
let handler,job,checks=0,attempts=0;
globalThis.Deno={env:{get:key=>({SUPABASE_URL:'https://teste.invalid',UG_INSTAGRAM_ID:'123',
  UG_INSTAGRAM_TOKEN:'teste',CP_BREVO_KEY:'teste'})[key]},serve:fn=>handler=fn};
globalThis.fetch=async(url,options={})=>{
  const {pathname,searchParams:q}=new URL(url);
  const json=value=>Response.json(value);
  const body=typeof options.body==='string'?JSON.parse(options.body):null;
  if(pathname==='/auth/v1/user')return json({id:options.headers.Authorization==='Bearer dono'?owner:'outra'});
  if(pathname==='/rest/v1/rpc/ug_worker_ok')return json(body.bearer==='teste');
  if(pathname==='/rest/v1/ug_divulgacao'){
    checks++;
    const row=await entry();
    // Como no PostgREST, um filtro omitido não elimina nenhuma linha.
    const matches=(field,value)=>!q.has(field)||q.get(field)==='eq.'+value;
    return json(matches('id','teste')&&matches('revision',row.revision)&&matches('status',row.status)?[row]:[]);
  }
  if(pathname==='/rest/v1/ug_ig_access')return json([]);
  if(pathname.endsWith('/123')&&q.get('fields')==='id,username')return json({id:'123',username:'universo.gryphon'});
  if(pathname.startsWith('/storage/v1/object/ug-posts/')){
    files.add(pathname.split('/ug-posts/')[1]);
    return json({});
  }
  if(pathname==='/storage/v1/object/ug-posts'&&options.method==='DELETE'){
    for(const file of body.prefixes)files.delete(file);
    return json([]);
  }
  if(pathname==='/rest/v1/rpc/ug_feed_queue'){
    attempts++;
    // A primeira aba já leu a aprovação. A segunda grava antes da reserva.
    await edit();
    return json(await reserve(body.v,body.f));
  }
  if(pathname==='/rest/v1/ug_envios'){
    if(options.method==='GET')return json(job?.state==='queued'?[job]:[]);
    if(q.get('due')!=='eq.'+job.due||q.get('state')!=='eq.'+job.state||q.get('revision')!=='eq.'+job.revision||q.get('post')!=='eq.teste')return json([]);
    return json([Object.assign(job,body)]);
  }
  if(pathname.startsWith('/auth/v1/admin/users/'))return json({email:'teste@example.invalid'});
  if(pathname==='/v3/smtp/email')return json({});
  unexpected.push(pathname);
  throw Error('Operação inesperada');
};
const send=(revision,user='dono',extra={})=>handler(new Request('https://teste.invalid',{
  method:'POST',headers:{authorization:'Bearer '+user},
  body:JSON.stringify({action:'queue',id:'teste',revision,pages:['/9j/AAAA'],...extra})}));
const run=()=>handler(new Request('https://teste.invalid',{
  method:'POST',headers:{'x-ug-cron':'teste'},body:'{"action":"run"}'}));

try{
  for(const file of ['tests/servicos-locais','banco/01-estrutura','banco/02-funcoes','banco/03-regras'])
    await db.exec(read(file+'.sql'));
  await db.exec(`insert into ug_divulgacao(id,content) values('teste',
    '{"section":"#biblioteca","headline":"Teste","caption":"Inicial","items":[]}')`);
  await import('../'+endpoint);
  for(const role of ['anon','authenticated']){
    await db.exec('set role '+role);
    await assert.rejects(reserve(1),e=>e.code==='42501');
    await db.exec('reset role');
  }
  assert.equal(await reserve(1),false);
  assert.equal((await send(1)).status,400);
  await approve();
  const approved=await entry();
  assert.ok(approved.approved_at);
  const v=approved.revision;
  assert.equal((await send(v,'visitante')).status,403);
  assert.equal((await send(v-1)).status,400);
  assert.equal((await send(v,'dono',{due:new Date().toISOString()})).status,400);
  assert.equal(attempts,0);
  assert.equal(await reserve(v-1),false);
  assert.equal(await reserve(v,[]),false);

  // Entre a leitura da aprovação e a reserva, outra aba modificou a legenda.
  const refused=await send(v);
  assert.equal(refused.status,400);
  assert.match((await refused.json()).message,/mudou/);
  assert.equal(attempts,1);
  assert.equal(files.size,0);
  assert.equal(await one('select post from ug_envios'),undefined);
  const draft=await entry();
  assert.equal(draft.status,'draft');
  assert.equal(draft.approved_at,null);
  assert.equal(draft.revision,v+1);
  assert.equal(await reserve(draft.revision),false);

  // Um trabalho antigo que sobrou na fila também precisa reler a versão.
  async function stale(revision){
    job={post:'teste',state:'queued',revision,due:new Date().toISOString(),files:['teste.jpg']};
    const prior=checks;
    assert.equal((await run()).status,200);
    assert.equal(checks,prior+1);
    assert.equal(job.state,'failed');
    assert.match(job.result,/não está aprovada/);
    assert.deepEqual(unexpected,[]);
  }
  job={post:'teste',state:'queued',revision:v,due:new Date().toISOString(),files:['teste.jpg']};
  assert.equal((await send(v,'dono',{action:'cancel'})).status,400);
  assert.equal((await send(v,'dono',{action:'cancel',attempt:'2020-01-01T00:00:00Z'})).status,400);
  assert.equal(job.state,'queued');
  await stale(draft.revision);
  await approve();
  await stale(v);
  const latest=await entry();
  await db.exec('set role service_role');
  assert.equal(await reserve(latest.revision),true);
  assert.equal(await reserve(latest.revision),false);
  await assert.rejects(db.exec("update ug_divulgacao set status='draft' where id='teste'"),/Envio ativo/);
  assert.deepEqual(await entry(),latest);
  // Um status importado sem o carimbo de aprovação também é insuficiente.
  await db.exec(`reset role;
    insert into ug_divulgacao(id,content,status)
    values('sem-data','{"headline":"Sem data","section":"#biblioteca"}','approved')`);
  assert.equal((await one("select ug_feed_queue('sem-data',1,now(),array['teste.jpg'],false) ok")).ok,false);
  // Stories independentes não têm destino de campanha. O servidor só usa
  // as fichas públicas individuais, sem criar atalhos com títulos privados.
  await db.exec(`reset role;
    insert into ug_divulgacao(id,content) values('story-teste',
      '{"storyOnly":true,"headline":"Story reservado","items":[{"id":"lp-a","title":"Um disco"}]}');
    update ug_divulgacao set status='approved' where id='story-teste';`);
  assert.equal(await one("select slug from ug_links where origin='post:story-teste'"),undefined);
  assert.doesNotMatch(JSON.stringify(await one("select ng_public_cards()")),/Story reservado|story-teste/);
  const story=await one("select revision from ug_divulgacao where id='story-teste'");
  assert.equal((await one("select ug_reservar_story('story-teste',$1) ok",[story.revision])).ok,true);
  assert.equal((await one("select ug_reservar_story('story-teste',$1) ok",[story.revision])).ok,false);
  assert.equal((await one("select ug_feed_manual('story-teste',$1,null,'solo') rev",[story.revision])).rev,story.revision);
  assert.deepEqual(await one("select state,manual,link from ug_envios where post='story-teste'"),{state:'sent',manual:true,link:null});
  assert.deepEqual(unexpected,[]);
  console.log('Instagram · revisão, aprovação, conflito de edição e revalidação na execução OK');
}finally{
  globalThis.fetch=saved;
  delete globalThis.Deno;
  await db.close();
}
