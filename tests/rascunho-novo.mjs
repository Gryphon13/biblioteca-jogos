import assert from 'node:assert/strict';
import {localCopy,saveNewDraft} from '../edicao.js';
import {setupColumn,loadColumn,renderColumn,columnSnapshot,restoreColumn} from '../contraponto.js';

const entries=new Map();
Object.defineProperty(globalThis,'localStorage',{value:{
  get length(){return entries.size},key:i=>[...entries.keys()][i],
  getItem:k=>entries.get(k)??null,setItem:(k,v)=>entries.set(k,v),removeItem:k=>entries.delete(k)
}});
globalThis.window={confirm:()=>true};
for(const essay of [true,false]){
  const entry=(essay?'ensaio':'grifo')+':novo',user={id:'teste'};
  const open=()=>localCopy(user,entry);
  const first=essay?{title:'Ensaio',original:'Primeiro'}:{headline:'Grifo',items:[{title:'A',line:'Primeiro',scene:'Foto'}]};
  const next=essay?{...first,original:'Primeiro e segundo'}:{...first,items:[{...first.items[0],line:'Primeiro e segundo'}]};
  const tabA=open(),tabB=open();
  tabA.write(first);
  tabB.write(next);
  tabA.recordAttempt(first,'tentativa');
  tabA.clear();
  assert.deepEqual(open().recover(),next);
  const reopened=open();
  reopened.recover();
  tabB.write(first);
  reopened.clear();
  assert.deepEqual(open().recover(),first);
  tabB.clear();
  tabA.write(first);
  if(essay){
    tabB.write(next);
    tabA.write(first);
    assert.equal(entries.size,2);
    tabA.clear();
    assert.deepEqual(open().recover(),next);
    window.confirm=()=>false;
    const third=open();
    assert.equal(third.recover(),undefined);
    third.write(first);
    third.clear();
    window.confirm=()=>true;
    assert.deepEqual(open().recover(),next);
    tabB.clear();
    tabA.write(first);
    const shared=open();
    assert.deepEqual(shared.recover(),first);
    tabA.write(next);
    shared.write({...first,original:'Revisão em outra aba'});
    assert.equal(shared.draftId,tabA.draftId);
    shared.clear();
    assert.deepEqual(open().recover(),next);
    tabA.clear();
  }else{
    const removing=open();
    removing.capture();
    tabB.write(next);
    removing.clear();
    assert.deepEqual(open().recover(),next);
    removing.capture();
    removing.clear();
  }
  assert.equal(open().recover(),undefined);
  const status=essay?'draft':undefined;
  let copy=open(),remote,offline=true,active=true,creates=0,updates=0;
  const save=(content,opt={})=>saveNewDraft({
    copy,content,status,active:()=>active,
    read:async id=>{
      if(offline)throw Error('Sem rede');
      if(remote)assert.equal(id,remote.id);
      return structuredClone(remote);
    },
    write:async base=>{
      if(base){
        assert.equal(base.id,remote.id);
        assert.equal(base.revision,remote.revision);
        updates++;
        return remote={...remote,content,revision:remote.revision+1};
      }
      creates++;
      if(remote)throw Error('ID repetido');
      // Ordem das chaves em jsonb pode mudar.
      remote={id:copy.draftId,content:Object.fromEntries(Object.entries(content).reverse()),revision:1,status};
      throw Error('Resposta perdida após gravação');
    },
    ...opt
  });
  await assert.rejects(save(first),/Sem rede/);
  const id=remote.id;
  offline=false;
  assert.equal((await save(first)).revision,1);
  copy.write(next);
  assert.equal(localCopy({id:'outra conta'},entry).recover(),undefined);
  copy=open();
  assert.deepEqual(copy.recover(),next);
  assert.equal(copy.draftId,id);
  assert.equal((await save(next)).revision,2);
  assert.deepEqual(remote.content,next);
  assert.equal(creates,1);
  assert.equal(updates,1);
  await assert.rejects(save(first),e=>e.draftConflict?.revision===2);
  assert.equal(updates,1);
  active=false;
  await assert.rejects(save(first),/Editor fechado/);
  active=true;
  // Outra aba gravou a revisão 1 com conteúdo diferente. Nada é substituído em silêncio.
  remote.revision=1;
  await assert.rejects(save(first),e=>e.canRetry===true);
  window.confirm=()=>false;
  await assert.rejects(save(first),e=>e.canRetry===true);
  assert.equal(updates,1);
  window.confirm=()=>true;
  await save(first);
  assert.equal(updates,2);
  copy.clear();
  remote=undefined;copy=open();
  // Quando só a resposta do INSERT cai, a leitura seguinte já confirma a gravação.
  assert.equal((await save(first)).revision,1);
  assert.equal(creates,2);
  if(essay){
    remote.status='published';
    await assert.rejects(save(next),e=>e.draftConflict?.status==='published');
    remote.status='draft';remote.conflict={stamp:'outro'};
    await assert.rejects(save(next),e=>!!e.draftConflict?.conflict);
    assert.equal(updates,2);
  }
}

// Contraponto ao voltar de uma leitura. Uma visita nova não herda os filtros.
const controls={'#cp-more':{},'#cp-menu':{},'#portal':{hidden:true},'.cp-filters':{addEventListener(){}},
  '#cp-rows':{querySelectorAll:()=>[]},'#universe':{querySelector:()=>null,addEventListener(){},
    set innerHTML(v){controls['#cp-search']={value:''};controls['#cp-tag']={value:''}}}};
globalThis.document={querySelector:s=>controls[s],addEventListener(){},body:{classList:{remove(){}}}};
globalThis.IntersectionObserver=class {};
globalThis.location={hash:'#contraponto'};
setupColumn({isAdmin:()=>false,getAll:async path=>path.startsWith('cp_articles?')?
  ['Música','Livros','Cinema'].map((tag,i)=>({id:'art'+i,status:'published',
    content:{title:['Cidade','Cidade','Filme'][i],original:'Texto',tags:tag}})):[]});
await loadColumn();
controls['#cp-search'].value='cidáde';
controls['#cp-tag'].value='Livros';
const before=columnSnapshot();
restoreColumn(undefined);
renderColumn(true);
assert.equal(controls['#cp-search'].value,'');
assert.match(controls['#cp-rows'].innerHTML,/art2/);
restoreColumn(before);
renderColumn(true);
assert.equal(controls['#cp-search'].value,'cidáde');
assert.equal(controls['#cp-tag'].value,'Livros');
assert.match(controls['#cp-rows'].innerHTML,/art1/);
assert.doesNotMatch(controls['#cp-rows'].innerHTML,/art0|art2/);
console.log('Rascunhos novos · resposta perdida, recuperação, revisão concorrente e filtros do Contraponto OK');
