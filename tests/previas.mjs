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

const game=cover=>({data:{id:'ps4',title:'X',cover}});
const seed=[{id:'ps4',cover:'covers/local.jpg'}];
assert.ok(entries([],[game()],[],seed)[0].cover.endsWith('/covers/local.jpg'));
assert.equal(entries([],[game(),game('https://example.org/x')],[],seed)[0].cover,'https://example.org/x');
const post=html(entries([],[],[{id:'abc',status:'published',content:{title:'Kafka',substack_url:'https://fabiosouzagyp.substack.com/p/kafka?r=teste'}}])[0]);
assert.match(post,/data-substack href="https:\/\/fabiosouzagyp.substack.com\/p\/kafka"/);
assert.match(post,/data-receive href="https:\/\/fabiosouzagyp.substack.com\/embed"/);
assert.doesNotMatch(post,/r=teste/);
assert.doesNotMatch(full,/data-substack/);
const cover='https://store-images.s-microsoft.com/image/capa?q=90&w=1280';
const card=html(entries([],[],[{id:'publico',status:'published',content:{title:'Um jogo de carteiro',cover}}])[0]);
assert.ok(card.includes('property="og:image" content="'+cover.replace('&','&amp;')+'"'));
assert.doesNotMatch(card,/icon-512/);

import {plainProse,prose,extraSubtitle,extraPhotoName,shortExcerpt} from '../publicacao/texto.js';
assert.equal(plainProse('### Título\n*Filme* e **livro**'),'Título\nFilme e livro');
assert.equal(prose('### Título\n*Filme* e **livro**'),'<h3>Título</h3><p><em>Filme</em> e <strong>livro</strong></p>');

import {extraPages} from '../publicacao/previas.mjs';
const extra={id:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',title:'Destaque',body:'### Filme\n*Faroeste*',jpeg:'/9j/',updated_at:'2026-12-22'};
assert.deepEqual(extraPages([extra]),[]);
assert.deepEqual(extraPages([]),[]);
const [live]=extraPages([{...extra,published_at:'2026-12-22'}]);
assert.equal(live.path,'extra/'+extra.id+'/');
assert.ok(html(live).includes(extraPhotoName(extra)));
assert.notEqual(extraPhotoName(extra),extraPhotoName({...extra,updated_at:'2026-12-23'}));
assert.equal(extraSubtitle('\n*Só o subtítulo*\r\n\r\nPrimeiro parágrafo.'),'Só o subtítulo');
assert.match(html(live),/<h3>Filme/);
assert.equal(live.summary,'Filme');
const describe=body=>extraPages([{...extra,body,published_at:'2026-12-22'}])[0].summary;
assert.equal(describe('*O subtítulo*\n\nNão incluir o corpo.'),'O subtítulo');
assert.equal(describe('  '),extra.title);
const paragraph='frase '.repeat(36)+'comprida para a prévia';
const expected='frase '.repeat(36).trim()+'…';
assert.equal(describe(paragraph+'\n\nSegundo parágrafo.'),expected);
const descriptions=entries([{id:'livro',title:'Livro',description:paragraph,published:true}],[],
  [{id:'ensaio',status:'published',content:{title:'Ensaio',subtitle:paragraph.replace(' ','\n\n')}}]);
assert.deepEqual(descriptions.map(p=>p.summary),[expected,expected]);

assert.equal(shortExcerpt('palavra seguinte',11),'palavra…');
assert.equal(shortExcerpt('uma frase',9),'uma frase');
assert.equal(shortExcerpt('uma frase mais',10),'uma frase…');
assert.equal(shortExcerpt(undefined),'');

import {grifoPages} from '../publicacao/previas.mjs';
const issue={id:extra.id,updated_at:extra.updated_at,content:{headline:'Edição <1>',subtitle:'Abertura',albumCover:{},items:[{line:'Teste'}]}};
assert.deepEqual(grifoPages([issue]),[]);
const [grifo]=grifoPages([{...issue,published_at:issue.updated_at}]);
assert.equal(grifo.route,'escolhas/'+issue.id);
assert.ok(html(grifo).includes('Edição &lt;1&gt;'));
assert.ok(html(grifo).includes('/#escolhas/'+issue.id));
assert.ok(grifo.cover.endsWith('/'+Date.parse(issue.updated_at)+'-0.jpg'));
