import assert from 'node:assert/strict';
import {extraPost,extraWarning} from '../extra-post.js';
const row={id:'local',title:'Título',updated_at:'2026-12-23T14:00:00Z',published_at:'2026-12-22'};
const body='Primeiro. Segundo. Terceiro. Quarto.';
for(const parts of [[],['Frase que não existe'],body.split(' ')]){
  assert.throws(()=>extraPost(row,body,parts));
}
const post=extraPost(row,body,['Terceiro.','Primeiro.']);
assert.deepEqual(post.items.map(x=>x.line),['Terceiro.','Primeiro.','Título']);
assert.equal(post.delivery,'manual');
assert.equal(extraWarning(post,row),'');
assert.match(extraWarning(post,{...row,published_at:null}),/bloqueada/);
assert.match(extraWarning(post,{...row,updated_at:'2026-12-24'}),/desatualizado/);
assert.match(extraWarning({...post,extraStale:true},row),/desatualizado/);
const short='https://nogrifo.com.br/um-texto';
assert.ok(extraPost(row,body,['Primeiro.'],short).caption.endsWith(short));
assert.ok(post.caption.endsWith('/#extras/local'));
import {restoredContent} from '../extra-post.js';
const archived={content:post,status:'archived'};
assert.equal(restoredContent(archived,'draft',row),post);
for(const source of [null,{...row,published_at:null},{...row,updated_at:'2026-12-28'}])
  assert.deepEqual(restoredContent(archived,'draft',source),{...post,extraStale:true});
assert.ok(!post.extraStale);
