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

const full=html(entries([],[],[{id:'ensaio',status:'published',content:{title:'Ensaio',expanded:'a'.repeat(450)+'\\nÚltima frase. <script>teste</script>',note:'privado'}}])[0]);
assert.match(full,/Última frase. &lt;script&gt;/);
assert.match(full,/href="\/#contraponto\/ler\/ensaio"/);
assert.doesNotMatch(full,/abrir\.js|privado/);
assert.match(html(pages[0]),/abrir\.js/);
