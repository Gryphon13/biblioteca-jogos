import assert from 'node:assert/strict';
import {pauta} from '../pauta.js';
const date='2026-12-20';
const news=[
  {source:'IGN',title:'The first look',summary:'The game will be coming soon',date},
  {source:'JBC',title:'Mangá novo chega ao Brasil',summary:'O livro vai sair em nova edição.',date},
  {source:'JBC',title:'Second look',summary:'The game has a new story.',date}
];
const works=[{kind:'Board game',title:'Carcassonne',description:'O jogo começa com uma peça. Você decide onde construir.',collected:true,cover:'covers/exemplo.jpg'}];
const articles=[{id:'exemplo',content:{title:'Diante da lei',original:'Um trecho.\n\nOutro trecho.',track:'Nuages gris',images:1}}];
const rows=pauta({works,games:[],articles,news,releases:[],rules:{},date,week:1,pick:(_,list)=>list[0],recent:new Set()});
assert.equal(rows.length,3);
assert.deepEqual(rows.find(x=>x.id.startsWith('noticias')).content.items.map(x=>x.tag),['JBC']);
assert.equal(rows.find(x=>x.id==='coluna-1').content.items[0].scene,'cp:exemplo');
assert.match(rows.find(x=>x.id==='board-1').content.items[1].line,/cavaleiros/);
for(const r of rows){
 assert.equal(r.status,'idea');
 assert(r.content.items.length<=5);
 for(const i of r.content.items)assert(i.title&&i.line&&i.line.length<=180&&i.scene);
}
console.log('Pautas em português, fotos, referências, carrosséis e aprovação OK');
const essayInput={works:[],games:[],articles,news:[],releases:[],rules:{},date,week:2,pick:(_,list)=>list[0],recent:new Set()};
const saved=rows.find(x=>x.id==='coluna-1');
for(const status of ['draft','approved']){
  const next=pauta({...essayInput,saved:[{...saved,status}]});
  assert(!next.some(r=>r.content.kind==='Contraponto'));
}
const other={...articles[0],id:'outro'};
const next=pauta({...essayInput,articles:[...articles,other],saved:[{...saved,status:'approved'}]});
assert.equal(next.find(r=>r.content.kind==='Contraponto').content.section,'#contraponto/ler/outro');
