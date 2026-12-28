import assert from 'node:assert/strict';
import {storyCollection,storyItem,storyDraft,saveStoryRow,carouselFromStory} from '../story-acervo.js';

const kinds=['LP','Livro','HQ','Mangá','Board game','RPG de mesa','Filme','Anime','Série','Game','Indie'];
const works=kinds.map((kind,n)=>({id:'w'+n,kind,title:'Fictício '+n,creator:'Artista',published:true,personal_note:'não copiar',rating:3}));
const game={kind:'Game',id:'game:mock',title:'Mock',game:{console:'PS5',notes:'não copiar'}};
const sample=storyCollection({works:()=>works,games:()=>[game]});
assert.equal(sample.length,12);
const items=sample.map(storyItem);
assert.equal(new Set(items.map(i=>i.board)).size,5);
assert.ok(!JSON.stringify(items).includes('não copiar'));
assert.ok(items.every(i=>!i.noLink));
const book=storyItem({...works[1],editions:['ISBN 9780000000002']});
assert.ok(book.cover.includes('openlibrary')&&book.alternate.includes('amazon'));
for(const w of [...works.map(w=>({...w,published:false})),{...game,game:{private:true}}]){
  const hidden=storyDraft([storyItem(w)]);
  assert.equal(hidden.content.items[0].noLink,true);
  for(const c of [hidden.content,carouselFromStory(hidden.content).content]){
    assert.ok(!c.section&&!c.workId);
  }
}
const first=storyDraft(items.slice(0,2));
first.content.items[0].photo='data:image/jpeg;base64,teste';
first.content.items[0].note='Texto próprio';
const feed=carouselFromStory(first.content);
assert.notEqual(feed.id,first.id);
assert.ok(feed.content.fromStory&&!feed.content.storyOnly&&!feed.content.workId);
assert.equal(feed.content.items[0].line,'Texto próprio');
feed.content.items[0].line='Editar só aqui';
assert.equal(first.content.items[0].note,'Texto próprio');
const app={api:async()=>{throw Error('Confirmação perdida')}};
const saved={...first,status:'draft',revision:1};
assert.equal(await saveStoryRow(app,async()=>[saved],first,'draft'),saved);
const other=structuredClone(saved);other.content.items[0].note='Outra aba';
await assert.rejects(saveStoryRow(app,async()=>[other],first,'draft'),e=>e.conflict&&e.saved===other);
await assert.rejects(saveStoryRow(app,async()=>[],first,'draft'),/tente salvar/);
await assert.rejects(saveStoryRow({api:async(path,options)=>{
  assert.match(path,/revision=eq.1&status=eq.draft/);
  assert.equal(JSON.parse(options.body).status,'approved');
  return [];
}},async()=>[{...other,revision:2}],saved,'approved'),e=>e.conflict===true);
console.log('Story do acervo · privacidade, cópia, revisão e confirmação perdida OK');
