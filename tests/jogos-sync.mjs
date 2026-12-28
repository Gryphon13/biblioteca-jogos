// Dados fictícios. Exercita o sincronizador, inclusive as respostas perdidas.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {mergePublic,readGames,syncGames,refreshRefused} from '../jogos-sync.js';
const then='2026-12-01T00:00:00.000Z',now='2026-12-02T00:00:00.000Z';
const old={id:'jogo',updatedAt:then,rating:2,notes:'antiga'};
const latest={...old,updatedAt:now,notes:'nova',rating:5};
const normalize=g=>({...g,notes:g.notes??''});
function fixture(count=1){
  const database=Array.from({length:count},(_,i)=>({...old,id:'jogo'+i}));
  database[count-1]={...old};
  const writes=[],reads=[];
  const api=async(path,options)=>{
    const url=new URL(path,'https://example.org');
    const param=k=>url.searchParams.get(k);
    if(!options.method){
      assert.equal(param('order'),'id');
      const start=Number(param('offset'));
      reads.push(start);
      return database.slice(start,start+Number(param('limit'))).map(g=>({id:g.id,data:{...g},updated_at:g.updatedAt}));
    }
    const patch=JSON.parse(options.body);
    writes.push(patch.data);
    const index=database.findIndex(g=>g.id===patch.data.id);
    if(index>=0){
      assert.equal(options.method,'PATCH');
      assert.equal(param('id'),'eq.'+patch.data.id);
      if(param('updated_at')!=='eq.'+database[index].updatedAt)return [];
      database[index]=patch.data;
    }else{
      assert.equal(options.method,'POST');
      assert.equal(patch.owner_id,'owner');
      database.push(patch.data);
    }
    return [{id:patch.data.id,updated_at:patch.updated_at}];
  };
  const state={api,database,owner:'owner',current:()=>true,games:[{...old}],conflicts:new Map(),pending:new Set(),versions:new Map(),normalize,writes,reads};
  return state;
}
for(const size of [1001,2000,2501]){
  const c=fixture(size);
  c.database[size-1]={...latest};
  await syncGames(c);
  assert.equal(c.reads.length,1+Math.floor(size/500));
  assert.equal(c.games.length,size);
  assert.deepEqual(c.games[0],latest);
  assert.equal(c.writes.length,0);
}
{
  const c=fixture(1001);
  c.pending.add('jogo');
  c.games=[{...latest}];
  c.games=mergePublic(c.games,[{id:'jogo',data:{id:'jogo',rating:2}}],c.pending,normalize);
  assert.deepEqual(c.games[0],latest);
  await syncGames(c);
  assert.deepEqual(c.writes,[latest]);
  assert.equal(c.pending.size,0);
  assert.deepEqual(c.database.at(-1),latest);
}
{
  const c=fixture(1001),api=c.api;
  c.pending.add('jogo');c.games=[{...latest}];
  c.api=async(path,o)=>path.includes('offset=500')?Promise.reject(new TypeError('offline')):api(path,o);
  await assert.rejects(syncGames(c));
  assert.equal(c.pending.size,1);
  assert.equal(c.writes.length,0);
  await assert.rejects(readGames(async()=>[{id:'a',data:{id:'a'}},{id:'a',data:{id:'a'}}],'games'));
}
{
  const c=fixture();
  await syncGames(c);
  c.database[0]={...old,updatedAt:'2026-12-01T01:00:00Z',notes:'outra aba'};
  c.pending.add('jogo');c.games=[{...latest}];
  await syncGames(c);
  assert.equal(c.writes.length,0);
  assert.equal(c.conflicts.get('jogo').data.notes,'outra aba');
  assert.equal(c.games[0].notes,'nova');
  assert.equal(c.pending.size,1);
}
{
  const c=fixture(),api=c.api;
  c.pending.add('jogo');c.games=[{...latest}];
  c.api=async(path,o)=>{
    if(o.method)c.database[0]={...old,updatedAt:'2026-12-01T01:00:00Z',notes:'depois da consulta'};
    return api(path,o);
  };
  await assert.rejects(syncGames(c));
  assert.equal(c.database[0].notes,'depois da consulta');
  assert.equal(c.pending.size,1);
}
{
  const c=fixture(),api=c.api;
  c.pending.add('jogo');c.games=[{...latest}];
  c.api=async(path,o)=>{
    const data=await api(path,o);
    if(o.method)throw new TypeError('resposta perdida');
    return data;
  };
  await assert.rejects(syncGames(c));
  await syncGames(c);
  assert.equal(c.writes.length,1);
  assert.equal(c.pending.size,0);
}
{
  const c=fixture(),api=c.api;
  c.pending.add('jogo');c.games=[{...latest}];
  c.api=async(path,o)=>{
    if(o.method)Object.assign(c.games[0],{updatedAt:'2026-12-03T06:00:00Z',notes:'durante o envio'});
    return api(path,o);
  };
  await syncGames(c);
  assert.equal(c.pending.size,1);
  c.api=api;
  await syncGames(c);
  assert.equal(c.database[0].notes,'durante o envio');
  assert.equal(c.pending.size,0);
}
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const chunk=(start,end)=>app.slice(app.indexOf(start),app.indexOf(end,app.indexOf(start)));
for(const [error,expected] of [[new TypeError('offline'),true],[{status:503},true],[{status:429},true],[{status:400,code:'refresh_token_not_found'},false],[{status:401},false]]){
  const ctx={session:{expires_at:1,refresh_token:'mock'},calls:0,api:async()=>{ctx.calls++;throw error},
    saveSession:value=>ctx.session=value,savedSession:()=>ctx.session,refreshRefused};
  await vm.runInNewContext(chunk('let refreshing,','async function checkAccount')+';Promise.all([ensureSession(),ensureSession()])',ctx);
  assert.equal(ctx.calls,1);
  assert.equal(!!ctx.session,expected);
}
{
  let refreshed=0;
  vm.runInNewContext(chunk('function refreshGameList','async function sync()')+';refreshGameList()',{
    $:()=>({open:true,refreshGame:()=>refreshed++}),render(){},finishGameLoad(){},hasChanges:()=>false
  });
  assert.equal(refreshed,1);
}
{
  const window={},document={documentElement:{dataset:{}},addEventListener(){}};
  for(const name of ['localStorage','sessionStorage'])Object.defineProperty(window,name,{get(){throw Error('bloqueado')},configurable:true});
  vm.runInNewContext(readFileSync(new URL('../boot.js',import.meta.url),'utf8'),{window,document});
  assert.equal(document.documentElement.dataset.temporaryStorage,'true');
  window.localStorage.setItem('x','1');
  assert.equal(window.localStorage.getItem('x'),'1');
  assert.equal(window.sessionStorage.getItem('x'),null);
}
console.log('Jogos · paginação, login, anotações pendentes, conflitos, resposta perdida, ficha, armazenamento e sessão OK');
for(const choice of ['local','site']){
  const ctx={site:old,local:{...latest},versions:new Map(),conflicts:new Map(),dirty:new Set(['jogo']),
    canEditGames:()=>true,gameConflicts:()=>[{id:'jogo',stamp:then,local:ctx.local,site:old}],
    stamp:g=>ctx.stamped=g.notes,saveCache(){},showSyncStatus(){},render(){},sync(){},syncBusy:false,confirm:()=>true};
  vm.runInNewContext(chunk('function resolveGame','function deleteGame')+';resolveGame("jogo","'+then+'","'+choice+'")',ctx);
  assert.equal(ctx.versions.get('jogo'),then);
  assert.equal(choice==='local'?ctx.stamped:ctx.local.notes,choice==='local'?latest.notes:old.notes);
}
for(const typed of ['antiga','edição']){
  const box={value:typed,dataset:{id:'jogo'},validity:{valid:true}};
  const ctx={box,$:()=>box,ownerAccess:true,privateGamesReady:true,triageOriginal:'antiga',triageBase:'antiga',games:[{...latest}],
    conflicts:new Map(),versions:new Map(),stamp(){},scheduleSync(){},clearTimeout(){},triageNotesTimer:null};
  vm.runInNewContext(chunk('function flushTriageNotes','function moveTriage')+';flushTriageNotes()',ctx);
  assert.equal(ctx.games[0].notes,typed==='antiga'?'nova':typed);
  assert.equal(ctx.conflicts.size,typed==='antiga'?0:1);
}

// Duas abas partilham a cota e as chaves, mas não a confirmação de uma edição.
{
  const disk=new Map(), key='cache',revisions='revisoes',ids='biblioteca-jogos-dirty-v1';
  let refuse;
  const storage={getItem:k=>disk.get(k)??null,setItem(k,v){if(k===refuse)throw Error('cota');disk.set(k,v)},removeItem:k=>disk.delete(k)};
  const tab=()=>{
    const c={versions:new Map([['jogo',then]]),dirty:new Set(),games:[{...old}],STORE_KEY:key,VERSIONS_KEY:revisions,localStorage:storage};
    vm.runInNewContext(chunk('const ownPending','function showSyncStatus'),c);
    return c;
  };
  const a=tab(),b=tab();
  a.saveCache();
  a.dirty.add('jogo');a.games[0]={...latest};
  for(const bad of [revisions,ids,key]){
    const before=[...disk];
    refuse=bad;
    assert.throws(()=>a.saveCache(),/cota/);
    assert.deepEqual([...disk],before);
  }
  refuse=null;
  a.saveCache();
  const after=[...disk];
  b.saveCache();
  assert.deepEqual([...disk],after);
  b.dirty.add('jogo');
  assert.throws(()=>b.saveCache(),/Outra aba/);
  assert.deepEqual([...disk],after);
}
for(const choice of ['local','site']){
  const ctx={canEditGames:()=>true,versions:new Map([['jogo',then]]),dirty:new Set(['jogo']),conflicts:new Map([['jogo',true]]),
    syncBusy:false,confirm:()=>true,showToast(){},gameConflicts:()=>[{id:'jogo',stamp:now,local:{...old},site:latest}],
    stamp(){throw Error('cota')},saveCache(){throw Error('cota')}};
  vm.runInNewContext(chunk('function resolveGame','function deleteGame')+';resolveGame("jogo","'+now+'","'+choice+'")',ctx);
  assert.ok(ctx.conflicts.has('jogo')&&ctx.dirty.has('jogo'));
  assert.equal(ctx.versions.get('jogo'),then);
}

// Pausa de digitação, inclusive em notas antigas que já tinham espaço final.
for(const base of ['', 'Terminei '])for(const end of [' ', '\n']){
  const box={value:'Terminei'+end,dataset:{id:'jogo'},validity:{valid:true}};
  const ctx={$:()=>box,ownerAccess:true,privateGamesReady:true,triageOriginal:base,triageBase:base,
    games:[{id:'jogo',notes:base}],conflicts:new Map(),versions:new Map(),stamp(){},scheduleSync(){},clearTimeout(){},triageNotesTimer:null};
  vm.runInNewContext(chunk('function flushTriageNotes','function moveTriage'),ctx);
  assert.ok(ctx.flushTriageNotes());
  box.value+='ontem.';
  assert.ok(ctx.flushTriageNotes());
  assert.equal(ctx.games[0].notes,box.value);
  assert.equal(ctx.conflicts.size,0);
}
{
  const game={id:'jogo',status:'jogando'};
  let shown;
  const ctx={games:[game],canEditGames:()=>true,stamp(){throw Error('cota')},render(){shown=game.status}};
  vm.runInNewContext(chunk('function setQuickStatus','function apiHeaders')+';setQuickStatus("jogo","pausado")',ctx);
  assert.equal(shown,'jogando');
}
{
  const form={dataset:{},elements:new Proxy({title:{value:'Inicial'}},{get:(obj,key)=>obj[key]||{value:''}})};
  const fields={'#editor-dialog':{open:true},'#editor-form':form,'#cover-file':{files:[{}]},'#editor-error':{hidden:true}};
  let finish;
  const ctx={$:k=>fields[k]||{value:''},ownerAccess:false,editorSession:1,editorVersion:null,currentId:null,
    editorDevices:[],rating:0,games:[],safeCover:()=>true,crypto,normalized:g=>g,stamp(){throw Error('cota')},
    uploadCover:()=>new Promise(r=>finish=r)};
  vm.runInNewContext(chunk('async function saveEditor','function changeDeletion'),ctx);
  const submit=()=>ctx.saveEditor({preventDefault(){}});
  await submit();
  assert.match(fields['#editor-error'].textContent,/entre novamente/i);
  ctx.ownerAccess=true;
  const saving=submit();
  form.elements.title.value='Título revisado';
  let saved;
  Object.assign(ctx,{stamp:g=>saved=g,render(){},clearPreviewObjectUrl(){},showToast(){},scheduleSync(){}});
  fields['#editor-dialog'].close=()=>{};
  finish('https://teste.invalid/capa');
  await saving;
  assert.equal(saved.title,'Título revisado');
}
console.log('Triagem com pausa, status sem espaço, sessão encerrada e título durante envio OK');
