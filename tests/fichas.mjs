// Dados fictícios. Sem conexão com a API de produção.
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {workChange} from '../fichas.js';

const {PGlite}=await import(pathToFileURL(process.argv[2]));
const db=new PGlite();
const sql=file=>readFileSync(new URL('../'+file+'.sql',import.meta.url),'utf8');
const one=async(q,p=[])=>(await db.query(q,p)).rows[0];
const get=async()=>(await one("select to_jsonb(w) as item from works w where id='obra'")).item;
const write=async({work_id,expected,changes})=>(await one(
  'select public.ug_update_work($1,$2,$3) as result',[work_id,expected,changes])).result;
try{
  for(const file of ['tests/servicos-locais','banco/01-estrutura','banco/02-funcoes','banco/03-regras'])await db.exec(sql(file));
  await db.exec(`insert into auth.users(id) values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
    insert into library_owner(owner_id) values('00000000-0000-0000-0000-000000000001');
    insert into works(id,kind,title,description,published,personal_note,rating,personal_mark,services,services_date)
    values ('obra','Anime','Obra','Descrição antiga',true,'Bom',5,'[0,3]',array['A','B'],'2026-01-01');`);
  const original=await get(),link='https://example.com';
  const stale=workChange(original,{...original,link});
  assert.deepEqual(stale.changes,{link});
  assert.deepEqual(workChange(original,{title:'Obra'},{title:'Obra'}).changes,{});
  await db.exec('set role anon');
  await assert.rejects(write(stale),e=>e.code==='42501');
  await db.exec("reset role;set role authenticated;set test.uid='00000000-0000-0000-0000-000000000002'");
  await assert.rejects(write(stale),e=>e.code==='42501');
  await db.exec("set test.uid='00000000-0000-0000-0000-000000000001'");
  await assert.rejects(write({work_id:'obra',expected:{},changes:{title:'Não pode'}}));
  await assert.rejects(write(workChange(original,{id:'troca'})));
  assert.equal((await write(workChange(original,{description:'Corrigida',published:false}))).ok,true);
  assert.deepEqual(await write(stale),{ok:true,published:false});
  assert.equal((await get()).description,'Corrigida');
  const draft=await get();
  const next=workChange(draft,{personal_note:'Excelente',personal_mark:null});
  assert.deepEqual(next.changes,{personal_note:'Excelente',personal_mark:null,rating:5});
  assert.equal((await write(next)).ok,true);
  assert.equal((await write(next)).ok,true);
  assert.equal((await write(workChange(draft,{rating:3}))).ok,false);
  assert.equal((await write(workChange(draft,{published:true}))).ok,false);
  assert.equal((await get()).published,false);
  const watch=workChange(draft,{services:['C'],services_date:'2026-01-02'});
  assert.deepEqual(watch.expected.services,['A','B']);
  assert.equal((await write(watch)).ok,true);
  assert.equal((await write(workChange(draft,{watch_url:link}))).ok,false);
  assert.equal((await write(workChange(original,{description:'Outra',cover:'foto'}))).ok,false);
  const latest=await get();
  assert.equal(latest.cover,'');
  assert.equal(latest.personal_note,'Excelente');
  assert.equal(latest.rating,5);
  assert.deepEqual(latest.services,['C']);
  assert.equal((await write(workChange(latest,{published:true}))).published,true);
  const discard=async previous=>(await one('select public.ug_discard_work($1,$2) ok',['obra',previous])).ok;
  assert.equal(await discard(await get()),false);
  await db.exec("update works set published=false where id='obra'");
  assert.equal(await discard(draft),false);
  // A resposta tardia da primeira aba atualiza a lista sem mudar a base da segunda.
  const works=[await get()],other=works[0];
  const source=readFileSync(new URL('../universo.js',import.meta.url),'utf8');
  const patch=vm.runInNewContext('('+source.slice(source.indexOf('async function patchWork'),source.indexOf('function errorText'))+')',
    {works,workChange,workConflict:'Conflito',request:(_url,_method,data)=>write(data)});
  await patch(other,{personal_note:'Privada',cover:'capa'});
  assert.equal(works[0].personal_note,'Privada');
  assert.equal(other.cover,'');
  await assert.rejects(patch(other,{published:true}),/Conflito/);
  await assert.rejects(patch(other,{personal_note:'Minha versão'}),/Conflito/);
  assert.equal((await get()).published,false);
  assert.equal(await discard(await get()),true);
  console.log('Fichas · alterações independentes, conflitos, revisão da publicação e permissões OK');
}finally{await db.close()}
