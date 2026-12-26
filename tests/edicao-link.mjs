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
const essay={section:'#contraponto/ler/teste',caption:'Confira. Link na bio.'};
essayCaption(essay,short+'?via=wa');
assert.equal(essay.caption,'Confira. '+short+'?via=ig');
for(const whatsapp of ['Texto','Texto\n'+direct,'Texto\n'+base+'?via=wa'+content.section])
  assert.equal(editionMessage({...content,whatsapp},short),'Texto\n'+short+'?via=wa');
assert.equal(editionMessage({...content,whatsapp:'Texto https://example.org'},short),'Texto https://example.org');

// Extra anterior à inclusão de editionLink, com o endereço automático ao fim.
import {extraPost} from '../extra-post.js';
const post=extraPost({id,title:'Texto',published_at:'2026-12-22'},'Trecho',['Trecho']);
const publicExtra=base+'extra/'+id+'/';
for(const initial of [post,{...post,editionLink:undefined},{...post,editionLink:undefined,caption:'Texto\n\nTrecho\n\n'+publicExtra}]){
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
