import assert from 'node:assert/strict';
import {essayFeed,themeDraft,pauta} from '../pauta.js';
import {manualMaterials} from '../contraponto-kit.js';
import {draw,essayByline} from '../arte.js';
import {feedDifferences} from '../central.js';
import {comments,marker,splitAt,continuationWarning,tagHint} from '../supabase/functions/ug-instagram/continuacao.js';
import {kit} from '../supabase/functions/ug-instagram/kit.js';

const start='a'.repeat(2082)+'.', end='b'.repeat(1510)+'.';
const d={title:'Ensaio fictício',subtitle:'Uma pergunta sobre a experiência de rever uma obra',track:'Faixa',original:start+'\n\n'+end+'\n\n#teste',extra:'Créditos do autor.'};
const original=structuredClone(d),row={id:'artigo',status:'published',content:d};
const url='https://www.universogryphon.com.br/#contraponto/ler/artigo',date='2026-12-27';
const fresh=manualMaterials(row,[],date);
function art(content,story=false,page=0){
  const lines=[],ctx=new Proxy({
    createLinearGradient:()=>({addColorStop(){}}),
    measureText:t=>({width:t.length*21}),
    fillText:(t,x,y)=>lines.push({t,y})
  },{get:(target,k)=>target[k]??(()=>{})});
  const old=globalThis.Path2D;
  try{
    globalThis.Path2D=class {};
    draw({getContext:()=>ctx},content,story,page,{naturalWidth:800,naturalHeight:550});
  }finally{if(old)globalThis.Path2D=old;else delete globalThis.Path2D}
  return lines;
}
const noSub=manualMaterials({...row,content:{...d,subtitle:''}},[],date);
assert.equal(art(noSub).filter(l=>l.t===essayByline).length,1);
assert.equal(art(noSub,true).filter(l=>l.t===essayByline).length,1);
assert.deepEqual(art({...fresh,storySubtitle:essayByline},true),art(noSub,true));
assert.ok(art({...fresh,storySubtitle:'Só no Story'},true).some(l=>l.t==='Só no Story'));
assert.deepEqual(art(fresh,false,1),art(noSub,false,1));
const idea=pauta({articles:[row],games:[],works:[],news:[],releases:[],rules:{},date,week:1,pick:(_,list)=>list[0],recent:new Set()}).find(r=>r.id==='coluna-1');
for(const c of [fresh,themeDraft(row,[],date,1,url).content,idea.content]){
  assert.equal(c.subtitle,d.subtitle);
  assert.ok(!c.items.some(i=>i.title===d.subtitle||i.line===d.subtitle));
  const lines=art(c),title=lines.find(l=>l.t===d.title);
  assert.ok(lines.find(l=>l.t===essayByline).y<title.y);
  const sub=lines.filter(l=>l.y>title.y&&l.y<1210);
  assert.equal(sub.map(l=>l.t).join(' '),d.subtitle);
  assert.ok(sub.at(-1).t.includes(' '));
  assert.equal(c.storySubtitle,d.subtitle);
  assert.deepEqual(art(c,true).filter(l=>l.y<1210),lines.filter(l=>l.y<1210));
  assert.ok(c.whatsapp.endsWith(url));
  assert.equal(c.caption,start+'\n\n'+marker+' #teste');
  assert.equal(c.firstComment,end+'\n\n'+d.extra);
  const pics=Array(c.items.length+1).fill('/9j/');
  for(const inviteProfessional of [false,true]){
    const pack=kit({...c,inviteProfessional},pics);
    assert.equal(pack.attachment.length,pics.length);
    assert.equal(pack.body.includes('@fabiosouza.psi'),inviteProfessional);
    assert.ok(pack.body.includes(c.caption)&&pack.body.includes(c.firstComment));
    assert.equal(pack.body.split(c.firstComment).length,2);
    const story=kit({...c,inviteProfessional},['/9j/'],true,null,'Só o Story.');
    assert.ok(story.body.includes('Só o Story.')&&!story.body.includes(start)&&!story.body.includes(end));
  }
  assert.equal(kit({...c,firstComment:''},pics),null);
  assert.ok(continuationWarning({...c,delivery:'automatic'}));
}
assert.deepEqual(d,original);
assert.equal(essayFeed({original:'Primeira parte.\n\n'+marker,extra:'Última parte.'}).caption,'Primeira parte.\n\nÚltima parte.');
assert.equal(essayFeed({original:'Uma versão.',expanded:'Versão pública.'}).caption,'Versão pública.');
assert.equal(essayFeed({original:'x'.repeat(2200)}).firstComment,'');
const tags='#música #ficção #obra_2 #arte #exemplo';
const footer='\n\n'+marker+' '+tags;
const room=2200-footer.length;
const exact='x'.repeat(room);
const prose=exact+'\n\n'+end;
const phrase='ficou no movimento #cinema';
assert.equal(essayFeed({original:phrase,extra:'Nota.'}).caption,phrase+'\n\nNota.');
assert.ok(essayFeed({original:prose+'\n'+phrase}).firstComment.endsWith(phrase));
const parenthesis='gosto do cinema (o antigo) #glauber';
assert.equal(essayFeed({original:parenthesis,extra:'Nota.'}).caption,parenthesis+'\n\nNota.');
assert.ok(essayFeed({original:prose+'\n'+parenthesis}).firstComment.endsWith(parenthesis));
assert.equal(tagHint(parenthesis),'');
for(const block of ['#arte, #cinema, #musica','#arte - #cinema - #musica']){
  for(const sep of ['. ',')! ','\r\n']){
    const feed=essayFeed({original:prose+'Final'+sep+block});
    assert.ok(feed.caption.endsWith(marker+' '+block));
    assert.ok(feed.firstComment.endsWith('Final'+sep.trim()));
  }
}
for(const source of [
  {expanded:prose+'\n\n'+tags,original:'Outra versão.'},
  {original:prose+' '+tags},
  {original:exact+'\n\n'+marker+' '+tags,extra:end},
  {original:exact,extra:end+'\n'+tags.split(' ').join('\r\n')},
  {transcript:prose+'\n'+tags}
]){
  const feed=essayFeed(source);
  assert.equal(feed.caption,exact+footer);
  assert.equal(feed.caption.length,2200);
  assert.equal(feed.firstComment,end);
}
const moved=essayFeed({original:exact+'🎵texto\n\n'+end+'\n\n'+tags});
assert.equal(moved.caption,exact+footer);
assert.equal(moved.firstComment,'🎵texto\n\n'+end);
assert.equal(essayFeed({original:prose}).caption,exact+'\n\n'+marker);
assert.deepEqual(essayFeed({original:'Breve.\n'+tags}),{caption:'Breve.\n'+tags,firstComment:''});
for(const tail of ['https://example.org/#obra','# Capítulo','Uma #ideia no meio.']){
  assert.ok(essayFeed({original:prose+'\n'+tail}).firstComment.endsWith(tail));
}
assert.ok(tagHint(end+'\n'+tags));
assert.equal(tagHint(end),'');
const withHyphen='#arte #sci-fi #cinema';
assert.ok(essayFeed({original:prose+'\n'+withHyphen}).firstComment.endsWith(withHyphen));
assert.match(tagHint(end+'\n'+withHyphen),/hífen/u);
assert.equal(tagHint('Gosto de #sci-fi'),'');
assert.ok(continuationWarning({kind:'Contraponto',caption:moved.caption,firstComment:' '}));
for(const mark of [marker,marker.replace('continua','Continua')]){
  assert.equal(essayFeed({original:exact+'\n'+mark+' '+tags,extra:end}).caption,exact+footer);
  for(const suffix of ['.', '. #cinema', '. #arte, #cinema',' #cinema.', ' #sci-fi',' '+withHyphen+'!']){
    const c={kind:'Contraponto',caption:mark+suffix,firstComment:''};
    assert.ok(continuationWarning(c));
    assert.equal(continuationWarning({...c,firstComment:'Texto.'}),'');
  }
}
assert.equal(splitAt('x'.repeat(2199)+'🎵',2200)[1],'🎵');
const long=comments('🎵'.repeat(3000));
assert.ok(long.every(x=>x.length<=2200));
assert.equal(long.join(''),'🎵'.repeat(3000));
const items=[],pages=['/9j/'],caption='O texto escolhido.',firstComment='Continuação escrita à mão.';
const saved={kind:'Contraponto',headline:'Autor',caption,firstComment,items,delivery:'manual'};
assert.deepEqual(feedDifferences({content:saved},{content:{...saved,firstComment:'Outro.'}}),['Primeiro comentário']);
assert.ok(kit(saved,pages).body.includes(firstComment));
const continued=kit({...saved,firstComment:start+'\n\n'+end},pages).body;
assert.ok(continued.includes('Comentário 2 de 2\n\n'+end));
assert.ok(continued.indexOf(start)>continued.indexOf(caption)&&continued.indexOf(end)>continued.indexOf(start));
assert.ok(!kit({...saved,firstComment:''},pages).body.includes('Primeiro comentário'));
for(const kind of ['Na vitrola','Grifo nosso','Grifo Extra','Ranking','Jogos à mesa','Garimpo']){
  const base={kind,items,headline:'Teste',delivery:'manual',caption};
  assert.deepEqual(kit(base,pages),kit({...base,firstComment},pages));
  assert.ok(kit(base,pages).body.includes('Copie a legenda abaixo, incluindo as hashtags.\n\n'+caption));
}
console.log('Contraponto · texto completo, continuação, Story e isolamento dos demais quadros OK');
