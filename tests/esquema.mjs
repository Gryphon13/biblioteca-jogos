// Banco PostgreSQL local e descartável. As interfaces do provedor não saem do processo.
import assert from 'node:assert/strict';
import {restoredContent} from '../extra-post.js';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
if(!process.argv[2]?.endsWith('index.js'))throw Error('Informe o caminho do módulo PGlite (dist/index.js).');
if(process.argv[2]?.endsWith('index.js')){
 const {PGlite}=await import(pathToFileURL(process.argv[2]));
 const db=new PGlite();
 const run=async(s,label)=>{
   try{await db.exec(s)}catch(e){
     const pos=Number(e.position||0);
     console.error(label,e.message,e.detail,e.where,s.slice(Math.max(0,pos-95),pos+110));throw Error('Falha na instalação');
   }
 };
 const sql=file=>readFileSync(new URL('../banco/'+file+'.sql',import.meta.url),'utf8');
 const one=async query=>(await db.query(query)).rows[0];
 try{
  await run(readFileSync(new URL('./servicos-locais.sql',import.meta.url),'utf8'),'provedor local');
  for(const f of ['01-estrutura','02-funcoes','03-regras','04-agenda','05-inicial'])await run(sql(f),f);
  await run(sql('02-funcoes').replace('check_function_bodies = off','check_function_bodies = on'),'revalidação das funções');
  await run(sql('05-inicial'),'repetição segura');
  await run(readFileSync(new URL('./carta.sql',import.meta.url),'utf8'),'Carta · inscrições e bloqueio');
  const app="('private','public','ug_dispatch')";
  const count=async (from,n)=>assert.equal((await one('select count(*)::int as n from '+from)).n,n,from);
  await count('pg_tables where schemaname in '+app,62);
  await count('pg_tables where schemaname in '+app+' and not rowsecurity',0);
  await count('pg_views where schemaname in '+app,1);
  await count('pg_proc where pronamespace::regnamespace::text in '+app,121);
  await count('pg_policies',71);
  await count('pg_trigger where not tgisinternal and tgfoid in (select oid from pg_proc where pronamespace::regnamespace::text in '+app+')',34);
  await count('cron.job where not active',15);
  await count('public.ug_linkable',0);
  await count("storage.buckets where id='ug-posts' and not public and file_size_limit=2097152",1);
  await count("storage.buckets where id='covers' and public and file_size_limit=5242880",1);
  await count("public.ug_ig_access where status='pending' and sealed is null",2);
  await run("set role service_role;select public.ug_signals();reset role","monitor inicial");
  await run("set role anon;select * from public.game_cards; select * from public.ug_extra;reset role",'leitura pública');
  await run(`insert into auth.users(id) values('00000000-0000-0000-0000-000000000001');
    insert into library_owner(owner_id) select id from auth.users;
    set test.uid='00000000-0000-0000-0000-000000000001';
    set role authenticated;
    insert into games(owner_id,id,data) values(auth.uid(),'00000000-0000-0000-0000-000000000002',
      '{"id":"00000000-0000-0000-0000-000000000002","title":"Teste","notes":"privado"}');
    reset role;`,'cartão local');
  await count('public.games',1);
  for(const table of ['games','library_owner']){
    assert.equal((await one("select has_table_privilege('anon','public."+table+"','select,insert,update,delete,truncate,references,trigger,maintain') as ok")).ok,false);
  }
  await run("grant all on games,library_owner to anon;"+sql('revogar-anon')+"set test.uid='';set role anon;",'migração');
  for(const table of ['games','library_owner']){
    await assert.rejects(()=>db.query('select * from public.'+table),e=>e.code==='42501');
  }
  assert.deepEqual((await one('select data from game_cards')).data,{title:'Teste',id:'00000000-0000-0000-0000-000000000002'});
  await count('public.ug_linkable',1);
  await db.exec('reset role');
  await run(readFileSync(new URL('../grifo-nosso.sql',import.meta.url),'utf8'),'Grifo nosso');
  const definitions=async()=>JSON.stringify((await db.query(`select p.oid::regprocedure::text as signature,p.prosrc,p.proacl,p.prosecdef,p.proconfig from pg_proc p where proname in ('ng_prepare','ng_auto','watch_cards','ug_feed_report','ng_public_cards','ng_choice_valid','ug_agendar','ug_instagram_archive','ug_index_instagram','ug_publicado_no_app','ug_signals','ug_grifo_edit','ug_grifo_review','ug_update_work','ug_discard_work','ug_resolver_envio','ug_extra_check_material') order by 1,p.prosrc`)).rows);
  const installed177=await definitions();
  for(let n=0;n<2;n++)await run(sql('ug177-retorno'),'retorno ug177');
  const installed176=await definitions();
  assert.notEqual(installed176,installed177);
  for(let n=0;n<2;n++)await run(sql('ug176-retorno'),'retorno ug176');
  const finalFunctions=await definitions();
  await count("pg_proc where proname='ug_resolver_envio'",0);
  await run(sql('ug175-retorno'),'retorno ug175');
  const priorFunctions=await definitions();
  assert.notEqual(priorFunctions,finalFunctions);
  await run(sql('ug174-retorno'),'retorno ug174');
  for(let n=0;n<2;n++)await run(sql('ug174-instagram'),'reaplicação ug174');
  assert.equal(await definitions(),priorFunctions);
  for(let n=0;n<2;n++)await run(sql('ug175-instagram'),'reaplicação ug175');
  assert.equal(await definitions(),finalFunctions);
  for(let n=0;n<2;n++)await run(sql('ug176-instagram'),'reaplicação ug176');
  assert.equal(await definitions(),installed176);
  for(let n=0;n<2;n++)await run(sql('ug177-instagram'),'reaplicação ug177');
  assert.equal(await definitions(),installed177);
  const ownerId='00000000-0000-0000-0000-000000000001';
  await db.exec(`begin;set test.uid='${ownerId}';
    insert into ug_divulgacao(id,content,status,approved_at)
    select id,jsonb_build_object('headline','Fictícia','workId','game:teste'),'approved',now() from unnest(array['first','second','other']) id;
    insert into ug_envios(post,revision,state,due,updated,archive,collaboration)
    select id,revision,'uncertain','2024-12-31 23:56-03',now(),
      '{"version":3,"works":["game:teste","fora"],"thumb":"/9j/AAAA"}','pending' from ug_divulgacao;
    update ug_envios set state='sent',link='https://www.instagram.com/p/Teste123/' where post='other';
    set role anon`);
  const reject=async(sql,pattern)=>{
    await db.exec('savepoint refusal');
    await assert.rejects(()=>db.exec(sql),pattern);
    await db.exec('rollback to refusal;release refusal');
  };
  const decide=(id,answer,link='null',time="'2024-12-31 23:56-03'",rev=1)=>
    `select ug_resolver_envio('${id}',${rev},${time},${answer},${link}) as decision`;
  const url1="'https://www.instagram.com/reel/Outro123/'",yes=decide('first',true,url1),no=decide('second',false);
  await reject(yes,/permission denied/);
  await db.exec("set role authenticated;set test.uid='00000000-0000-0000-0000-000000000009'");
  await reject(yes,/restrito/);
  await db.exec(`set test.uid='${ownerId}'`);
  for(const bad of [decide('first',true,url1,'now()'),decide('first',true,url1,'null'),decide('first',true,url1,undefined,2),decide('other',false),decide('first','null')])await reject(bad,/Registro alterado/);
  for(const link of ['null',"'https://example.org/p/Outro123/'"])await reject(decide('first',true,link),/link do post/);
  await reject(decide('first',true,"'https://www.instagram.com/reel/Teste123/'"),/histórico/);
  await reject(no,/dez minutos/);
  await db.exec("reset role;update ug_envios set files=array['foto'] where post='first'");
  await reject(yes,/limpeza/);
  await db.exec("update ug_envios set files='{}',updated=now()-interval '10 minutes';set role authenticated");
  assert.equal((await one(yes)).decision,'sent');
  await reject(yes,/Registro alterado/);
  await reject(decide('first',false),/Registro alterado/);
  await db.exec('reset role');
  assert.deepEqual(await one("select archive,collaboration,manual,due=updated as same from ug_envios where post='first'"),
    {archive:{version:3,works:['game:teste','fora'],thumb:'/9j/AAAA'},collaboration:'pending',manual:false,same:true});
  assert.equal((await one("select published::text from ug_instagram_archive() where url like '%Outro123/'")).published,'2024-12-31');
  await reject("select ug_index_instagram('first',1,3,'https://www.instagram.com/reel/Teste123/','{}',null,'2024-12-31 23:56-03')",/histórico/);
  await reject("select ug_index_instagram('first',1,3,null,null,'','2024-12-31 23:56-03')",/já tem miniatura/);
  assert.equal((await one(no)).decision,'canceled');
  await reject(no,/Registro alterado/);
  await db.exec(`update ug_divulgacao set content='{"headline":"Mudou"}' where id='second';
    update ug_divulgacao set status='approved' where id='second';
    select ug_agendar('second',revision,now(),array['nova']) from ug_divulgacao where id='second';`);
  await count("ug_envios where post='second' and state='queued' and archive='{\"works\":[]}'::jsonb",1);
  await db.exec("update ug_envios set state='uncertain' where post='second'");
  await reject(decide('second',true,url1,undefined,3),/Registro alterado/);
  await db.exec('rollback');
  await db.exec(`begin;set test.uid='${ownerId}';
    insert into ug_divulgacao(id,content,status,approved_at)
    values('teste','{"headline":"Teste","workId":"game:teste","montage":true,"items":[{},{"scene":"cp:retirado:2"}]}','approved',now());
    select ug_feed_manual('teste',1,'https://www.instagram.com/p/Test123/','solo');
    insert into cp_articles(id,status,content) values('retirado','published','{"title":"Teste","original":"Exemplo"}');
    update cp_articles set status='archived' where id='retirado';`);
  await reject("select ug_index_instagram('teste',1,0,null,null,'/9j/AAAA',now())",/original mudou/);
  const missing={scene:'cp:retirado:2'},own={scene:'data:image/jpeg;base64,/9j/AAAA'};
  for(const [id,cover,allowed] of [
    ['propria',{albumCover:own,items:[missing]},true],
    ['propria-montagem',{albumCover:own,montage:true,items:[missing]},true],
    ['ensaio-capa',{albumCover:missing,items:[own]},false],
    ['primeira-foto',{items:[{},missing]},false],
    ['segunda-foto',{items:[own,missing]},true],
    ['ranking-foto',{rankingVersion:1,layout:'custom',coverPhoto:own.scene,items:[missing,own]},true],
    ['ranking-ensaio',{rankingVersion:1,layout:'custom',coverPhoto:missing.scene,items:[own,own]},false],
    ['ranking-unico',{rankingVersion:1,layout:'single',single:1,items:[missing,own]},true],
    ['ranking-pergunta',{rankingVersion:1,layout:'single',single:2,items:[own,missing,{question:true,scene:'tipo:pergunta'}]},false],
    ['ranking-retirado',{rankingVersion:1,layout:'single',single:1,items:[own,missing]},false],
    ['ranking-mosaico',{rankingVersion:1,layout:'mosaic',coverPhoto:own.scene,items:[own,missing]},false]
  ]){
    await db.query("insert into ug_divulgacao(id,content,status,approved_at) values($1,$2,'approved',now())",[id,JSON.stringify({headline:id,...cover})]);
    await db.exec(`select ug_feed_manual('${id}',1,null,'solo')`);
    const change=`select ug_index_instagram('${id}',1,0,null,'{}','/9j/AAAA',now()) as version`;
    if(allowed)assert.equal((await one(change)).version,1,id);
    else await reject(change,/original mudou/);
  }
  await db.exec("select ug_index_instagram('teste',1,0,null,null,'',now())");
  await count("ug_envios where archive->>'reviewWorks'='true' and archive->>'noThumb'='true'",1);
  await db.exec("select ug_index_instagram('teste',1,1,null,array['game:teste'],null,now())");
  await count("ug_envios where not archive ? 'reviewWorks' and archive->>'noThumb'='true'",1);
  // Mesmo se uma aba da ug176 reenviar a capa ao salvar as fichas, preservar a dispensa.
  await db.exec(`update cp_articles set status='published' where id='retirado';
    select ug_index_instagram('teste',1,2,'https://www.instagram.com/p/Novo123/',array['game:teste'],'/9j/AAAA',now())`);
  await count("ug_envios where post='teste' and link like '%Novo123/' and archive->>'noThumb'='true' and not archive ? 'thumb'",1);
  await db.exec("select ug_index_instagram('teste',1,3,null,null,'/9j/BBBB',now())");
  await count("ug_envios where post='teste' and not archive ? 'noThumb' and archive->>'thumb'='/9j/BBBB'",1);
  await count("ug_instagram_archive() where related->0->>'id'='game:teste'",1);
  await db.exec("rollback");
  await db.exec(`begin;set test.uid='${ownerId}';
    insert into ug_extra(title,body,jpeg,published_at,updated_at) values('Teste','Texto','/9j/',now(),now()-interval '1 day');
    insert into ug_divulgacao(id,content,status,approved_at)
    select 'foto',jsonb_build_object('headline','Teste','extraId',id,'extraStamp',updated_at),'approved',now() from ug_extra;
    select ug_agendar('foto',1,now(),array['teste.jpg']);
    savepoint em_curso;
    update ug_envios set state='sending' where post='foto';
    -- Simular a perda da referência sem disparar a proteção da edição do Extra.
    update ug_extra set id=gen_random_uuid();`);
  await reject("update ug_envios set state='sent' where post='foto'",/Revise o material/);
  await db.exec(`rollback to em_curso;
    update ug_envios set state='uncertain',files='{}' where post='foto';
    update ug_extra set jpeg='/9j/CCCC',updated_at=now();
    savepoint extra;`);
  for(const state of ['failed','canceled']){
    await db.exec(`update ug_envios set state='${state}' where post='foto'`);
    await reject("update ug_envios set state='sent' where post='foto'",/Revise o material/);
    await db.exec('rollback to extra');
  }
  await db.exec("select ug_resolver_envio('foto',1,now(),true,'https://www.instagram.com/p/Test123/')");
  await reject("select ug_index_instagram('foto',1,0,null,null,'/9j/AAAA',now())",/original mudou/);
  await db.exec('rollback');
  await db.exec(`begin;set test.uid='${ownerId}';
    insert into ug_extra(title,body,jpeg,published_at,updated_at) values('Teste','Texto','/9j/',now(),now()-interval '1 day');
    insert into ug_divulgacao(id,content,status,approved_at)
    select 'foto',jsonb_build_object('headline','Teste','extraId',id,'extraStamp',updated_at),'approved',now() from ug_extra;
    select ug_agendar('foto',1,now(),array['teste.jpg']);
    update ug_envios set state='uncertain',files='{}' where post='foto';
    update ug_envios set updated=now()-interval '1 day' where post='foto';
    update ug_extra set published_at=null;
    select ug_resolver_envio('foto',1,now(),false);`);
  await count("ug_divulgacao where id='foto' and status='draft' and content->>'extraStale'='true'",1);
  await db.exec("update ug_divulgacao set content=content||jsonb_build_object('headline','Outro') where id='foto'; rollback");
  console.log('UG-057 e UG-058 · confirmação, cancelamento, fichas, capas, dispensa e Extra alterado OK');

  await db.exec(`begin;set test.uid='00000000-0000-0000-0000-000000000001';
    insert into ug_divulgacao(id,content,status,approved_at) values('teste','{"headline":"Teste","workId":"privada"}','approved',now());
    select ug_agendar('teste',1,now(),array['foto']);
    update ug_envios set state='canceled' where post='teste';
    select ug_agendar('teste',1,now()+interval '1 minute',array['nova']);
    savepoint delayed`);
  await assert.rejects(()=>db.exec("select ug_index_instagram('teste',1,0,null,'{}','/9j/AAAA',now())"),/alterado/);
  await db.exec('rollback to delayed');
  await assert.rejects(()=>db.exec("select ug_index_instagram('teste',1,0,null,'{}','/9j/AAAA')"),/alterado/);
  await db.exec(`rollback to delayed; update ug_envios set state='sent',link='https://www.instagram.com/p/Teste123/',archive=null where post='teste';
    select ug_index_instagram('teste',1,0,'https://www.instagram.com/p/Outra123/',array['privada'],null,now()+interval '1 minute');
    rollback`);
  await db.exec(`begin;set test.uid='00000000-0000-0000-0000-000000000001';
    insert into ug_extra(title,body,jpeg,published_at) values('Teste','Texto','/9j/',now());
    insert into ug_divulgacao(id,content,status,approved_at)
      select 'foto',jsonb_build_object('headline','Teste','extraId',id,'extraStamp',updated_at),'approved',now() from ug_extra;
    select ug_feed_manual('foto',1,'https://www.instagram.com/p/Foto123/','solo');
    select ug_index_instagram('foto',1,0,null,'{}','/9j/AAAA',now());
    update ug_extra set published_at=null,jpeg='/9j/BBBB';
    savepoint privada`);
  await assert.rejects(()=>db.exec("select ug_index_instagram('foto',1,1,null,'{}','/9j/BBBB',now())"),/original mudou/);
  await db.exec("rollback to privada; select ug_index_instagram('foto',1,1,'https://www.instagram.com/p/Nova123/','{}',null,now());set role anon");
  assert.equal((await one("select thumb from ug_instagram_archive(array['https://www.instagram.com/p/Nova123/'])")).thumb,'/9j/AAAA');
  await db.exec("rollback");
  for(const state of ['failed','canceled'])for(const manual of [true,false]){
    await db.exec(`begin;set test.uid='00000000-0000-0000-0000-000000000001';
      insert into ug_divulgacao(id,content,status,approved_at) values('teste','{"headline":"Anterior"}','approved',now());
      select ug_agendar('teste',1,now(),array['foto']);
      select ug_index_instagram('teste',1,0,null,array['game:teste'],'/9j/AAAA',now());
      update ug_envios set state='${state}' where post='teste';
      update ug_divulgacao set content='{"headline":"Novo"}' where id='teste';
      update ug_divulgacao set status='approved' where id='teste';`);
    const url="'https://www.instagram.com/p/Teste123/'";
    await db.exec(manual?`select ug_feed_manual('teste',3,${url},'solo')`:"select ug_agendar('teste',3,now(),array['foto2'])");
    await count("ug_envios where post='teste' and revision=3 and archive='{\"works\":[]}'::jsonb",1);
    await db.exec("select ug_index_instagram('teste',3,0,null,'{}','/9j/BBBB',now())");
    if(!manual)await db.exec(`update ug_envios set state='sent',link=${url} where post='teste'`);
    assert.deepEqual(await one(`select title,thumb from ug_instagram_archive(array[${url}])`),{title:'Novo',thumb:'/9j/BBBB'});
    await count("ug_instagram_archive() where related='[]'::jsonb",1);
    await db.exec("insert into ug_divulgacao(id,content) values('outro','{}'); savepoint duplicado");
    await assert.rejects(()=>db.exec("select ug_feed_manual('outro',1,'https://www.instagram.com/reel/Teste123/','solo')"),/histórico/);
    await db.exec('rollback to duplicado');
    await count("ug_divulgacao where id='outro' and status='draft'",1);
    await db.exec('rollback');
  }
  await db.exec(`begin;
    insert into ug_divulgacao(id,content,status,approved_at)
    select id,jsonb_build_object('headline',id,'kind','Quadro','storyOnly',id='story','caption','privada'),
      case when id='draft' then 'draft' else 'approved' end,now()
    from unnest(array['post','story','draft','oldrev','nolink','queue','reel']) id;
    insert into ug_envios(post,revision,state,due,link)
    select id,case when id='oldrev' then 9 else revision end,case when id='queue' then 'queued' else 'sent' end,now(),
      case when id='nolink' then null when id='reel' then 'https://www.instagram.com/reel/Test123/' else 'https://www.instagram.com/p/Test_'||id||'/' end
    from ug_divulgacao;
    update ug_envios set archive='{"thumb":"/9j/privado"}' where post in ('queue','draft');
    set role authenticated;`);
  const indexPost="select public.ug_index_instagram('post',1,0,null,array['game:teste'],'/9j/abcd',now()) as version";
  await db.exec('savepoint denied');
  await assert.rejects(()=>db.query(indexPost),/restrito/);
  await db.exec("rollback to denied; set test.uid='00000000-0000-0000-0000-000000000001'");
  assert.equal((await one(indexPost)).version,1);
  await db.exec('savepoint old');
  await assert.rejects(()=>db.query(indexPost),/alterado/);
  await db.exec('rollback to old;set role anon');
  await count('ug_instagram_archive()',2);
  await count("ug_instagram_archive(array['https://www.instagram.com/p/Test_draft/','https://www.instagram.com/p/Test_queue/'])",0);
  await count("ug_instagram_archive(array_fill('https://www.instagram.com/p/Test_post/'::text,array[2,14]))",0);
  const result=await one("select * from ug_instagram_archive() where title='post'");
  assert.equal(result.thumb,null);
  assert.equal(result.related[0].id,'game:teste');
  assert.doesNotMatch(JSON.stringify(result),/privad/);
  assert.equal((await one("select thumb from ug_instagram_archive(array['https://www.instagram.com/p/Test_post/'])")).thumb,'/9j/abcd');
  await db.exec(`reset role;savepoint repeated;
    update ug_envios set link='https://www.instagram.com/reel/Test_post/',updated=now()+interval '1 min' where post='reel';
    set role anon`);
  await count('ug_instagram_archive()',1);
  await count("ug_instagram_archive(array['https://www.instagram.com/p/Test_post/'])",0);
  await db.exec("rollback to repeated;delete from games;set role anon");
  await count("ug_instagram_archive() where related<>'[]'::jsonb",0);
  await db.exec("set role authenticated;select ug_index_instagram('post',1,1,'https://www.instagram.com/p/Novo1/',array['game:teste'],null,now());savepoint semobra");
  await assert.rejects(()=>db.exec("select ug_index_instagram('post',1,2,null,array['oculta'],null,now())"),/indisponível/);
  await db.exec("rollback to semobra;set role anon");
  await count("ug_instagram_archive() where url like '%/Novo1/' and related='[]'::jsonb",1);
  await db.exec(`reset role;insert into games(owner_id,id,data) values(auth.uid(),'00000000-0000-0000-0000-000000000002','{"id":"00000000-0000-0000-0000-000000000002","title":"Teste"}');set role anon`);
  await count("ug_instagram_archive() where related->0->>'id'='game:teste'",1);
  await db.exec('rollback');
  console.log('Instagram · apenas Feed aprovado, com envio, link e revisão atual. Sigilo, conflito, retirada e retorno OK');
  await run(sql('ug171-retorno'),'retorno ug171');
  await count("cron.job where jobname='ug-monitor' and schedule='36 * * * *' and not active",1);
  for(let n=0;n<2;n++)await run(sql('ug171-capa'),'reaplicação ug171');
  await count("cron.job where jobname in ('ug-pauta','contraponto-resumo-semanal') and schedule like '0 17 %' and not active",2);
  await count("cron.job where jobname='ug-monitor' and schedule='0 * * * *' and not active",1);
  await run(readFileSync(new URL('./ug171.sql',import.meta.url),'utf8'),'prazos privados da capa');
  await db.exec('set role anon');
  console.log('Capa · prazos, sigilo, troca, reordenação e reserva única OK');
  await assert.rejects(()=>db.query('select * from private.ug_extra_counts'),e=>e.code==='42501');
  const extra='00000000-0000-0000-0000-000000000003';
  await run(`reset role;
    set request.headers='{"origin":"https://www.universogryphon.com.br","user-agent":"Navegador"}';
    insert into public.ug_extra(id,title,body,jpeg,published_at) values('${extra}','Extra teste','Teste','/9j/',now());
    insert into public.ug_extra(id,title) values('00000000-0000-0000-0000-000000000004','Rascunho');
    insert into private.ug_wa_groups(code,name) values('abcdef123456','Grupo local');
    set role anon;
    select public.ug_extra_count('${extra}','whatsapp','owner','abcdef123456','arrival');
    select public.ug_extra_count('${extra}','whatsapp','owner','abcdef123456','reading');
    select public.ug_extra_count('${extra}','instagram','reader',null,'arrival');
    select public.ug_extra_count('${extra}','invalida','reader',null,'arrival');
    select public.ug_extra_count('00000000-0000-0000-0000-000000000004','direto','unmarked',null,'view');
    select public.ug_count('extras','qr','pt');
    set test.uid='00000000-0000-0000-0000-000000000001';
    set role authenticated;
    select public.ug_extra_count('${extra}','direto','unmarked',null,'view');`,'audiência do Extra');
  const report=(await one('select public.ug_dashboard(7) as r')).r;
  assert.equal(report.extras.length,2);
  assert.deepEqual(report.extras.find(r=>r.channel==='owner'),{id:extra,title:'Extra teste',views:1,readings:1,arrivals:1,source:'whatsapp',channel:'owner',group_name:'Grupo local'});
  assert.ok(report.totals.some(r=>r.bucket==='extras'));
  await run('reset role','fim');
  await count("private.ug_share_counts where category='extra'",2);
  await count('private.ug_wa_counts',1);
  await run(readFileSync(new URL('../previas-encadeadas.sql',import.meta.url),'utf8'),'Prévias e atalhos');
  await run('delete from ug_dispatch.preview_queue; delete from ug_dispatch.cards_queue','isolar filas');
  await run("set role authenticated","dono");
  const saveGrifo=async(action,id=null,version=null,title='Texto')=>(await db.query("select public.ug_grifo_edit($1,$2,$3,$4) id",[action,id,version,JSON.stringify({headline:title,caption:"não publicar",albumCover:{scene:"data:image/jpeg;base64,/9j/"},items:[{title,line:"Texto",scene:"data:image/jpeg;base64,/9j/"}]})])).rows[0].id;
  const repeated='00000000-0000-4000-8000-000000000024';
  assert.equal(await saveGrifo('save',repeated),repeated);
  assert.equal(await saveGrifo('save',repeated),repeated);
  await assert.rejects(()=>saveGrifo('save',repeated,null,'Outro'));
  await saveGrifo('delete',repeated,1);
  const g1=await saveGrifo('save'),g2=await saveGrifo('save');
  await run('reset role','filas privadas');
  await count('ug_dispatch.preview_queue',0);
  await count('ug_dispatch.cards_queue',0);
  await db.exec('reset role;set role anon');
  await count('ug_grifos',0);
  await assert.rejects(()=>one('select * from ug_grifo_desk'));
  await assert.rejects(()=>saveGrifo('publish',g1,1));
  await db.exec("reset role;set role authenticated;set test.uid='00000000-0000-0000-0000-000000000009'");
  await count('ug_grifo_desk',0);
  await assert.rejects(()=>saveGrifo('publish',g1,1));
  await db.exec("set test.uid='00000000-0000-0000-0000-000000000001'");
  await saveGrifo('feature',g1,1);
  await run('reset role','página pública');
  await count('ug_dispatch.preview_queue',1);
  await count('ug_dispatch.cards_queue',0);
  await run('delete from ug_dispatch.preview_queue;select ug_dispatch.refresh_cards();','pedido aceito');
  await count("ug_dispatch.cards_queue where changed>clock_timestamp()+interval '80 seconds'",1);
  await run('set role authenticated','dono');
  await db.query("insert into public.ug_divulgacao(id,content) values('teste-grifo',$1)",[JSON.stringify({grifoId:g1,grifoRevision:1,headline:'Teste privado',section:'#escolhas/'+g1})]);
  await count("ug_links where origin='post:teste-grifo'",0);
  await db.exec("update public.ug_divulgacao set status='approved' where id='teste-grifo'");
  const before=await one("select revision,approved_at from ug_divulgacao where id='teste-grifo'");
  await db.exec(`update ug_divulgacao set content=content||'{"reminderAt":"2026-12-30T18:00:00Z"}' where id='teste-grifo'`);
  assert.deepEqual(await one("select revision,approved_at from ug_divulgacao where id='teste-grifo' and status='approved'"),before);
  // Editar o original depois de começar o envio não pode impedir a confirmação.
  const sendGrifo=`select ug_agendar('teste-grifo',${before.revision},now(),array['arte.jpg'])`;
  for(const state of ['queued','running','sending','uncertain']){
    await db.exec(`begin;reset role;set role service_role;
      insert into ug_divulgacao(id,content,status,approved_at)
      select 'outro-grifo',content,'approved',now() from ug_divulgacao where id='teste-grifo';
      ${sendGrifo};
      update ug_envios set state='${state==='uncertain'?'sending':state}' where post='teste-grifo';
      set role authenticated;`);
    await saveGrifo('save',g1,1,'Revisão durante o envio');
    await db.exec("set role service_role");
    if(state==='uncertain')await db.exec("update ug_envios set state='uncertain',files='{}' where post='teste-grifo'");
    const confirm=(other='')=>`update ug_envios set state='sent'${other} where post='teste-grifo'`;
    if(state==='queued'||state==='running'){
      await reject("update ug_envios set state='sending' where post='teste-grifo'",/Revise a edição/);
      await reject(confirm(),/Revise a edição/);
    }else{
      for(const change of ["post='outro-grifo'","revision=revision+1","due=due+interval '1 second'","manual=true"]){
        await reject(confirm(', '+change),/Revise a edição/);
      }
      if(state==='sending')await db.exec(confirm(", link="+url1));
      else{
        await db.exec('set role authenticated');
        assert.equal((await one(decide('teste-grifo',true,url1,'now()',before.revision))).decision,'sent');
      }
      await count(`ug_envios where post='teste-grifo' and state='sent' and revision=${before.revision} and due=now() and link=${url1} and not manual`,1);
      await count("ug_grifo_desk where revision=2 and content->>'headline'='Revisão durante o envio'",1);
    }
    await db.exec('rollback');
  }
  await saveGrifo('save',g1,1,'Revisão');
  await assert.rejects(()=>db.exec("update public.ug_divulgacao set status='approved' where id='teste-grifo'"));
  await assert.rejects(()=>saveGrifo('feature',g1,1));
  await db.exec('begin; reset role;set role service_role');
  await reject(sendGrifo,/Revise a edição/);
  for(const status of ['approved','draft']){
    if(status==='draft')await db.exec("update ug_divulgacao set status='draft' where id='teste-grifo'");
    const rev=(await one("select revision from ug_divulgacao where id='teste-grifo'")).revision;
    const manual=()=>one(`select public.ug_feed_manual('teste-grifo',${rev},null,'solo') as v`);
    assert.equal((await manual()).v,rev);
    await count("ug_envios where post='teste-grifo' and manual and state='sent'",1);
    assert.equal((await manual()).v,null);
    await db.exec("delete from ug_envios where post='teste-grifo'");
  }
  await db.exec('rollback');
  await count('ug_grifo_history',1);
  await saveGrifo('feature',g2,1);
  await count('ug_grifos where featured',1);
  await db.exec("reset role;set role anon");
  assert.equal((await one("select count(*)::int n from ug_grifo_reader where headline='Texto' and items::text not like '%scene%'")).n,2);
  await count("ug_grifos where content ? 'caption'",0);
  await db.exec("reset role;set role authenticated");
  await assert.rejects(()=>saveGrifo('delete',g1,2));
  await saveGrifo('remove',g2,1);
  await count('ug_grifos where featured',0);
  await saveGrifo('withdraw',g1,2);await saveGrifo('delete',g1,2);
  await count('ug_grifo_history',0);
  await count('ug_grifos',1);
  // Uma edição feita enquanto a divulgação estava arquivada exige nova revisão.
  await db.exec(`insert into ug_divulgacao(id,content)
    select 'teste-extra',jsonb_build_object('extraId',id,'extraStamp',updated_at,'headline',title,'section','#extras/'||id) from ug_extra where id='${extra}';
    update ug_divulgacao set status='archived' where id='teste-extra';
    select ug_extra_edit('edit','${extra}',1,'{"title":"Texto novo","body":"Teste","jpeg":"/9j/","alt":""}');`);
  const archived=await one("select status,content from ug_divulgacao where id='teste-extra'");
  const source=await one(`select id,updated_at,published_at from ug_extra where id='${extra}'`);
  await assert.rejects(()=>db.exec("update ug_divulgacao set status='draft' where id='teste-extra'"),/Revise/);
  await db.query("update ug_divulgacao set status='draft',content=$1 where id='teste-extra'",[JSON.stringify(restoredContent(archived,'draft',source))]);
  await count("ug_divulgacao where id='teste-extra' and status='draft' and content->>'extraStale'='true'",1);
  await assert.rejects(()=>db.exec("update ug_divulgacao set status='approved' where id='teste-extra'"),/Revise/);
  // O gatilho cria o atalho antes da aprovação. Nem o título nem a edição
  // do cartão podem ser lidos pela rotina pública nesse intervalo.
  await db.exec(`reset role;
    insert into ug_divulgacao(id,content) values('pre-publicacao','{"headline":"Título reservado","section":"#biblioteca"}');
    insert into ug_preview_cards(code,heading) select slug,'Título alternativo' from ug_links where origin='post:pre-publicacao';
    insert into ug_links(slug,title,target) values ('link-manual','Atalho independente','#biblioteca');`);
  await count("ug_preview_cards where heading='Título alternativo'",1);
  async function checkCards(visible){
    await db.exec("set role anon");
    const cards=(await one("select public.ng_public_cards() as cards")).cards;
    await db.exec("reset role");
    assert.ok(cards.links.some(x=>x.slug==='link-manual'));
    assert.equal(cards.links.some(x=>x.title==='Título reservado'),visible);
    assert.equal(JSON.stringify(cards.edits).includes('Título alternativo'),visible);
  }
  await checkCards(false);
  await db.exec('begin');
  await run(sql('ug164-cartoes'),'atualização dos cartões públicos');
  await checkCards(false);
  await db.exec('rollback');
  await db.exec("update ug_divulgacao set status='approved' where id='pre-publicacao'");
  await checkCards(true);
  await db.exec("update ug_divulgacao set status='draft' where id='pre-publicacao'");
  await checkCards(false);
  await db.exec("update ug_divulgacao set status='archived' where id='pre-publicacao'");
  await checkCards(false);
  async function withdrawal(){
    const pending=[];
    for(const action of ["update ug_divulgacao set status='archived'", "delete from ug_divulgacao"]){
      await db.exec(`update ug_divulgacao set status='approved' where id='pre-publicacao';`);
      await checkCards(true);
      await db.exec(`delete from ug_dispatch.cards_queue; ${action} where id='pre-publicacao'`);
      await checkCards(false);
      pending.push((await one('select count(*)::int as n from ug_dispatch.cards_queue')).n);
    }
    return pending;
  }
  await db.exec('begin; savepoint test_withdrawal');
  assert.deepEqual(await withdrawal(),[1,1],'pedidos ao arquivar e ao apagar');
  await db.exec('rollback to test_withdrawal');
  await run(sql('ug165-retorno'),'retorno à ug164');
  await db.exec('savepoint test_old');
  assert.deepEqual(await withdrawal(),[0,0],'ug164 sem os dois pedidos');
  await db.exec('rollback to test_old');
  await run(sql('20261228001144_ug165_sincronizar_cartoes'),'atualizar da ug164 para a ug165');
  assert.deepEqual(await withdrawal(),[1,1],'retiradas após migração');
  await db.exec('rollback'); // Retomar a versão instalada dos gatilhos.
  // Pausar um atalho não transforma o título da pauta em título personalizado.
  async function revisedCards(){
    await db.exec(`insert into ug_divulgacao(id,content)
      select x,jsonb_build_object('headline','Rascunho '||x,'section','#biblioteca')
      from unnest(array['pausa','manual','invalida']) as x;
      update ug_links set active=false where origin='post:pausa';
      update ug_links set active=true where origin='post:pausa';
      update ug_links set title='Nome escolhido',target='#mesa' where origin='post:manual';
      update ug_divulgacao set content=jsonb_build_object('headline','Final '||id,
        'section',case when id='invalida' then '#ausente' else '#livros' end)
        where id in ('pausa','manual','invalida');
      update ug_divulgacao set status='approved' where id in ('pausa','manual','invalida');
      set role anon;`);
    const {links}=await one("select public.ng_public_cards()->'links' as links");
    await db.exec('reset role');
    assert.ok(!links.some(l=>l.title.startsWith('Rascunho ')), 'título jamais aprovado');
    assert.ok(links.some(l=>l.title==='Final pausa' && l.target==='#livros'));
    assert.ok(links.some(l=>l.title==='Nome escolhido' && l.target==='#mesa'));
    await db.exec(`insert into cp_articles(id,status,content) values('exemplo','published','{"title":"Teste","original":"Exemplo"}');
      insert into ug_divulgacao(id,content) values ('oculta','{"headline":"Reservado","section":"#contraponto/ler/exemplo"}');
      update ug_links set active=false where origin='post:oculta';
      update ug_links set active=true where origin='post:oculta';
      update cp_articles set status='draft' where id='exemplo';
      update ug_divulgacao set content='{"headline":"Atual","section":"#livros"}' where id='oculta';
      update ug_divulgacao set status='approved' where id='oculta';
      update cp_articles set status='published' where id='exemplo';`);
    await count("ug_links where origin='post:oculta' and title='Atual' and target='#livros'",1);
    await db.exec(`update ug_divulgacao set content=content||'{"section":"#ausente"}' where id='pausa';
      delete from ug_dispatch.cards_queue;
      update ug_divulgacao set status='approved' where id='pausa';`);
    await count('ug_dispatch.cards_queue',1);
    await db.exec(`update ug_divulgacao set content=content||'{"section":"#mesa"}' where id='pausa'`);
    await count("ug_links where origin='post:pausa' and target='#mesa'",1);
  }
  await revisedCards();
  await db.exec(`reset role;
    update auth.users set email='owner@example.invalid',email_confirmed_at=now();
    set test.uid='00000000-0000-0000-0000-000000000001';
    insert into contributions(entry,target,title,kind,message) values ('suggestion','exemplo','Exemplo','Livro','Sugestão pendente');
    insert into cp_comments(article,message) values('exemplo','Comentário de teste');
    insert into cp_images(article,position,jpeg) values('exemplo',0,'foto');
    insert into ug_preview_cards(code,heading) select slug,'Personalizado' from ug_links where origin='cp:exemplo';
    insert into ug_preview_cards(code,heading,generated_route) values('gerado','Gerado','#contraponto/ler/exemplo');
    insert into ug_preview_cards(code,heading) values('link-manual','Manual');
    reset test.uid;
    set role anon;`);
  await count('cp_comments',0);
  await count('contributions',0);
  await db.exec("reset role;set test.uid='00000000-0000-0000-0000-000000000009';set role authenticated");
  await count('contributions',0);
  await db.exec('reset role;reset test.uid;set role anon');
  await count('cp_images',1);
  const edits=async()=>Object.values((await one("select public.ng_public_cards()->'edits' as e")).e).map(c=>c.heading);
  for(const heading of ['Personalizado','Gerado','Manual'])assert.ok((await edits()).includes(heading));
  await db.exec("reset role;update cp_articles set status='draft' where id='exemplo';delete from ug_links where slug='link-manual'; set role anon");
  await count('cp_images',0);
  for(const heading of ['Personalizado','Gerado','Manual'])assert.ok(!(await edits()).includes(heading));
  await db.exec('reset role');
  await db.exec(`insert into works(id,title,kind,published,collected) values ('t1','Teste vol 1','Livro',true,true),('t2','Teste vol 2','Livro',true,true);
    insert into ug_links(slug,title,target) values ('manual-colisao','Atalho','#biblioteca');
    insert into ug_preview_cards(code,heading,generated_route) values ('manual-colisao','Ficha com atalho','#obra/t1');
    insert into picks(work_id,quote) values ('t1','Citação fictícia');
    insert into ug_preview_cards(code,heading,generated_route) select 'escolha','Histórica','#escolhas/'||id from picks where work_id='t1';
    insert into ug_preview_cards(code,heading,generated_route,generated_volumes) values('serie','Série','#obra/series:livro teste','{"t1":1,"t2":2}');
    set role anon`);
  for(const key of ['Histórica','Série','Ficha com atalho'])assert.ok((await edits()).includes(key));
  await db.exec("reset role;update works set published=false where id='t1';set role anon");
  for(const key of ['Histórica','Série','Ficha com atalho'])assert.ok(!(await edits()).includes(key));
  await db.exec("reset role");
  console.log('Cartões públicos OK · aprovação, volta ao rascunho, arquivo e link independente');
  console.log('Extra restaurado como rascunho, aprovação ainda bloqueada');
  console.log('Grifo nosso OK · isolamento, revisão, histórico, destaque, arquivo e retirada');
  const ug170=()=>run(readFileSync(new URL('./ug170.sql',import.meta.url),'utf8'),'Story, cartões e monitor');
  const triggers=async()=>(await db.query(`select pg_get_triggerdef(oid) as def from pg_trigger where tgname in ('ng_game_title','ng_game_copy','ng_watch','ng_status','ng_delete','ng_work_visibility','ng_work_delete') order by tgname`)).rows;
  const complete=await definitions();
  await run(sql('ug177-retorno'),'referência anterior à ug177');
  await run(sql('ug176-retorno'),'referência anterior à ug176');
  await run(sql('ug175-retorno'),'referência anterior à ug175');
  const installed=await definitions(),installedTriggers=await triggers();
  const archiveFns=source=>JSON.parse(source).filter(r=>/^ug_(agendar|publicado_no_app|index_instagram|instagram_archive)\(/.test(r.signature));
  assert.deepEqual(archiveFns(installed),archiveFns(priorFunctions));
  await ug170();
  await run(sql('ug170-retorno'),'retorno conservador ug170');
  await db.exec('drop trigger ng_game_title on public.game_cards;drop trigger ng_game_copy on public.game_cards;drop trigger ng_work_visibility on public.works;drop trigger ng_work_delete on public.works;');
  await run(sql('20261228001144_ug165_sincronizar_cartoes'),'gatilhos anteriores à ug170');
  await run(sql('ug168-cartoes'),'estado da ug168');
  const ug168=await definitions();
  await run(sql('ug167-retorno'),'retorno ug166');
  await db.exec('set role anon');
  for(const key of ['Histórica','Série','Gerado','Personalizado','Manual'])assert.ok(!(await edits()).includes(key));
  await db.exec("reset role");
  assert.ok(!(await one("select command from cron.job where jobname='ug-letter-expiry'")).command.includes('contact_quota'));
  await run(sql('20261228121952_ug167_acervo_e_alertas'),'incremental ug167');
  const ug167=await definitions();
  assert.notEqual(ug167,ug168);
  await run(sql('ug168-cartoes'),'incremental ug168');
  assert.equal(await definitions(),ug168);
  await db.exec("update works set published=true where id='t1';set role anon");
  assert.ok((await edits()).includes('Ficha com atalho'));
  await db.exec('reset role');
  await run(sql('ug168-retorno'),'retorno restritivo ug168');
  await db.exec('set role anon');
  assert.ok(!(await edits()).includes('Ficha com atalho'));
  await db.exec('reset role');
  for(let i=0;i<2;i++)await run(sql('ug168-cartoes'),'reaplicação ug168');
  assert.equal(await definitions(),ug168);
  await db.exec('set role anon');
  assert.ok((await edits()).includes('Ficha com atalho'));
  await db.exec('reset role');
  assert.ok((await one("select command from cron.job where jobname='ug-letter-expiry' and not active")).command.includes('contact_quota'));
  await run(sql('ug170-cartoes'),'migração ug170');
  assert.equal(await definitions(),installed);
  assert.deepEqual(await triggers(),installedTriggers);
  await ug170();
  await run(sql('ug170-retorno'),'retorno sem expor obras retiradas');
  assert.equal((await one("select to_regprocedure('ug_dispatch.watch_cards()') as fn")).fn,null);
  await count("pg_trigger where tgname='ng_watch'",0);
  await count("pg_trigger where tgname in ('ng_work_visibility','ng_work_delete','ng_game_title','ng_game_copy')",4);
  assert.ok((await one("select pg_get_functiondef('private.ng_public_cards()'::regprocedure) as def")).def.includes('workId'));
  for(let i=0;i<2;i++)await run(sql('ug170-cartoes'),'reaplicação ug170');
  assert.equal(await definitions(),installed);
  assert.deepEqual(await triggers(),installedTriggers);
  await ug170();
  await run(sql('ug175-instagram'),'atualização final');
  await run(sql('ug176-instagram'),'atualização final ug176');
  await run(sql('ug177-instagram'),'atualização final ug177');
  assert.equal(await definitions(),complete);
  console.log('Story, separação do Feed, retirada da obra e geração preventiva de cartões OK');
  console.log('PostgreSQL vazio OK · 62 tabelas, 1 view, 121 funções, 71 políticas, 34 gatilhos e 15 tarefas inativas');
 }finally{await db.close()}
}
