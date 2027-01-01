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
const saved=globalThis.fetch,unexpected=[],files=new Set(),external=[],deletions=[];
const images=(n=1,folder=crypto.randomUUID())=>Array.from({length:n},(_,i)=>folder+'/'+i+'.jpg');
let handler,job,checks=0,attempts=0,storageError,otherFiles=[],afterDelete,ownerActive=true;
globalThis.Deno={env:{get:key=>({SUPABASE_URL:'https://teste.invalid',UG_INSTAGRAM_ID:'123',
  UG_INSTAGRAM_TOKEN:'teste',CP_BREVO_KEY:'teste'})[key]},serve:fn=>handler=fn};
globalThis.fetch=async(url,options={})=>{
  const {hostname,pathname,searchParams:q}=new URL(url);
  if(hostname!=='teste.invalid')external.push(pathname);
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
  if(pathname.endsWith('/123/media'))return json({id:'container'});
  if(pathname.endsWith('/container')&&q.get('fields')==='status_code')return json({status_code:'FINISHED'});
  if(pathname.endsWith('/123/media_publish'))throw Error('Sem resposta da Meta simulada');
  if(pathname.startsWith('/storage/v1/object/sign/ug-posts/'))return json({signedURL:'/teste'});
  if(pathname.startsWith('/storage/v1/object/ug-posts/')){
    files.add(pathname.split('/ug-posts/')[1]);
    return json({});
  }
  if(pathname==='/storage/v1/object/ug-posts'&&options.method==='DELETE'){
    deletions.push(body.prefixes);
    if(storageError==='failed')return new Response(null,{status:503});
    const names=storageError==='partial'?body.prefixes.slice(0,1):body.prefixes;
    const deleted=names.filter(name=>files.delete(name)).map(name=>({name}));
    afterDelete?.();
    if(storageError==='lost')throw Error('Resposta perdida');
    return json(deleted);
  }
  if(pathname==='/storage/v1/object/list/ug-posts'&&options.method==='POST'){
    if(storageError==='list')return new Response(null,{status:503});
    return json([...files].filter(name=>name.startsWith(body.prefix)).map(name=>({name})));
  }
  if(pathname==='/rest/v1/rpc/ug_feed_queue'){
    attempts++;
    // A primeira aba já leu a aprovação. A segunda grava antes da reserva.
    await edit();
    return json(await reserve(body.v,body.f));
  }
  if(pathname==='/rest/v1/ug_envios'){
    const asOwner=options.headers.Authorization==='Bearer dono';
    if(asOwner){
      if(q.get('select')!=='post'||options.method!=='GET')unexpected.push('Permissão do dono');
      if(!ownerActive)return json([]);
    }
    if(q.get('post')==='neq.teste'&&q.get('files')?.startsWith('ov.')){
      const names=q.get('files').slice(4,-1).split(',');
      return json(otherFiles.some(file=>names.includes(file))?[{post:'outra'}]:[]);
    }
    // Como no PostgREST, a omissão de um filtro não recusa a operação.
    if(!job)return json([]);
    for(const key of ['post','revision','state','due','files','manual']){
      if(!q.has(key))continue;
      const value=q.get(key);
      if(key==='due'&&value.startsWith('lte.')&&Date.parse(job.due)<=Date.parse(value.slice(4)))continue;
      if(key==='state'&&value.startsWith('in.(')&&value.slice(4,-1).split(',').includes(job.state))continue;
      if(value!=='eq.'+(key==='files'?'{'+job.files.join(',')+'}':job[key]))return json([]);
    }
    if(options.method==='GET')return json([asOwner?{post:job.post}:job]);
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
    await assert.rejects(one('select files from ug_envios'),e=>e.code==='42501');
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
    job={post:'teste',state:'queued',revision,due:new Date().toISOString(),files:images()};
    files.add(job.files[0]);
    const prior=checks;
    assert.equal((await run()).status,200);
    assert.equal(checks,prior+1);
    assert.equal(job.state,'failed');
    assert.match(job.result,/não está aprovada/);
    assert.deepEqual(job.files,[]);
    assert.equal(files.size,0);
    assert.deepEqual(unexpected,[]);
  }
  // Cancelar A funciona. O mesmo pedido atrasado não pode cancelar B, mesmo
  // se a pauta foi reenviada sem alteração da revisão.
  const first='2026-01-01T00:00:00Z',second='2026-01-01T00:00:01Z';
  job={post:'teste',state:'queued',revision:v,due:first,files:images()};
  files.add(job.files[0]);
  const cancel=attempt=>send(v,'dono',{action:'cancel',attempt});
  assert.equal((await send(v,'dono',{action:'cancel'})).status,400);
  assert.equal((await cancel(first)).status,200);
  assert.equal(job.state,'canceled');
  assert.equal(files.size,0);
  assert.deepEqual(job.files,[]);
  job={...job,state:'queued',due:second,files:images()};
  files.add(job.files[0]);
  assert.equal((await cancel(first)).status,400);
  assert.equal(job.state,'queued');
  assert.ok(files.has(job.files[0]));
  assert.equal((await cancel(second)).status,200);
  assert.equal(files.size,0);
  await stale(draft.revision);
  await approve();
  await stale(v);
  const latest=await entry();
  await db.exec('set role service_role');
  assert.equal(await reserve(latest.revision),true);
  assert.equal(await reserve(latest.revision),false);
  await assert.rejects(db.exec("update ug_divulgacao set status='draft' where id='teste'"),/Envio ativo/);
  assert.deepEqual(await entry(),latest);

  // O trabalhador não recebeu confirmação da Meta e o Storage falhou. O
  // relógio também pode marcar uncertain sem que o trabalhador volte a rodar.
  const rev=latest.revision;
  job={post:'teste',state:'queued',manual:false,revision:rev,due:new Date().toISOString(),files:images()};
  const initialFiles=job.files;
  files.add(initialFiles[0]);
  storageError='failed';
  assert.equal((await run()).status,200);
  assert.equal(job.state,'uncertain');
  assert.deepEqual(job.files,initialFiles);
  assert.ok(files.has(initialFiles[0]));
  assert.equal(external.filter(path=>path.endsWith('/media_publish')).length,1);
  external.length=0;
  const clean=(data={},user='dono')=>send(rev,user,{action:'cleanupUncertain',attempt:job.due,...data});
  const before=structuredClone(job);
  assert.equal((await clean()).status,400);
  assert.deepEqual(job,before);
  storageError=null;
  const count=deletions.length;
  assert.equal((await clean({},'outra')).status,403);
  const guest=await handler(new Request('https://teste.invalid',{method:'POST',
    body:JSON.stringify({action:'cleanupUncertain',id:'teste',revision:rev,attempt:job.due})}));
  assert.equal(guest.status,403);
  ownerActive=false;
  assert.equal((await clean()).status,400);
  ownerActive=true;
  job.manual=true;
  assert.equal((await clean()).status,400);
  job.manual=false;
  for(const data of [{attempt:first},{attempt:null},{attempt:'inválida'},{id:'outra'},{revision:rev-1}])
    assert.equal((await clean(data)).status,400);
  for(const state of ['queued','running','sending','failed','sent','canceled']){
    job.state=state;
    assert.equal((await clean()).status,400);
  }
  job.state='uncertain';
  for(const invalid of [['../0.jpg'],[initialFiles[0]+'?x'],[...initialFiles,...images(2).slice(1)],images(21)]){
    job.files=invalid;
    const refused=await clean();
    assert.equal(refused.status,400);
    assert.ok(!(await refused.text()).includes(invalid[0]));
  }
  job.files=initialFiles;
  otherFiles=images();
  files.add(otherFiles[0]);
  job.files=otherFiles;
  assert.equal((await clean()).status,400);
  job.files=initialFiles;
  assert.equal(deletions.length,count);
  assert.deepEqual(job,before);
  assert.deepEqual(await (await clean({files:otherFiles})).json(),{ok:true});
  assert.deepEqual([...files],otherFiles);
  assert.deepEqual(job,{...before,files:[]});
  assert.deepEqual(await (await clean()).json(),{ok:true});
  assert.equal(deletions.length,count+1);

  await db.exec('reset role');
  const clockFiles=images(2);
  await db.query(`update ug_envios set state='sending',due=$1,updated=now()-interval '11 minutes',files=$2
    where post='teste'`,[first,clockFiles]);
  await db.exec('select private.ug_clock()');
  job=await one("select post,revision,state,due,updated,files,manual from ug_envios where post='teste'");
  job.due=job.due.toISOString();
  assert.equal(job.state,'uncertain');
  assert.deepEqual(job.files,clockFiles);
  clockFiles.forEach(file=>files.add(file));
  const clockTime=job.updated;
  for(const failure of ['partial','lost','list']){
    storageError=failure;
    assert.equal((await clean()).status,400);
    assert.deepEqual(job.files,clockFiles);
    assert.equal(job.updated,clockTime);
  }
  storageError=null;
  assert.deepEqual(await (await clean()).json(),{ok:true});
  assert.deepEqual(job.files,[]);
  assert.equal(job.updated,clockTime);
  assert.deepEqual([...files],otherFiles);

  // Entre DELETE e PATCH, a tentativa ou a lista mudou em outra aba.
  for(const patch of [{due:second},{revision:rev+1},{state:'sent'},{files:images()}]){
    job={post:'teste',state:'uncertain',manual:false,revision:rev,due:first,files:images()};
    files.add(job.files[0]);
    const changed={...job,...patch};
    afterDelete=()=>{job=structuredClone(changed)};
    assert.equal((await clean()).status,400);
    assert.deepEqual(job,changed);
    afterDelete=null;
  }
  assert.deepEqual([...files],otherFiles);
  assert.deepEqual(external,[],'A conferência não deve chamar a Meta nem enviar avisos');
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
  console.log('Instagram · revisão, aprovação, cancelamento, conflito de edição e limpeza da tentativa incerta OK');
}finally{
  globalThis.fetch=saved;
  delete globalThis.Deno;
  await db.close();
}
