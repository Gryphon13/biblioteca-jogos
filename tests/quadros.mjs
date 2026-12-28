import assert from 'node:assert/strict';
import {chosenDraft,pauta,themeDraft} from '../pauta.js';
import {manualMaterials} from '../contraponto-kit.js';
import {suggestions} from '../divulgacao.js';

const date='2026-12-28';
const track='Sonata em ré, Op. 29 · mov. 3';
const row={id:'teste',status:'published',content:{title:'Um ensaio',original:'Trecho de teste.',track,artist:'Teste'}};
const ideas=pauta({date,week:1,pick:(_,list)=>list[0],articles:[row],games:[],works:[],recent:new Set(),news:[],rules:{},
  releases:[{date,title:'Um jogo',image:'covers/teste.jpg',summary:'Um jogo para brincar em casa.',platform:'OSX, LIN, XBO'}]});
const radar=ideas.find(i=>i.content.kind==='No radar').content;
for(const text of [radar.items[0].tag,radar.caption])assert.match(text,/macOS, Linux, Xbox One/);
for(const c of [themeDraft(row,[],date,1,'').content,manualMaterials(row,[],date),ideas.find(i=>i.content.kind==='Contraponto').content]){
  assert.equal(c.music.title,track);
  assert.ok(c.items.find(i=>i.scene==='tipo:musica').line.startsWith(track));
}

assert.throws(()=>chosenDraft({kind:'Game',id:'game:teste',title:'Privado',private:true},date));
const lp={kind:'LP',id:'lp',title:'Um disco',creator:'Músico',collected:true,published:true,cover:'covers/teste.jpg',rating:5};
for(const work of [{...lp,genres:['Infantil']},{...lp,kind:'Livro'},{...lp,kind:'Board game'},{
  id:'game:outro',title:'Outro',kind:'Game',game:{console:'PS5',notes:'texto privado'},personal_note:'texto privado'
}]){
  const draft=chosenDraft(work,date);
  assert.equal(draft.status,'idea');
  assert.equal(draft.content.workId,work.id);
  assert.ok(draft.content.items[0].line);
  assert.doesNotMatch(JSON.stringify(draft),/texto privado/);
  assert.notEqual(chosenDraft(work,date).id,draft.id);
}
assert.throws(()=>chosenDraft({...lp,published:false},date));

const entries=['Jogo™','Jogo','Outro','Teste','Mais um','Último'].map((title,id)=>({
  id,title,shop:'Steam',currency:'BRL',price:1,discount:50,score:80,audience:9,line:'Um jogo para testar.'
}));
const ctx={works:()=>[lp,{...lp,id:'outro',title:'Outro disco'}],games:()=>[]};
const generate=saved=>suggestions(ctx,new Map(),[],null,[],{items:[{metric:'album',label:lp.title,hits:100}]},{entries},saved,[],[]);
for(const c of generate([]).map(x=>x.content).filter(x=>x.kind==='Garimpo do Gryphon')){
  assert.equal(c.items.length,5);
  assert.equal(c.items.filter(i=>i.title.startsWith('Jogo')).length,1);
}
assert.ok(generate([]).some(r=>r.id.startsWith('garimpo-steam')));
const album=saved=>generate(saved).find(i=>i.content.kind==='Na vitrola');
const previous={...album([]),status:'draft',updated_at:new Date().toISOString()};
assert.equal(previous.content.workId,'lp');
assert.equal(album([previous]).content.workId,'outro');
assert.equal(album([{...previous,updated_at:'2000-01-01'}]).content.workId,'lp');
console.log('Quadros · trilha completa, plataformas, escolha de obra, sugestões recentes e Garimpo OK');
