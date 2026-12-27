import assert from 'node:assert/strict';
import {pauta,replaceMissingPhotos} from '../pauta.js';
const date='2026-12-20';
const news=[
  {source:'IGN',title:'The first look',summary:'The game will be coming soon',date},
  {source:'JBC',image:'https://editor.com/a.jpg',title:'Mangá novo chega ao Brasil',summary:'O livro vai sair em nova edição.',date},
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

const headline=rows.find(x=>x.content.kind==='Notícias');
const sample=headline.content.items[0];
const backup={...sample,tag:'JBox',title:'Mais um anime chega ao Brasil',scene:'https://jbox.com/b.jpg',url:'https://jbox.com/post'};
headline.alternates=[{...sample,tag:'IGN',title:'Jogo novo',scene:'https://example.org/fail.jpg'},backup];
const replace=(row,valid=()=>true)=>replaceMissingPhotos(row,[{status:'rejected'}],async i=>{if(i!==backup)throw Error()},valid);
const fixed=await replace(headline);
assert.deepEqual(fixed.items,[backup]);
assert.ok(fixed.caption.includes(backup.title)&&!fixed.caption.includes(sample.title));
assert.equal(await replace({...headline,status:'draft'}),null);
assert.equal(await replace(headline,()=>false),null);
assert.equal(headline.content.items[0],sample);

const topics=['Chevrolet quer picape com tecnologia nova','As dezenas da Mega Sena de hoje','Como cuidar do jardim em casa','O filme de carros do ano','Forza terá novos carros','A IA do Google chega ao Brasil'];
const sampleNews=topics.map((title,i)=>({...news[1],title,source:'Fonte '+i,image:'https://example.org/'+i+'.jpg'}));
const newsRow=pauta({...essayInput,articles:[],news:sampleNews,rules:Object.fromEntries(sampleNews.map(n=>[n.source,{language:'pt'}]))})[0];
assert.deepEqual(newsRow.content.items.map(n=>n.title),topics.slice(3));

// Dados essenciais aparecem na capa e na legenda, sem atribuir notas ou opiniões ausentes.
const draft=(work,opts={})=>pauta({...essayInput,articles:[],works:[{collected:true,cover:'covers/test.jpg',...work}],...opts})[0]?.content;
const wings={kind:'Board game',id:'mesa-20418',title:'Wingspan',description:'Você atrai aves para a reserva. Cada ave muda uma ação.'};
const mesa=draft(wings,{reference:()=>({name:'BoardGameGeek',value:'8,01',scale:10,day:'2025-09-15'})});
for(const text of [mesa.subtitle,mesa.caption])for(const fact of ['1 a 5 jogadores','10 anos','40 a 70 min'])assert.ok(text.includes(fact));
assert.match(mesa.caption,/BoardGameGeek · 8,01\/10 em 15\/09\/2025/);
assert.match(mesa.caption,/dois ovos/);
assert.ok(!mesa.caption.includes('Gryphon ·'));
assert.equal(draft(wings,{recent:new Set([wings.id])}),undefined);
assert.equal(draft({...wings,title:'Outro jogo'}).subtitle,'Board game');
for(const title of ['A Guerra dos Tronos: Board Game','Carcassonne','Catan: O Jogo','Dixit 2º Edição','Duna: Imperium - Uprising','Everdell','Exploding Kittens','Gloomhaven','Slay the Spire: O Jogo de Tabuleiro','Ticket to Ride']){
 const c=draft({...wings,title});
 assert.match(c.subtitle,/jogadores .*anos .*min$/,title);
 assert.ok(c.items.every(x=>x.line.length<=180));
}
const film=draft({kind:'Filme',title:'Exemplo',recommended:true,rating:4,external_score:7.8,score_url:'https://www.imdb.com/title/tt1/',services:['TV'],services_date:'2026-12-19'});
assert.match(film.caption,/Gryphon · 4\/5.*IMDb · 7,8\/10/);
assert.match(film.items[0].tag,/19\/12\/2026/);
const game=draft(null,{works:[],games:[{title:'A',line:'Um jogo de cartas.',cover:'covers/game.jpg',game:{console:'PS5',notes:'segredo'},shot:{platform:'Switch',score:93}}]});
assert.match(game.caption,/Metacritic \(Switch\) · 93/);
assert.ok(!JSON.stringify(game).includes('segredo'));
const pictures=pauta({...essayInput,articles:[{id:'e',content:{title:'Título',original:'Um parágrafo.\nOutro parágrafo.',images:2}}]})[0].content;
assert.deepEqual(pictures.items.map(i=>i.scene),['cp:e','cp:e:1']);
assert.equal(pictures.montage,true);

import {cardImage} from '../nodawn-cartas.js';
const indie=pauta({works:[{id:'no-dawn',link:'https://example.org'}],games:[],articles:[],news:[],releases:[],rules:{},date,week:1,pick:(_,list)=>list[0],recent:new Set()}).find(x=>x.id==='indie-1');
assert.deepEqual(indie.content.items.slice(1,3).map(i=>i.scene),['aurelio-torretti','lucretia-voss'].map(cardImage));
