import assert from 'node:assert/strict';
import {entries,html} from '../publicacao/previas.mjs';
const pages=entries([{id:'ok',published:true,title:'<x>',kind:'LP'},{id:'off',title:'privado'}],
  [{data:{title:'Dóom',notes:'privado'}},{data:{title:'Doom'}},{data:{title:'privado',deletedAt:'2020'}}],
  [{id:'a',status:'published',content:{title:'A'}},{id:'b',status:'draft',content:{title:'privado'}}]);
assert.equal(pages.length,3);
assert.equal(pages[1].route,'obra/game%3Adoom');
assert.equal(pages[2].route,'contraponto/ler/a');
assert.match(html(pages[0]),/&lt;x&gt;/);
assert.doesNotMatch(pages.map(html).join(''),/privado|<x>/);
