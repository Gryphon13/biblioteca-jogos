// Executar apenas em PGlite local. Os dois perfis e a imagem são fictícios.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
if(!process.argv[2]?.endsWith('index.js'))throw Error('Informe o caminho do módulo PGlite (dist/index.js).');
if(process.argv[2]?.endsWith('index.js')){
  const {PGlite}=await import(pathToFileURL(process.argv[2]));
  const db=new PGlite();
  try{
    await db.exec(`create role anon;create role authenticated;create schema private;create schema auth;
    grant usage on schema auth,private to anon,authenticated;
    create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('app.uid',true),'')::uuid $$;
    create function private.is_library_owner(uuid) returns boolean language sql as $$select $1='00000000-0000-0000-0000-000000000001'::uuid$$;`);
    await db.exec(readFileSync(new URL('../grifo-extra.sql',import.meta.url),'utf8'));
    await db.exec(readFileSync(new URL('../extra-estado.sql',import.meta.url),'utf8'));
    const role=async n=>db.exec("reset role;set role "+(n?'authenticated':'anon')+";set app.uid='00000000-0000-0000-0000-00000000000"+n+"'");
    const change=async(action,id=null,rev=null)=>(await db.query('select public.ug_extra_edit($1,$2,$3,$4) as id',[action,id,rev,JSON.stringify({title:'teste',body:'texto',jpeg:'/9j/',alt:''})])).rows[0].id;
    const list=async()=>(await db.query('select * from ug_extra')).rows;
    await role(1);
    const a=await change('draft'),b=await change('draft');
    assert.equal((await list()).length,2);
    for(const n of [0,2]){
      await role(n);assert.deepEqual(await list(),[]);
      await assert.rejects(()=>change('publish',a,1));
      await assert.rejects(()=>change('draft'));
    }
    await role(1);
    await change('publish',a,1);await change('feature',a,2);
    await role(0);assert.deepEqual((await list()).map(r=>r.id),[a]);
    await role(1);
    await change('publish',b,1);
    await assert.rejects(()=>change('feature',b,1));
    assert.equal((await list()).find(r=>r.featured).id,a);
    await change('feature',b,2);
    await role(0);assert.equal((await list()).find(r=>r.featured).id,b);
    await role(1);await change('remove',b,3);
    await role(0);assert.equal((await list()).length,2);assert.ok((await list()).every(r=>!r.featured));
    await role(1);await change('feature',a,4);
    await assert.rejects(()=>change('delete',a,5));
    await assert.rejects(()=>change('unpublish',a,4));
    await role(2);await assert.rejects(()=>change('unpublish',a,5));
    await role(1);await change('unpublish',a,5);
    const draft=(await list()).find(r=>r.id===a);
    assert.ok(!draft.featured&&!draft.published_at&&draft.body==='texto'&&draft.jpeg==='/9j/');
    for(const n of [0,2]){
      await role(n);assert.deepEqual((await list()).map(r=>r.id),[b]);
      await assert.rejects(()=>change('delete',a,6));
    }
    await role(1);await assert.rejects(()=>change('delete',a,5));
    await change('delete',a,6);assert.deepEqual((await list()).map(r=>r.id),[b]);
    await db.exec(`reset role;
      create function private.ng_auto() returns trigger language plpgsql as $$begin raise exception 'Atalho indevido';end$$;
      create table ug_divulgacao(id text primary key,content jsonb,status text default 'draft',revision int default 1);
      create table ug_kit_email(post text,revision int,requested timestamptz);
      create table ug_story_email(like ug_kit_email);
      create table ug_envios(post text,revision int,state text,updated timestamptz,result text);`);
    await db.exec(readFileSync(new URL('../extra-divulgacao.sql',import.meta.url),'utf8'));
    await db.query("insert into ug_divulgacao(id,content) select 'post',jsonb_build_object('extraId',id,'extraStamp',updated_at) from ug_extra where id=$1",[b]);
    const story="insert into ug_story_email values('post',1,now())";
    await assert.rejects(()=>db.exec(story),/Aprove/);
    await db.exec("update ug_divulgacao set status='approved'");
    await db.exec(story);
    await db.exec("insert into ug_envios values('post',1,'queued',now(),null)");
    await role(1);await change('edit',b,4);await db.exec('reset role');
    const state=async()=>(await db.query("select status,state,content->>'extraStale' as stale from ug_divulgacao,ug_envios")).rows[0];
    assert.deepEqual(await state(),{status:'draft',state:'canceled',stale:'true'});
    await assert.rejects(()=>db.exec(story),/Aprove/);
    await assert.rejects(()=>db.exec("update ug_divulgacao set status='approved'"),/Revise/);
    await db.exec("update ug_divulgacao set content=content-'extraStale'||jsonb_build_object('extraStamp',(select updated_at from ug_extra))");
    await db.exec("update ug_divulgacao set status='approved'");
    await role(1);await change('unpublish',b,5);await db.exec('reset role');
    await assert.rejects(()=>db.exec("insert into ug_kit_email values('post',1,now())"),/Aprove/);
    assert.equal((await state()).stale,'true');
    console.log('Privacidade, publicação, conflito e destaque OK');
  }finally{await db.close()}
}
