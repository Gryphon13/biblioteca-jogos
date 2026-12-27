import assert from 'node:assert/strict';
import {essayFeed,themeDraft,pauta} from '../pauta.js';
import {manualMaterials} from '../contraponto-kit.js';
import {feedDifferences} from '../central.js';
import {comments,marker,splitAt,continuationWarning} from '../supabase/functions/ug-instagram/continuacao.js';
import {kit} from '../supabase/functions/ug-instagram/kit.js';

const start='a'.repeat(2082)+'.', end='b'.repeat(1510)+'.';
const d={title:'Ensaio fictício',track:'Faixa',original:start+'\n\n'+end+'\n\n#teste',extra:'Créditos do autor.'};
const original=structuredClone(d),row={id:'artigo',status:'published',content:d};
const url='https://www.universogryphon.com.br/#contraponto/ler/artigo',date='2026-12-27';
const fresh=manualMaterials(row,[],date);
const idea=pauta({articles:[row],games:[],works:[],news:[],releases:[],rules:{},date,week:1,pick:(_,list)=>list[0],recent:new Set()}).find(r=>r.id==='coluna-1');
for(const c of [fresh,themeDraft(row,[],date,1,url).content,idea.content]){
  assert.equal(c.caption,start+'\n\n'+marker);
  assert.equal(c.firstComment,end+'\n\n'+d.extra+'\n\n#teste');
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
assert.equal(splitAt('x'.repeat(2199)+'🎵',2200)[1],'🎵');
const long=comments('🎵'.repeat(3000));
assert.ok(long.every(x=>x.length<=2200));
assert.equal(long.join(''),'🎵'.repeat(3000));
const items=[],pages=['/9j/'],caption='O texto escolhido.',firstComment='Continuação escrita à mão.';
const saved={kind:'Contraponto',headline:'Autor',caption,firstComment,items,delivery:'manual'};
assert.deepEqual(feedDifferences({content:saved},{content:{...saved,firstComment:'Outro.'}}),['Primeiro comentário']);
assert.ok(kit(saved,pages).body.includes(firstComment));
assert.ok(!kit({...saved,firstComment:''},pages).body.includes('Primeiro comentário'));
for(const kind of ['Na vitrola','Grifo nosso','Grifo Extra','Ranking','Jogos à mesa','Garimpo']){
  const base={kind,items,headline:'Teste',delivery:'manual',caption};
  assert.deepEqual(kit(base,pages),kit({...base,firstComment},pages));
  assert.ok(kit(base,pages).body.includes('Copie a legenda abaixo, incluindo as hashtags.\n\n'+caption));
}
console.log('Contraponto · texto completo, continuação, Story e isolamento dos demais quadros OK');
