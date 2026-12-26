import assert from 'node:assert/strict';
import {buildSearch,matches} from '../busca.js';
const data={
  works:[{id:'livro',kind:'Mangá',published:true,title:'LUA',creator:'Fábio',collected:true,recommended:true},
    {id:'secreto',title:'Lua Oculta',collected:true,published:false}],
  games:['PS4','PS5'].map(platform=>({id:'game:lua',title:'Lua',notes:'só para mim',platforms:[platform]})),
  choices:new Map(),articles:[{id:'1',status:'published',content:{title:'Lua',original:'memória'}}],
  drafts:[{id:'2',status:'draft',content:{title:'Lua oculta'}}],
  connections:[{origin:'livro',target:'cp:1',relation:'Lua',state:'approved'},{origin:'livro',target:'secreto',state:'approved'}],
  feed:[{title:'Lua',url:'https://example.org/'},{title:'Lua',url:'https://example.org/v',video:true}]
};
const index=buildSearch(data);
assert.deepEqual(index.map(g=>g.name),['Acervo','Indicações','Ensaios','Conexões','Notícias','Vídeos']);
const count=(query,owner=false)=>matches(owner?buildSearch({...data,owner}):index,query).map(g=>g.items.length);
assert.deepEqual(count('lúa'),[2,1,1,1,1,1]);
assert.deepEqual(count('OcUlTa'),[0,0,0,0,0,0]);
assert.deepEqual(count('oculta',true),[1,0,1,1,0,0]);
assert.equal(count('SO PARA MIM',true)[0],1);
assert.equal(count('SO PARA MIM')[0],0);
assert.equal(count('FABIO manga')[0],1);
assert.equal(count('memoria')[2],1);
assert.equal(count('PS5')[0],1);
assert.doesNotMatch(JSON.stringify(index),/oculta|secreto|para mim/i);

const extra=buildSearch({...data,owner:true,extras:[{id:'1',title:'Extra de teste',published_at:null},{id:'2',title:'Outro extra',published_at:'2026-12-01'}]});
assert.deepEqual(matches(extra,'extra')[2].items.map(r=>r.extra),['2']);
const cards=buildSearch({...data,grifos:[
  {id:'1',headline:'Jogo',published_at:'2026-12-25',reader:{items:[{title:'Álbum',line:'Take Five',scene:'proibido'}],music:{artist:'Brubeck'}}},
  {id:'2',headline:'Outro',reader:{items:[{line:'Take Five'}]}}
]});
for(const term of ['TAKE five','album','brubeck'])assert.deepEqual(matches(cards,term)[2].items.map(r=>r.grifo),['1']);
assert.doesNotMatch(JSON.stringify(cards),/proibido/);
