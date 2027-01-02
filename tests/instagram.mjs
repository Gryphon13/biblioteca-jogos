import assert from 'node:assert/strict';
import {pendingLinks,findPosts,relatedPosts,suggestedWorks} from '../instagram.js';
import {buildSearch,matches} from '../busca.js';
const album={id:'lp-teste',title:'Álbum de teste',creator:'José'};
const post={series:'Na vitrola',title:'Uma história',subtitle:'Carolina',url:'https://www.instagram.com/p/abcd/',published:'2026-12-01',related:[album]};
const sale={...post,series:'Garimpo do Gryphon',title:'Promoções'};
assert.deepEqual(findPosts([post,sale],'JOSE album','Na vitrola'),[post]);
assert.deepEqual(findPosts([post],'carolina',''),[post]);
assert.deepEqual(findPosts([post,sale],'historia','Garimpo do Gryphon'),[]);
assert.deepEqual(suggestedWorks({items:[{title:'Album de teste™'}]},[album]),[album]);
assert.equal(suggestedWorks({workId:album.id,items:[album]},[album]).length,0);
assert.equal(relatedPosts([post],'ausente',String),'');
assert.match(relatedPosts([sale],album.id,String),/01.12.2026 · Oferta da época/);
const index=buildSearch({instagram:[post],games:[],works:[],articles:[],drafts:[],connections:[],feed:[],choices:new Map()});
assert.equal(matches(index,'Jose').find(g=>g.name==='No Instagram').items[0].url,post.url);
console.log('Instagram · filtro, busca e vínculo de fichas OK');
const game={...sale,related:[{id:'game:teste',title:'Teste',creator:'Biblioteca de jogos'}]};
const gameIndex=buildSearch({instagram:[game],games:[],works:[],articles:[],drafts:[],connections:[],feed:[],choices:new Map()});
for(const word of ['biblioteca','jogos']){
  assert.deepEqual(findPosts([game],word,''),[]);
  assert.ok(!matches(gameIndex,word).some(g=>g.name==='No Instagram'&&g.items.length));
}
assert.match(matches(gameIndex,'teste').find(g=>g.name==='No Instagram').items[0].detail,/Oferta da época/);

// O mesmo navegador pode ser compartilhado. Conservar a escolha só para a
// conta e a tentativa originais, inclusive quando a lista vazia foi intencional.
const storage=new Map();
globalThis.localStorage={
  getItem(k){return storage.get(k)},
  setItem(k,v){storage.set(k,v);this[k]=v},
  removeItem(k){storage.delete(k);delete this[k]}
};
for(const manual of [false,true]){
  const j={post:'teste',revision:2,manual,state:'sent',due:'2027-01-01T18:10:00.100Z'};
  const other={...j,due:'2027-01-01T18:11:00.100Z'};
  const mine=pendingLinks('dono');
  if(manual){
    mine.remember({...j,due:null},['a']);
    assert.deepEqual(mine.recover(j),['a']);
    assert.equal(pendingLinks('dono').recover(other),null);
  }
  for(const ids of [[],['game:a','livro-b']]){
    assert.equal(mine.remember(j,ids),true);
    assert.deepEqual(pendingLinks('dono').recover(j),ids);
    assert.equal(pendingLinks('outro').recover(j),null);
    for(const patch of [other,{revision:3},{manual:!manual},{post:'b'},{state:'canceled'},{index_version:1}])
      assert.equal(mine.recover({...j,...patch}),null);
    assert.deepEqual(mine.recover({...j,index_version:1,index_review:true}),ids);
    mine.clear(j);
    assert.equal(pendingLinks('dono').recover(j),null);
  }
}
for(const manual of [true,false]){
  const j={post:'pauta',revision:4,state:'sent',manual,link:manual?'https://www.instagram.com/p/Exemplo/':null};
  const mine=pendingLinks('dono');
  const ticket=mine.start(j,[]);
  const other=pendingLinks('dono'),old=other.start(j,['outra']);
  assert.ok(ticket.stored);
  other.finish(old);
  const sent={...j,due:new Date().toISOString()};
  for(const change of [{post:'outra'},{revision:5},{manual:!manual},{due:new Date(Date.now()+300000).toISOString()},
    ...(manual?[{link:'https://www.instagram.com/p/Outro/'}]:[])]){
    assert.equal(mine.candidates({...sent,...change}).length,0);
  }
  assert.equal(pendingLinks('outra conta').candidates(sent).length,0);
  assert.equal(mine.candidates({...sent,state:manual?'sent':'queued'})[0]?.key,manual?ticket.key:undefined);
  const reload=pendingLinks('dono');
  assert.equal(reload.recover(sent),null);
  assert.deepEqual(reload.candidates(sent)[0].ids,[]);
  assert.equal(reload.candidates({...sent,due:new Date(Date.now()+1000).toISOString()}).length,0);
  reload.finish(ticket);
  assert.equal(pendingLinks('dono').candidates(sent).length,0);
  const first=reload.start(j,['a']);
  const set=localStorage.setItem;
  localStorage.setItem=()=>{throw Error('Sem espaço')};
  const second=reload.start(j,['b']);
  assert.equal(second.stored,false);
  assert.deepEqual(reload.candidates(sent).flatMap(t=>t.ids).sort(),['a','b']);
  localStorage.setItem=set;
  reload.finish(first);reload.finish(second);
  const pending=reload.start(j,['b']);
  for(const state of ['failed','canceled','queued','sending','uncertain']){
    reload.observe([{...sent,state,due:new Date(Date.now()-55000).toISOString()}]);
    assert.ok(reload.stored(pending.key,['b']));
    assert.ok(!reload.stored(pending.key,['a']));
  }
  assert.deepEqual(reload.candidates(sent).map(c=>c.ids),[['b']]);
  reload.finish(pending);
}
assert.equal(storage.size,0);
// Uma tentativa que nem chegou ao servidor não deixa recibo. A falta de
// resposta e o tempo decorrido não autorizam apagar escolhas recuperáveis.
for(const manual of [true,false]){
  const mine=pendingLinks('dono'),other=pendingLinks('outra');
  const j={post:'game:a',revision:3,manual};
  const lost=mine.start(j,[]),foreign=other.start(j,['outra']);
  const newer=mine.start({...j,revision:4},['nova']);
  const saved=[{id:j.post,revision:4}];
  const has=t=>storage.has(t.key);
  const sent={...j,state:'sent',due:new Date(Date.now()+300000).toISOString()};
  mine.observe([],[]);
  mine.observe([],[{id:j.post,revision:3}]);
  assert.ok(has(lost)&&has(foreign)&&has(newer));
  for(const state of ['queued','running','sending','uncertain','sent']){
    mine.observe([{...sent,state}],saved);
    assert.ok(has(lost));
  }
  mine.observe([{...sent,index_version:1,index_review:true}],saved);
  assert.ok(has(lost));
  mine.observe([{...sent,index_version:2,index_review:false}],saved);
  assert.ok(has(lost),'Sem a lista gravada não dá para conferir as fichas');
  mine.observe([{...sent,index_version:2,index_review:false,index_ids:['outra']}],saved);
  assert.ok(has(lost),'A gravação de outra seleção não resolve a lista vazia');
  mine.observe([{...sent,index_version:2,index_review:false,index_ids:[]}],saved);
  assert.ok(!has(lost)&&has(foreign)&&has(newer));
  const abandoned=mine.start(j,['antiga']);
  mine.observe([],saved);
  assert.ok(!has(abandoned)&&has(foreign)&&has(newer));
  other.finish(foreign);mine.finish(newer);
}
assert.equal(storage.size,0);
// A confirmação da publicação é independente da recuperação manual das fichas.
for(const manual of [true,false]){
  const owner='teste',item={id:'pendente',revision:4,status:'approved'};
  const j={post:item.id,revision:item.revision,manual};
  const first=pendingLinks(owner),copy=first.start(j,['jogo','livro']);
  const empty=first.start(j,[]),reload=pendingLinks(owner);
  const saved=()=>reload.choices(item).map(t=>t.key).sort();
  const keys=[copy.key,empty.key].sort();
  reload.observe([],[item]);
  assert.deepEqual(saved(),keys);
  assert.deepEqual(pendingLinks('outro').choices(item),[]);
  assert.deepEqual(reload.choices({...item,id:'outra'}),[]);
  assert.deepEqual(reload.choices({...item,revision:3}),[]);
  const later={...j,due:new Date(Date.now()+121000).toISOString()};
  for(const state of ['failed','queued','sending','uncertain','canceled','sent']){
    const job={...later,state};
    reload.observe([job],[item]);
    assert.deepEqual(reload.choices(item,job).map(t=>t.key).sort(),keys);
    assert.equal(reload.recover(job),null);
    assert.equal(reload.candidates(job).length,0);
  }
  const receipt={...later,state:'sent',index_version:1,index_review:false,index_ids:[]};
  reload.remember(later,[]);
  reload.observe([receipt],[item]);
  assert.deepEqual(saved(),[copy.key]);
  assert.equal(reload.persisted(receipt,[]),false);
  const [choice]=reload.choices(item,receipt);
  assert.equal(pendingLinks('outra conta').discard(choice),false);
  assert.equal(reload.discard(choice),true);
  assert.deepEqual(saved(),[]);
  const attempt={...j,due:new Date().toISOString()};
  const denied=reload.start(j,['outra']);
  reload.refused(denied);
  assert.deepEqual(reload.candidates({...attempt,state:'sent'}),[]);
  const ack=reload.start(j,['minha']);
  assert.ok(reload.remember(attempt,['minha'],ack));
  reload.observe([{...attempt,state:'failed'}],[item]);
  const reopened=pendingLinks(owner);
  assert.deepEqual(reopened.choices(item).flatMap(t=>t.ids).sort(),['minha','outra']);
  reopened.resolved(attempt,['outra']);
  assert.deepEqual(reopened.choices(item).map(t=>t.ids),[['minha']]);
  assert.ok(reopened.discard(reopened.choices(item)[0]));
  assert.equal(reopened.recover({...attempt,state:'sent'}),null);
  const slow=reopened.start(j,['x']);
  const older={...attempt,state:'sent',due:new Date(Date.now()-121000).toISOString()};
  assert.deepEqual(reopened.candidates(older),[]);
  assert.deepEqual(reopened.choices(item,older).map(t=>t.ids),[['x']]);
  reopened.finish(slow);
}
{
  const store=pendingLinks('dono'),draft={id:'nova',revision:2,status:'draft'};
  const ticket=store.start({post:draft.id,revision:3,from:2,manual:true},['a']);
  assert.deepEqual(store.choices(draft).map(t=>t.ids),[['a']]);
  assert.deepEqual(store.choices({...draft,revision:3}),[]);
  const approved={...draft,status:'approved',revision:3};
  assert.deepEqual(store.choices(approved,{post:draft.id,revision:3,state:'sent',manual:false}),[]);
  store.finish(ticket);
}
assert.equal(storage.size,0);
{
  const store=pendingLinks('dono'),post={id:'repetida',revision:6,status:'approved'};
  const j={post:post.id,revision:6,manual:true,from:6};
  const refuse=(target,ids)=>store.refused(store.start(target,ids));
  for(let i=0;i<3;i++)refuse(j,['a','b']);
  assert.equal(store.choices(post).length,1);
  assert.equal(storage.size,1);
  const lost=store.start(j,['a','b']);
  refuse(j,['b','a']);refuse(j,[]);refuse(j,[]);
  refuse({...j,manual:false},['a','b']);
  refuse({...j,from:5},['a','b']);
  const second=pendingLinks('outra');
  second.refused(second.start(j,['a','b']));
  refuse(j,['a','b']);
  assert.equal(store.choices(post).length,5);
  assert.ok(store.stored(lost.key,['a','b']));
  assert.equal(store.choices({...post,status:'draft',revision:5}).length,1);
  assert.equal(second.choices(post).length,1);
  const write=localStorage.setItem;
  localStorage.setItem=()=>{throw Error('Sem espaço')};
  refuse(j,['a','b']);refuse(j,['c']);refuse(j,['c']);
  localStorage.setItem=write;
  assert.deepEqual(store.choices(post).filter(c=>!c.stored).map(c=>c.ids),[['c']]);
  assert.equal(pendingLinks('dono').choices(post).length,5);
  for(const k of [...storage.keys()])localStorage.removeItem(k);
}
delete globalThis.localStorage;
const memory=pendingLinks('dono'),attempt={post:'teste',revision:3,manual:false};
assert.equal(memory.start(attempt,['a']).stored,false);
assert.deepEqual(memory.candidates({...attempt,state:'sent',due:new Date().toISOString()})[0].ids,['a']);
console.log('Instagram · recuperação por dono, pauta, revisão e tentativa OK');
