import assert from 'node:assert/strict';
import {storyCollection,storyItem,storyDraft,saveStoryRow,carouselFromStory,prepareCarousel,storyJPEG,compact,validate} from '../story-acervo.js';
import {verticalPages} from '../supabase/functions/ug-instagram/story-pack.js';
import {drawStory} from '../story-arte.js';

const kinds=['LP','Livro','HQ','Mangá','Board game','RPG de mesa','Filme','Anime','Série','Game','Indie'];
const works=kinds.map((kind,n)=>({id:'w'+n,kind,title:'Fictício '+n,creator:'Artista',published:true,personal_note:'não copiar',rating:3}));
const game={kind:'Game',id:'game:mock',title:'Mock',game:{console:'PS5',notes:'não copiar'}};
const sample=storyCollection({works:()=>works,games:()=>[game]});
assert.equal(sample.length,12);
const items=sample.map(storyItem);
const emoji=storyItem({...works[0],title:'a'.repeat(62)+'📕 Teste',editions:['x'.repeat(98)+'📕 mais']});
assert.equal(emoji.meta,'x'.repeat(98)+'…');
assert.equal(carouselFromStory({items:[emoji]}).content.headline,'a'.repeat(62)+'…');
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
const one=storyDraft([items[0]]).content;
const visible=await prepareCarousel(one,async path=>{
  assert.equal(path,'ug_linkable?select=id&id=eq.w0&limit=1');
  return [{id:'w0'}];
});
assert.equal(visible.content.workId,'w0');
const removed=await prepareCarousel(one,async()=>[]);
assert.ok(!removed.content.workId&&!removed.content.section);
await assert.rejects(prepareCarousel(one,async()=>{throw Error('Sem rede')}),/Sem rede/);
const privateStory=storyDraft([{...items[0],noLink:true}]).content;
assert.ok(!(await prepareCarousel(privateStory,async()=>assert.fail('Obra privada'))).content.workId);

for(const [key,max,intro] of [['title',120],['author',80],['meta',100],['title',64,true]]){
  const content=structuredClone(one);
  if(intro)content.intro={...items[0],intro:true};
  const item=content.intro||content.items[0];
  item[key]='A'.repeat(max);validate(content);
  item[key]+='X';assert.throws(()=>validate(content),new RegExp('até '+max+' caracteres'));
}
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
let approval;
await assert.rejects(saveStoryRow({api:async(path,options)=>{
  approval={path,options};
  return [];
}},async()=>[{...other,revision:2}],saved,'approved'),e=>e.conflict===true);
assert.match(approval.path,/revision=eq.1&status=eq.draft/);
assert.equal(approval.options.method,'PATCH');
assert.equal(JSON.parse(approval.options.body).status,'approved');

// Cabeçalhos e varredura sintéticos. A validação do servidor permanece estrita.
const prefix='data:image/jpeg;base64,';
const block=(type,text)=>[255,type,0,text.length+2,...Buffer.from(text)];
const jpeg=(...extra)=>Buffer.from([
  255,216,...block(224,'JFIF\0'),...extra.flat(),...block(226,'ICC_PROFILE\0'),
  255,192,0,11,8,7,128,4,56,1,1,17,0,255,218,0,8,1,1,0,0,63,0,17,255,0,225,255,217
]).toString('base64');
const clean=jpeg(),safari=jpeg(block(225,'Exif\0\0'),block(237,'Photoshop 3.0\0'),block(254,'texto'));
for(const raw of [safari,jpeg(block(225,'Exif\0\0GPS')),jpeg(block(237,'IPTC')),jpeg(block(254,'COM'))]){
  assert.equal(verticalPages([raw],1),false);
  const result=storyJPEG(prefix+raw);
  assert.equal(result,clean);
  assert.equal(verticalPages([result],1),true);
}
assert.equal(storyJPEG(prefix+clean),clean);
assert.throws(()=>storyJPEG(prefix+jpeg([255,225,255,255])),/JPEG/);
assert.throws(()=>storyJPEG('data:image/png;base64,'+clean),/JPEG/);
const canvas={getContext:()=>({fillRect(){},drawImage(){}}),toDataURL:()=>prefix+safari};
globalThis.document={createElement:()=>canvas};
assert.equal(compact({naturalWidth:640,naturalHeight:480}),prefix+clean);
assert.throws(()=>compact({naturalWidth:5000,naturalHeight:48}),/estreita/);
delete globalThis.document;

globalThis.Path2D=class {};
const drawn=[];
const context=new Proxy({
  createLinearGradient:()=>({addColorStop(){}}),
  measureText(text){return {width:text.length*parseFloat(this.font.split(' ')[1])}},
  fillText(text,x,y,max){
    if(!/^W+$/.test(text))return;
    assert.ok(this.measureText(text).width<=max);
    drawn.push(text);
  }
},{get:(obj,k)=>obj[k]??(()=>{})});
drawStory({getContext:()=>context},{title:'W'.repeat(120),call:'W'.repeat(40)});
assert.equal(drawn.join(''),'W'.repeat(160));
console.log('Story do acervo · privacidade, cópia, revisão e confirmação perdida OK');
