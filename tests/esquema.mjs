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
  await count('pg_tables where schemaname in '+app,61);
  await count('pg_tables where schemaname in '+app+' and not rowsecurity',0);
  await count('pg_views where schemaname in '+app,1);
  await count('pg_proc where pronamespace::regnamespace::text in '+app,108);
  await count('pg_policies',71);
  await count('pg_trigger where not tgisinternal and tgfoid in (select oid from pg_proc where pronamespace::regnamespace::text in '+app+')',26);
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
  await run(readFileSync(new URL('../grifo-nosso.sql',import.meta.url),'utf8'),'Grifo nosso');
  await run(readFileSync(new URL('../previas-encadeadas.sql',import.meta.url),'utf8'),'Prévias e atalhos');
  await run('delete from ug_dispatch.preview_queue; delete from ug_dispatch.cards_queue','isolar filas');
  await run("set role authenticated","dono");
  const saveGrifo=async(action,id=null,version=null,title='Texto')=>(await db.query("select public.ug_grifo_edit($1,$2,$3,$4) id",[action,id,version,JSON.stringify({headline:title,caption:"não publicar",albumCover:{scene:"data:image/jpeg;base64,/9j/"},items:[{title,line:"Texto",scene:"data:image/jpeg;base64,/9j/"}]})])).rows[0].id;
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
  await saveGrifo('save',g1,1,'Revisão');
  await assert.rejects(()=>db.exec("update public.ug_divulgacao set status='approved' where id='teste-grifo'"));
  await assert.rejects(()=>saveGrifo('feature',g1,1));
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
  await run(sql('ug164-cartoes'),'atualização dos cartões públicos');
  await checkCards(false);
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
  await db.exec('commit');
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
  console.log('Cartões públicos OK · aprovação, volta ao rascunho, arquivo e link independente');
  console.log('Extra restaurado como rascunho, aprovação ainda bloqueada');
  console.log('Grifo nosso OK · isolamento, revisão, histórico, destaque, arquivo e retirada');
  console.log('PostgreSQL vazio OK · 61 tabelas, 1 view, 108 funções, 71 políticas, 26 gatilhos e 15 tarefas inativas');
 }finally{await db.close()}
}
