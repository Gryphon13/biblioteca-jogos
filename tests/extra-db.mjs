// Executar apenas em PGlite local. Os dois perfis e a imagem são fictícios.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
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
    console.log('Privacidade, publicação, conflito e destaque OK');
  }finally{await db.close()}
}
