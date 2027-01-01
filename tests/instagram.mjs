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
globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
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
assert.equal(storage.size,0);
delete globalThis.localStorage;
console.log('Instagram · recuperação por dono, pauta, revisão e tentativa OK');
