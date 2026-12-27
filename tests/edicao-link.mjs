import assert from 'node:assert/strict';
import {editionText,saveEditionLink,updateDrafts} from '../edicao-link.js';
const id='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const content={grifoId:id,grifoRevision:4,section:'#escolhas/'+id,caption:'Minha frase.\n\n#teste #jazz'};
const base='https://www.universogryphon.com.br/';
const direct=base+content.section,full=base+'extra/grifo-'+id+'/',short='https://nogrifo.com.br/musica';
const linked=editionText(content,direct);
assert.equal(linked.caption,'Minha frase.\n\nVeja no site · '+base+'?via=ig'+content.section+'\n\n#teste #jazz');
const upgraded=editionText(editionText(linked,full),short);
assert.equal(upgraded.caption,'Minha frase.\n\nVeja no site · '+short+'?via=ig\n\n#teste #jazz');
assert.deepEqual(editionText(upgraded,short),upgraded);
assert.deepEqual(editionText(upgraded,null),content);
for(const caption of ['Texto\n#teste','Texto\r\n#teste #outro','Texto\n\n#teste\n#outra']){
  const initial={...content,caption};
  assert.deepEqual(editionText(editionText(initial,short),null),initial);
}
assert.equal(editionText({...upgraded,caption:'Alterei.'},short).caption,'Alterei.');
assert.equal(editionText({...content,caption:'Texto '+direct},short).caption,'Texto '+short+'?via=ig');
const extra=editionText({extraId:id,section:'#extras/'+id,caption:'Texto'},short);
assert.equal(extra.caption,'Texto\n\nVeja no site · '+short+'?via=ig');
const draft={id:'privado',status:'draft',content,revision:2};
const calls=[];
const app={ensureSession:async()=>true,api:async(path,o)=>{
  if(!o)return [draft,{...draft,content:{...content,grifoRevision:3}}];
  calls.push(path);assert.equal(o.method,'PATCH');
  assert.deepEqual(JSON.parse(o.body),{content:linked});
  return [{...draft,content:linked,revision:3}];
}};
for(const status of ['approved','archived'])await saveEditionLink(app,{...draft,status},direct);
await assert.rejects(()=>saveEditionLink(app,{...draft,content:{...content,caption:'A'.repeat(2200)}},direct),/Encurte/);
await updateDrafts(app,'grifoId',{id,revision:4},true);
assert.deepEqual(calls,['/rest/v1/ug_divulgacao?id=eq.privado&status=eq.draft&revision=eq.2']);
import {essayCaption,editionMessage} from '../edicao-link.js';
for(const caption of ['Consulte '+upgraded.editionLink+' antes de sair', 'Consulte '+upgraded.editionLink,upgraded.caption+'\n\n'+upgraded.editionLink])
  assert.equal(editionText({...upgraded,caption},null).caption,caption);
for(const u of [full.slice(12,-1),short.slice(8)+'?via=ig',short.slice(8)+'/?via=wa']){
  const whatsapp='Confira ('+u+').';
  assert.equal(editionMessage({...content,whatsapp},short),whatsapp);
}
assert.equal(editionMessage({...content,whatsapp:'  '+direct+'  '},short),'  '+short+'?via=wa  ');
const essay={section:'#contraponto/ler/teste',caption:'Confira. Link na bio.'};
essayCaption(essay,short+'?via=wa');
assert.equal(essay.caption,'Confira. '+short+'?via=ig');
for(const whatsapp of ['Texto','Texto\n'+direct,'Texto\n'+base+'?via=wa'+content.section])
  assert.equal(editionMessage({...content,whatsapp},short),'Texto\n'+short+'?via=wa');
assert.equal(editionMessage({...content,whatsapp:'Texto https://example.org'},short),'Texto https://example.org');
for(const whatsapp of ['Olha isso: '+direct+'.','Confira ('+direct+')','  '+direct+'  ','Minha edição']){
  assert.equal(editionMessage({...content,whatsapp},null,null),whatsapp);
}
assert.equal(editionMessage({...content,whatsapp:direct},null,'https://www.instagram.com/p/teste/'),direct);
for(const address of [full.slice(0,-1),full.slice(8,-1),direct.slice(8),direct+'/',short.slice(8),short+'/',short.slice(8)+'/?via=ig']){
  const once=editionText({...content,caption:'Confira ('+address+').'},short);
  assert.equal(once.caption,'Confira ('+short+'?via=ig).');
  assert.deepEqual(editionText(once,null),once);
  assert.deepEqual(editionText(once,short),once);
}
assert.equal(editionMessage({...content,whatsapp:'Olha '+short.slice(8)},short),'Olha '+short.slice(8));
assert.equal(editionText({...content,caption:'Outra '+short.slice(8)+'-dois'},short).caption,
  'Outra '+short.slice(8)+'-dois\n\nVeja no site · '+short+'?via=ig');

// Somente endereços marcados pela Central podem sair ao despublicar.
import {extraPost} from '../extra-post.js';
const post=extraPost({id,title:'Texto',published_at:'2026-12-22'},'Trecho',['Trecho']);
const publicExtra=base+'extra/'+id+'/';
for(const initial of [post]){
  const ready=editionText(editionText(initial,publicExtra),short);
  assert.equal(ready.caption,'Texto\n\nTrecho\n\n'+short+'?via=ig');
  assert.equal(editionText(ready,null).caption,'Texto\n\nTrecho');
  assert.equal(editionText(ready,publicExtra).caption,ready.caption);
  const edited={...ready,caption:'Autor '+short+'?via=ig2'};
  assert.equal(editionText(edited,null).caption,edited.caption);
}
const notes=[],writes=[];
await updateDrafts({...app,toast:t=>notes.push(t),api:async(path,opts)=>{
  if(!opts)return [{...draft,content:{...content,caption:'x'.repeat(2200),headline:'Longa'}},{...draft,id:'segunda'}];
  writes.push(path);return [draft];
}},'grifoId',{id,revision:4},true);
assert.deepEqual(writes,['/rest/v1/ug_divulgacao?id=eq.segunda&status=eq.draft&revision=eq.2']);
assert.match(notes[0],/Longa/);
const prefix={...post,caption:'Referência '+post.editionLink+'-outra\n\n'+post.editionLink};
assert.equal(editionText(prefix,short).caption,'Referência '+post.editionLink+'-outra\n\n'+short+'?via=ig');
assert.equal(editionText(prefix,null).caption,'Referência '+post.editionLink+'-outra');

import {editionIssue,dateGuard} from '../edicao-link.js';
for(const entry of [content,{extraId:id,section:'#extras/'+id}]){
  const page=base+entry.section;
  for(const [start,end] of [['(',')'],['','.'],['“','”.']]){
    const msg='Confira '+start+page+end;
    const once=editionText({...entry,caption:msg},short);
    assert.equal(once.caption,'Confira '+start+short+'?via=ig'+end);
    assert.equal(editionText(once,null).caption,once.caption);
    assert.equal(editionText(once,short).caption,once.caption);
    assert.equal(editionMessage({...entry,whatsapp:msg},short),'Confira '+start+short+'?via=wa'+end);
  }
}
assert.equal(editionMessage({...content,whatsapp:direct+'-outra '+direct},short),direct+'-outra '+short+'?via=wa');
assert.equal(dateGuard({}),'');
assert.equal(dateGuard({updated_at:'2026-12-22T11:30:00+00:00'}),'&updated_at=eq.2026-12-22T11%3A30%3A00%2B00%3A00');
assert.match(editionIssue(draft.id),/2\.200/);
await assert.rejects(()=>saveEditionLink({...app,api:async()=>[]},draft,direct),/mudou/);
assert.match(editionIssue(draft.id),/mudou/);
await saveEditionLink(app,draft,direct);
assert.equal(editionIssue(draft.id),'');

// Ao reabrir, o atalho digitado na frase continua sendo do autor, inclusive
// se a página longa voltar a ser o único endereço disponível por um tempo.
for(const shape of [{extraId:'demo',section:'#extras/demo'},{grifoId:'demo',section:'#escolhas/demo'}]){
  const direct=base+shape.section;
  const url='https://nogrifo.com.br/apresentacao';
  for(const sentence of ['Confira ('+direct+')','Confira '+direct+'.','Confira ('+url+'?via=ig)']){
    const source={...draft,content:{...shape,caption:sentence}};
    const api=async(path,opts)=>[{...source,...JSON.parse(opts.body),revision:3}];
    const written=await saveEditionLink({...app,api},source,url);
    const reopened=JSON.parse(JSON.stringify(written)).content;
    assert.equal(reopened.caption,'Confira '+(sentence.endsWith(')')?'('+url+'?via=ig)':url+'?via=ig.'));
    assert.equal(reopened.editionLink,undefined);
    assert.equal(reopened.manualEditionLink,url+'?via=ig');
    assert.deepEqual(editionText(reopened,direct),reopened);
    assert.deepEqual(editionText(reopened,null),reopened);
    assert.deepEqual(editionText(reopened,url),reopened);
    assert.equal(await saveEditionLink({...app,api},written,direct),undefined);
  }
}

// Nunca inferir autoria pelo formato ou pela posição do parágrafo.
for(const u of [publicExtra,base+post.section,publicExtra.replace('www.',''),post.editionLink,short]){
 const manual={...post,editionLink:undefined,caption:'Meu texto\n\n'+u};
 assert.deepEqual(editionText(manual,null),manual);
 const published=editionText(manual,short);
 assert.equal(published.caption,manual.caption);
 assert.equal(published.editionLink,undefined);
 assert.equal(published.caption.split('\n\n').length,2);
 assert.deepEqual(editionText(published,null),published);
}

import {hasSingleEditionLink} from '../edicao-link.js';
assert.ok(hasSingleEditionLink(upgraded.caption,upgraded.editionLink));
assert.ok(!hasSingleEditionLink(upgraded.caption+'\n\n'+upgraded.editionLink,upgraded.editionLink));

import {touchesEditionLink} from '../edicao-link.js';
for(const entry of [content,{extraId:id,section:'#extras/'+id,caption:content.caption}]){
  const auto=editionText(entry,short),value=auto.caption,at=value.indexOf(auto.editionLink);
  for(const inputType of ['insertFromPaste','insertFromDrop','deleteByCut','insertText']){
    assert.ok(touchesEditionLink({value,selectionStart:0,selectionEnd:value.length},auto.editionLink,inputType));
    assert.ok(!touchesEditionLink({value,selectionStart:0,selectionEnd:at},auto.editionLink,inputType));
  }
  for(const inputType of ['historyUndo','historyRedo'])
    assert.ok(!touchesEditionLink({value,selectionStart:0,selectionEnd:value.length},auto.editionLink,inputType));
}
